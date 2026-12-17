import { EditorState, Prec } from '@codemirror/state';
import {
  EditorView, lineNumbers, highlightActiveLine, highlightActiveLineGutter, keymap,
  drawSelection, highlightSpecialChars, placeholder, rectangularSelection
} from '@codemirror/view';
import { bracketMatching, indentUnit, indentService, HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { PostgreSQL, keywordCompletionSource, schemaCompletionSource } from '@codemirror/lang-sql';
import { tags } from '@lezer/highlight';
import {
  autocompletion, closeBrackets, closeBracketsKeymap, acceptCompletion, ifNotIn, completionKeymap
} from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab, insertNewlineAndIndent } from '@codemirror/commands';
import { searchKeymap, highlightSelectionMatches } from '@codemirror/search';

const sqlColors = HighlightStyle.define([
  { tag: tags.keyword, color: '#c3a6ff', fontWeight: '600' },
  { tag: tags.operator, color: '#78dce8' },
  { tag: tags.typeName, color: '#70e3e7' },
  { tag: tags.special(tags.name), color: '#80cbff' },
  { tag: tags.standard(tags.name), color: '#80cbff' },
  { tag: tags.string, color: '#a6e39b' },
  { tag: [tags.number, tags.bool, tags.null], color: '#ffbf80' },
  { tag: tags.comment, color: '#849b9e', fontStyle: 'italic' },
  { tag: tags.punctuation, color: '#a2bdc8' }
]);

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
  const functions = new Set(('COUNT SUM AVG MIN MAX ROW_NUMBER RANK DENSE_RANK LEAD LAG FIRST_VALUE LAST_VALUE ' +
    'NTILE COALESCE NULLIF CAST ROUND ABS EXTRACT DATE_TRUNC CONCAT SUBSTRING LOWER UPPER TRIM LENGTH ' +
    'REPLACE TO_CHAR TO_DATE GENERATE_SERIES STRING_AGG ARRAY_AGG').split(' '));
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
      listIndent, PostgreSQL.language, syntaxHighlighting(sqlColors), bracketMatching(), closeBrackets(),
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
