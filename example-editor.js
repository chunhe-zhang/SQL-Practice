import { records } from './records.js';
// A worked example can contain several queries that share the same input tables.
function columnType(rows, index) {
  const values = rows.map(row => row[index]).filter(value => value != null);
  if (!values.length) return 'integer';
  if (values.every(value => typeof value === 'number')) {
    return values.every(Number.isInteger) ? 'integer' : 'numeric';
  }
  if (values.every(value => typeof value === 'boolean')) return 'boolean';
  if (values.every(value => /^\d{4}-\d\d-\d\d$/.test(value))) return 'date';
  if (values.every(value => /^\d{4}-\d\d-\d\d /.test(value))) return 'timestamp';
  if (values.every(value => /^\d\d:\d\d/.test(value))) return 'time';
  return 'text';
}

export function sampleTables(blocks) {
  return blocks.slice(0, blocks.findIndex(block => block.sql))
    .filter(block => block.columns && block.title !== 'Report cutoff')
    .map(({ title, columns, rows }) => ({
      name: title,
      columns: columns.map((name, i) => [name, columnType(rows, i)]),
      sample: rows
    }));
}

function display(value) {
  return value === null ? 'NULL' : typeof value === 'string' ? JSON.stringify(value) : String(value);
}

// PostgreSQL can return decimals as strings. Ignore trailing decimal zeros without
// converting large integers to a lossy JavaScript number.
function decimal(value) {
  return String(value).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
}

export function difference(original, edited) {
  if (original.truncated || edited.truncated) return 'Too many rows to compare. The limit is 100 rows.';
  if (original.columns.length !== edited.columns.length) {
    return 'Expected ' + original.columns.length + ' columns, got ' + edited.columns.length + '.';
  }
  for (const [i, name] of original.columns.entries()) {
    if (name !== edited.columns[i]) {
      return 'Column ' + (i + 1) + ' should be ' + display(name) + ', got ' + display(edited.columns[i]) + '.';
    }
  }
  if (original.values.length !== edited.values.length) {
    return 'Expected ' + original.values.length + ' rows, got ' + edited.values.length + '.';
  }
  for (const [i, row] of original.values.entries()) {
    for (const [j, expected] of row.entries()) {
      const actual = edited.values[i][j];
      if (expected === null && actual === null) continue;
      const numeric = original.numericColumns[j];
      if (expected !== null && actual !== null && numeric === edited.numericColumns[j] &&
          (numeric ? decimal(expected) === decimal(actual) : expected === actual)) continue;
      return 'Row ' + (i + 1) + ', ' + original.columns[j] + ' — expected ' + display(expected) +
        ', got ' + display(actual) + '. Check the values and row order.';
    }
  }
  return '';
}

// Ignore layout between tokens only. Keep quoted text, comments, numbers and
// compound operators intact. Unrecognized syntax goes through PostgreSQL.
function layoutTokens(sql) {
  const token = new RegExp([
    /--[^\r\n]*|\/\*[\s\S]*?\*\//,
    /[eE]'(?:\\[\s\S]|''|[^'\\])*'/,
    /(?:[bBxXnN]|[uU]&)?'(?:''|[^'])*'/,
    /(?:[uU]&)?"(?:""|[^"])*"/,
    /(\$(?:[a-zA-Z_]\w*)?\$)[\s\S]*?\1/,
    /[a-zA-Z_][\w$]*/,
    /(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?/,
    /::|[+\-*\/<>=~!@#%^&|?]+|[(),;:.\[\]]/
  ].map(pattern => pattern.source).join('|'), 'y');
  const space = /[ \t\n\r\f]+/y;
  const tokens = [];
  let index = 0;
  while (index < sql.length) {
    space.lastIndex = index;
    if (space.test(sql)) index = space.lastIndex;
    if (index === sql.length) break;
    token.lastIndex = index;
    const part = token.exec(sql)?.[0];
    if (!part) return null;
    // Newlines can concatenate adjacent string literals. Nested comments
    // and ambiguous token boundaries also need a real parser.
    if (part.startsWith("'") && tokens.at(-1)?.endsWith("'")) return null;
    if (part.startsWith('/*') && (!part.endsWith('*/') || part.includes('/*', 2))) return null;
    if (/^[+\-*\/<>=~!@#%^&|?]/.test(part) && !part.startsWith('--') &&
        !part.startsWith('/*') && /--|\/\*/.test(part)) return null;
    if (/^\.?\d/.test(part) && /[a-zA-Z_$]/.test(sql[token.lastIndex] || '')) return null;
    tokens.push(part);
    index = token.lastIndex;
  }
  return tokens;
}

export function sameSqlTokens(before, after) {
  if (before === after) return true;
  const a = layoutTokens(before);
  const b = layoutTokens(after);
  return a !== null && b !== null && a.length === b.length && a.every((part, i) => part === b[i]);
}

function element(tag, text = '', className = '') {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  if (tag === 'button') el.type = 'button';
  return el;
}

function attachEditor(pre, tables, key, label) {
  const original = pre.textContent;
  const pane = element('div', '', 'code-pane example-sql');
  const bar = element('div', '', 'template-row');
  const title = element('strong', 'SQL template');
  const reset = element('button', 'Reset');
  const copy = element('button', 'Copy SQL');
  const save = element('button', 'Save', 'check-sql');
  const badge = element('span', '', 'sql-save-state');
  badge.setAttribute('role', 'status');
  title.append(badge);
  const message = element('div', '', 'sql-feedback');
  message.setAttribute('role', 'status');
  const input = element('textarea');
  input.spellcheck = false;
  input.wrap = 'off';
  input.setAttribute('aria-label', label);
  input.value = original;
  reset.title = 'Restore the original SQL';
  save.title = 'Save on this device. SQL changes are checked against the sample data (Ctrl/⌘ + Enter).';
  save.setAttribute('aria-keyshortcuts', 'Control+Enter Meta+Enter');
  bar.append(title, reset, copy, save);
  pane.append(bar, message, input);
  pre.replaceWith(pane);

  let saved = original;
  let view, worker, timeout, copyTimer;
  try {
    const draft = JSON.parse(records.getItem(key));
    if (draft?.original === original && typeof draft.sql === 'string') {
      saved = input.value = draft.sql;
    }
  } catch {}

  function feedback(state, text) {
    message.dataset.state = state;
    message.textContent = text;
  }

  function stop() {
    clearTimeout(timeout);
    worker?.terminate();
    worker = null;
    save.disabled = false;
    save.textContent = 'Save';
  }

  function changed() {
    stop();
    reset.disabled = input.value === original && saved === original;
    badge.textContent = input.value !== saved ? 'Edited' : saved === original ? '' : '✓ Saved';
    badge.classList.toggle('saved', input.value === saved);
    feedback('idle', '');
  }
  input.addEventListener('input', changed);
  changed();

  reset.addEventListener('click', () => {
    try { records.removeItem(key); } catch {
      return feedback('error', 'Cannot reset saved SQL. Check browser storage.');
    }
    saved = original;
    if (view) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: original } });
    } else {
      input.value = original;
    }
    changed();
    (view || input).focus();
  });

  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(input.value);
      copy.textContent = 'Copied ✓';
    } catch {
      if (view) {
        view.focus();
        view.dispatch({ selection: { anchor: 0, head: view.state.doc.length } });
      } else input.select();
      copy.textContent = 'SQL selected';
    }
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { copy.textContent = 'Copy SQL'; }, 1800);
  });

  function persist(sql) {
    try {
      if (sql === original) records.removeItem(key);
      else records.setItem(key, JSON.stringify({ original, sql }));
    } catch {
      return feedback('error', 'Could not save. Check browser storage.');
    }
    saved = sql;
    changed();
    badge.textContent = '✓ Saved';
  }

  function saveQuery() {
    if (worker) return;
    const sql = input.value;
    if (!sql.trim()) return feedback('error', 'Enter a query first.');
    if (sameSqlTokens(saved, sql) || (saved !== original && sameSqlTokens(original, sql))) {
      return persist(sql);
    }
    function fail(text) {
      stop();
      feedback('error', text);
    }
    try {
      worker = new Worker('./postgres-worker.js?v=5', { type: 'module' });
    } catch {
      return fail('Could not start PostgreSQL. Please try again.');
    }
    const job = worker;
    save.disabled = true;
    save.textContent = 'Checking…';
    feedback('idle', '');
    timeout = setTimeout(() => fail('PostgreSQL took too long to load. Check your connection.'), 30000);
    job.onerror = () => {
      if (worker === job) fail('Could not load PostgreSQL. Check your connection and try again.');
    };
    job.onmessage = ({ data }) => {
      if (worker !== job) return;
      if (data.ready) {
        clearTimeout(timeout);
        timeout = setTimeout(() => fail('Query timed out. Revise your SQL and try again.'), 12000);
        return;
      }
      if (data.error) {
        const { message, position } = data.error;
        const line = position ? sql.slice(0, Number(position) - 1).split('\n').length : null;
        return fail((line ? 'Line ' + line + ' · ' : '') + message);
      }
      stop();
      const [reference, edited] = data.results[0];
      const mismatch = difference(reference, edited);
      if (mismatch) return feedback('error', 'Different result · ' + mismatch);
      persist(sql);
    };
    job.postMessage({ tables, datasets: ['sample'], query: [original, sql] });
  }
  save.addEventListener('click', saveQuery);
  input.rows = Math.max(3, input.value.split('\n').length);
  input.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      saveQuery();
    }
  });
  // Keep the native textarea usable if the optional editor bundle cannot load.
  import('./editor/sql-editor.js?v=4').then(({ mount }) => {
    view = mount(input, tables, element('span'), saveQuery);
    view.contentDOM.setAttribute('aria-label', label);
    view.contentDOM.removeAttribute('aria-describedby');
  }).catch(() => {});
}

export function makeExamplesEditable(container, topic) {
  container.querySelectorAll('.worked-example').forEach((section, i) => {
    const example = topic.examples[i];
    const tables = sampleTables(example.blocks);
    section.querySelectorAll('pre').forEach((pre, j) => {
      const key = ['sql-example', topic.id, i, j].join(':');
      attachEditor(pre, tables, key, example.title + ' · SQL ' + (j + 1));
    });
  });
}
