const form = document.querySelector('#query-form');
const editor = document.querySelector('#query');
const status = document.querySelector('#status');
const output = document.querySelector('#result');
const [runButton, checkButton] = form.querySelectorAll('button');

function makeTable(columns, rows, label) {
  const wrap = document.createElement('div');
  wrap.className = 'table-wrap';
  wrap.tabIndex = 0;
  wrap.setAttribute('role', 'region');
  wrap.setAttribute('aria-label', label);
  const table = document.createElement('table');
  table.setAttribute('aria-label', label);
  const head = table.createTHead().insertRow();
  for (const name of columns) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = name;
    head.append(cell);
  }
  const body = table.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    for (const value of row) tr.insertCell().textContent = value ?? 'NULL';
  }
  wrap.append(table);
  return wrap;
}

function displayExercise(exercise) {
  document.title = `${exercise.title} | SQL Practice`;
  document.querySelector('#question-index').textContent = `#${String(exercise.id).padStart(2, '0')}`;
  document.querySelector('#question-title').textContent = exercise.title;
  const question = document.querySelector('#question');

  for (const paragraph of exercise.prompt) {
    const p = document.createElement('p');
    p.textContent = paragraph;
    question.append(p);
  }
  for (const { name, columns, sample } of exercise.tables) {
    const heading = document.createElement('h2');
    const code = document.createElement('code');
    code.textContent = name;
    heading.append(code, ' table');

    const labels = ['Column', 'Type'];
    const hasDescriptions = columns.some(([, , description]) => Boolean(description));
    if (hasDescriptions) labels.push('Description');
    const schema = columns.map(([column, type, description]) =>
      hasDescriptions ? [column, type.toUpperCase(), description ?? ''] : [column, type.toUpperCase()]
    );
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = `View ${name} sample data`;
    details.append(summary, makeTable(columns.map(([column]) => column), sample, `${name} sample data`));
    question.append(heading, makeTable(labels, schema, `${name} schema`), details);
  }
}

function setStatus(message, state = '') {
  status.textContent = message;
  status.className = `muted ${state}`;
}

function restoreProgress(key) {
  try {
    const progress = JSON.parse(localStorage.getItem(key));
    if (typeof progress?.query !== 'string') return;
    editor.value = progress.query;
    if (progress.passed === true) setStatus('Passed both test cases.', 'passed');
  } catch {
    // An unreadable or unavailable saved draft should not prevent practice.
  }
}

function saveProgress(key, passed = false) {
  try {
    if (editor.value) {
      localStorage.setItem(key, JSON.stringify({ query: editor.value, passed }));
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // The editor and grader still work when browser storage is unavailable.
  }
}

function execute(query, tables, checking) {
  return new Promise((resolve, reject) => {
    let worker;
    let timeout;
    function finish(error, results) {
      clearTimeout(timeout);
      worker?.terminate();
      if (error) reject(new Error(error));
      else resolve(results);
    }
    try {
      worker = new Worker('./postgres-worker.js?v=2', { type: 'module' });
    } catch {
      finish('Your browser could not start PostgreSQL.');
      return;
    }
    timeout = setTimeout(() => finish('PostgreSQL took too long to load. Check your internet connection and try again.'), 30000);
    worker.onerror = () => finish('PostgreSQL could not start. Check your connection and try again.');
    worker.onmessage = ({ data }) => {
      if (data.ready) {
        clearTimeout(timeout);
        timeout = setTimeout(() => finish('The query timed out. Revise it and try again.'), 12000);
      } else {
        finish(data.error, data.results);
      }
    };
    worker.postMessage({ query, tables, checking });
  });
}

function matchesRows(result, rows) {
  return !result.truncated && result.values.length === rows.length &&
    result.values.every((row, rowIndex) => row.length === rows[rowIndex].length &&
      row.every((value, columnIndex) => {
        const expected = rows[rowIndex][columnIndex];
        if (typeof expected !== 'number') return value === expected;
        return value !== null && result.numericColumns[columnIndex] && Number(value) === expected;
      }));
}

async function submit(event, exercise, progressKey) {
  event.preventDefault();
  if (runButton.disabled) return;
  const query = editor.value.trim();
  output.replaceChildren();
  if (!query) {
    setStatus('Enter a SQL query first.', 'error');
    editor.focus();
    return;
  }

  const checking = event.submitter === checkButton;
  runButton.disabled = checkButton.disabled = true;
  setStatus(checking ? 'Checking your query…' : 'Running your query…');
  try {
    const results = await execute(query, exercise.tables, checking);
    const [sample] = results;
    output.append(makeTable(sample.columns, sample.values, 'Sample query results'));

    if (!checking) {
      const count = sample.values.length;
      setStatus(sample.truncated ? 'Showing the first 100 rows.' : `${count} ${count === 1 ? 'row' : 'rows'} returned.`);
    } else if (!results.every(result => result.columns.length === exercise.columns.length &&
      result.columns.every((name, i) => name.toLowerCase() === exercise.columns[i]))) {
      setStatus('Check the names and order of your output columns.', 'error');
    } else if (!matchesRows(sample, exercise.expected[0])) {
      setStatus('Check your sample results and sort order.', 'error');
    } else if (!matchesRows(results[1], exercise.expected[1])) {
      setStatus('The sample passed. Check your query against the other cases described in the question.', 'error');
    } else if (editor.value.trim() !== query) {
      setStatus('The submitted query passed both test cases. Submit your latest edits to check them.');
    } else {
      saveProgress(progressKey, true);
      setStatus('Passed both test cases.', 'passed');
    }
  } catch (error) {
    setStatus(error.message, 'error');
  } finally {
    runButton.disabled = checkButton.disabled = false;
  }
}

async function initialize() {
  const loading = document.querySelector('#loading');
  try {
    const id = Number(new URLSearchParams(location.search).get('id'));
    const response = await fetch('./exercises.json');
    if (!response.ok) throw new Error('The exercises could not load. Refresh the page and try again.');
    const exercises = await response.json();
    const exercise = exercises.find(item => item.id === id);
    if (!exercise) throw new Error('Exercise not found. Choose a question from the directory.');
    displayExercise(exercise);
    const progressKey = `sql-practice:exercise:${exercise.id}`;
    restoreProgress(progressKey);
    editor.addEventListener('input', () => {
      saveProgress(progressKey);
      if (status.classList.contains('passed')) {
        setStatus('Query edited. Submit to check your changes.');
      }
    });
    form.addEventListener('submit', event => submit(event, exercise, progressKey));
    editor.addEventListener('keydown', event => {
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        if (!runButton.disabled) form.requestSubmit(runButton);
      }
    });
    loading.remove();
    document.querySelector('#exercise').hidden = false;
  } catch (error) {
    loading.textContent = error.message;
  }
}

initialize();
