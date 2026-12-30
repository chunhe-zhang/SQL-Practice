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
  const valid = element('button', 'Valid', 'check-sql');
  const message = element('div', '', 'sql-feedback');
  message.setAttribute('role', 'status');
  const input = element('textarea');
  input.spellcheck = false;
  input.wrap = 'off';
  input.setAttribute('aria-label', label);
  input.value = original;
  reset.title = 'Restore the original SQL';
  valid.title = 'Compare sample results and save matching SQL on this device (Ctrl/⌘ + Enter)';
  valid.setAttribute('aria-keyshortcuts', 'Control+Enter Meta+Enter');
  bar.append(title, reset, copy, valid);
  pane.append(bar, message, input);
  pre.replaceWith(pane);

  let saved = original;
  let view, worker, timeout, copyTimer;
  try {
    const draft = JSON.parse(localStorage.getItem(key));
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
    valid.disabled = false;
    valid.textContent = 'Valid';
  }

  function changed() {
    stop();
    reset.disabled = input.value === original && saved === original;
    title.textContent = input.value !== saved ? 'SQL template · Edited' :
      saved === original ? 'SQL template' : 'SQL template · Saved';
    feedback('idle', '');
  }
  input.addEventListener('input', changed);
  changed();

  reset.addEventListener('click', () => {
    try { localStorage.removeItem(key); } catch {}
    saved = original;
    if (view) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: original } });
    } else {
      input.value = original;
    }
    changed();
    feedback('saved', 'Original SQL restored.');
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

  function validate() {
    if (worker) return;
    const sql = input.value;
    if (!sql.trim()) return feedback('error', 'Enter a query first.');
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
    valid.disabled = true;
    valid.textContent = 'Checking…';
    feedback('busy', 'Loading PostgreSQL…');
    timeout = setTimeout(() => fail('PostgreSQL took too long to load. Check your connection.'), 30000);
    job.onerror = () => {
      if (worker === job) fail('Could not load PostgreSQL. Check your connection and try again.');
    };
    job.onmessage = ({ data }) => {
      if (worker !== job) return;
      if (data.ready) {
        clearTimeout(timeout);
        timeout = setTimeout(() => fail('Query timed out. Revise your SQL and try again.'), 12000);
        return feedback('busy', 'Comparing both queries on the sample data…');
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
      let note = '';
      try {
        if (sql === original) localStorage.removeItem(key);
        else {
          localStorage.setItem(key, JSON.stringify({ original, sql }));
          note = ' Saved on this device.';
        }
        saved = sql;
      } catch {
        note = ' Local saving unavailable.';
      }
      changed();
      feedback('match', '✓ Matches the original on the sample data.' + note);
    };
    job.postMessage({ tables, datasets: ['sample'], query: [original, sql] });
  }
  valid.addEventListener('click', validate);
  input.rows = Math.max(3, input.value.split('\n').length);
  input.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      validate();
    }
  });
  // Keep the native textarea usable if the optional editor bundle cannot load.
  import('./editor/sql-editor.js?v=4').then(({ mount }) => {
    view = mount(input, tables, element('span'), validate);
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
