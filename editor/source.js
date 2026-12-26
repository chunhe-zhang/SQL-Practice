import { EditorState, Prec } from '@codemirror/state';
import {
  EditorView, ViewPlugin, Decoration, lineNumbers, highlightActiveLine, highlightActiveLineGutter, keymap,
  drawSelection, highlightSpecialChars, placeholder, rectangularSelection
} from '@codemirror/view';
import { bracketMatching, indentUnit, indentService, HighlightStyle, syntaxTree, syntaxHighlighting } from '@codemirror/language';
import { PostgreSQL, keywordCompletionSource, schemaCompletionSource } from '@codemirror/lang-sql';
import { tags } from '@lezer/highlight';
import {
  autocompletion, closeBrackets, closeBracketsKeymap, acceptCompletion, ifNotIn, completionKeymap
} from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab, insertNewlineAndIndent } from '@codemirror/commands';
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search';

const sqlColors = HighlightStyle.define([
  { tag: tags.name, class: 'syntax-name' },
  { tag: [tags.keyword, tags.definitionKeyword], class: 'syntax-key' },
  { tag: [tags.controlKeyword, tags.moduleKeyword], class: 'syntax-control' },
  { tag: tags.operator, class: 'syntax-operator' },
  { tag: [tags.typeName, tags.className], class: 'syntax-type' },
  { tag: [tags.function(tags.variableName), tags.function(tags.propertyName), tags.standard(tags.name)], class: 'syntax-call' },
  { tag: tags.string, class: 'syntax-string' },
  { tag: tags.number, class: 'syntax-number' },
  { tag: [tags.bool, tags.null], class: 'syntax-value' },
  { tag: tags.comment, class: 'syntax-comment' },
  { tag: tags.paren, class: 'syntax-paren' },
  { tag: tags.squareBracket, class: 'syntax-square' },
  { tag: tags.brace, class: 'syntax-brace' }
]);

// PostgreSQL labels COUNT, RANK and other function names as plain keywords.
// Check parsed tokens so a word inside a comment or string stays untouched.
const functionNames = new Set(('COUNT SUM AVG MIN MAX ROW_NUMBER RANK DENSE_RANK LEAD LAG FIRST_VALUE LAST_VALUE ' +
  'NTILE COALESCE NULLIF CAST ROUND ABS EXTRACT DATE_TRUNC CONCAT SUBSTRING LOWER UPPER TRIM LENGTH ' +
  'REPLACE TO_CHAR TO_DATE GENERATE_SERIES STRING_AGG ARRAY_AGG PERCENT_RANK CUME_DIST PERCENTILE_CONT ' +
  'PERCENTILE_DISC NTH_VALUE GREATEST LEAST FLOOR CEIL GROUPING').split(' '));
const controls = new Set('CASE WHEN THEN ELSE END OVER PARTITION FILTER WITHIN RECURSIVE UNION INTERSECT EXCEPT'.split(' '));
const call = Decoration.mark({class: 'syntax-call'});
const control = Decoration.mark({class: 'syntax-control'});
const column = Decoration.mark({class: 'syntax-column'});
function sqlAccents(view, fields) {
  const marks = [];
  const tree = syntaxTree(view.state);
  for (const range of view.visibleRanges) {
    tree.iterate({from: range.from, to: range.to, enter({name, from, to}) {
      if (name !== 'Keyword' && name !== 'Identifier' && name !== 'Type') return;
      const word = view.state.sliceDoc(from, to).toUpperCase();
      // The SQL grammar also marks non-reserved column names like STATE as keywords.
      const isField = fields.has(word) && !/^\s*\(/.test(view.state.sliceDoc(to, to + 20));
      if (isField && name !== 'Identifier') marks.push(column.range(from, to));
      else if (functionNames.has(word) && !isField) marks.push(call.range(from, to));
      else if (controls.has(word)) marks.push(control.range(from, to));
    }});
  }
  return Decoration.set(marks);
}
function accentPlugin(tables) {
  const fields = new Set(tables.flatMap(t => t.columns.map(([name]) => name.toUpperCase())));
  return ViewPlugin.fromClass(class {
    constructor(view) { this.decorations = sqlAccents(view, fields); }
    update(update) {
      if (update.viewportChanged || syntaxTree(update.startState) !== syntaxTree(update.state)) {
        this.decorations = sqlAccents(update.view, fields);
      }
    }
  }, {decorations: plugin => plugin.decorations});
}

function completions(tables) {
  const schema = Object.fromEntries(tables.map(({name, columns}) => [
    name, columns.map(([label, type]) => ({ label, type: 'property', detail: type, boost: 3 }))
  ]));
  const fields = Object.entries(schema).flatMap(([name, columns]) =>
    columns.map(c => ({ ...c, detail: name })));
  const names = schemaCompletionSource({ dialect: PostgreSQL, schema, tables: fields });
  const frequent = new Set(('SELECT FROM WHERE JOIN LEFT INNER RIGHT FULL OUTER ON AS AND OR NOT IN ' +
    'GROUP BY ORDER HAVING DISTINCT LIMIT OFFSET WITH CASE WHEN THEN ELSE END UNION ALL NULL IS ' +
    'OVER PARTITION BETWEEN ROWS RANGE ASC DESC INTERVAL LIKE EXISTS FILTER').split(' '));
  const functions = new Set(functionNames);
  const words = keywordCompletionSource(PostgreSQL, true, (label, type) => {
    if (functions.delete(label)) return { label, type: 'function', boost: 6 };
    return { label, type, boost: frequent.has(label) ? 8 : 0 };
  });
  const extra = [...functions].map(label => ({ label, type: 'function', boost: 6 }));
  // Leave single-letter aliases alone. After a dot only show that table's fields.
  return ifNotIn(['String', 'LineComment', 'BlockComment'], context => {
    const prefix = context.matchBefore(/\.?[\w$]*/).text;
    const qualified = prefix.startsWith('.');
    if (!qualified && !context.explicit && prefix.length < 2) return null;
    const result = names(context);
    const keywords = !qualified && words(context);
    if (!result) return keywords || null;
    if (!keywords || result.from !== keywords.from) return result;
    return { ...result, options: [...result.options, ...keywords.options, ...extra] };
  });
}

// Indent vertical lists, then return to the clause's indentation after the last item.
// Leave nested expressions and paired parentheses to the SQL language extension.
const listIndent = indentService.of((context, pos) => {
  if (context.simulatedBreak !== pos) return null;
  const doc = context.state.doc;
  const line = doc.lineAt(pos);
  if (line.to !== pos) return null;
  const text = line.text.trim();
  const base = context.lineIndent(pos, -1);
  if (/^(?:SELECT(?:\s+DISTINCT)?|ORDER\s+BY|GROUP\s+BY|PARTITION\s+BY)$/i.test(text))
    return base + context.unit;
  if (text.endsWith(',')) return base;
  if (base && line.number > 1 && /^[\w."*]+(?:\s+(?:as\s+)?\w+)?$/i.test(text)) {
    const previous = doc.line(line.number - 1).text.trim();
    if (/^(SELECT(?:\s+DISTINCT)?|ORDER\s+BY|GROUP\s+BY|PARTITION\s+BY)$/i.test(previous) || previous.endsWith(','))
      return Math.max(0, base - context.unit);
  }
  return null;
});

export function mount(field, tables, position, run) {
  const location = view => {
    const head = view.state.selection.main.head;
    const line = view.state.doc.lineAt(head);
    position.textContent = 'Ln ' + line.number + ', Col ' + (head - line.from + 1);
  };
  const view = new EditorView({
    doc: field.value,
    extensions: [
      EditorView.theme({}, { dark: true }),
      EditorView.contentAttributes.of({
        'aria-label': 'SQL editor', 'aria-multiline': 'true', 'aria-describedby': 'editor-keys',
        'autocapitalize': 'off', 'autocorrect': 'off', 'spellcheck': 'false'
      }),
      lineNumbers(), highlightActiveLineGutter(), highlightActiveLine(), drawSelection(),
      history(), highlightSpecialChars(), rectangularSelection(), highlightSelectionMatches(),
      placeholder(field.placeholder), EditorState.tabSize.of(2), indentUnit.of('  '),
      listIndent, PostgreSQL.language, syntaxHighlighting(sqlColors), accentPlugin(tables), bracketMatching(),
      // Let the user close SQL expressions manually while still pairing quotes and other brackets.
      Prec.highest(EditorState.languageData.of(() => [
        { closeBrackets: { brackets: ['[', '{', "'", '"', '`'] } }
      ])),
      closeBrackets(),
      autocompletion({ override: [completions(tables)], maxRenderedOptions: 30,
        activateOnTypingDelay: 130, interactionDelay: 0, defaultKeymap: false }),
      Prec.highest(keymap.of([
        { key: 'Mod-Enter', run: () => { run(); return true; } },
        { key: 'Enter', run: insertNewlineAndIndent },
        { key: 'Tab', run: acceptCompletion },
        indentWithTab,
        ...completionKeymap.filter(binding => binding.key !== 'Enter')
      ])),
      keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, ...searchKeymap]),
      EditorView.updateListener.of(update => {
        if (update.docChanged || update.selectionSet) location(update.view);
        if (!update.docChanged) return;
        field.value = update.state.doc.toString();
        field.dispatchEvent(new Event('input', {bubbles: true}));
      })
    ]
  });
  field.after(view.dom);
  const focused = document.activeElement === field;
  if (focused) view.dispatch({ selection: { anchor: field.selectionStart, head: field.selectionEnd } });
  field.hidden = true;
  if (focused) view.focus();
  location(view);
  return view;
}
