import { exerciseUrl, loadBank, loadMock } from './bank.js?v=2';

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
  if (exercise.diagram) {
    question.append(renderDiagram(exercise));
    return;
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

function renderDiagram({ tables, diagram }) {
  const ns = 'http://www.w3.org/2000/svg';
  const card = 235;
  const gap = 24;
  const columnHeight = 24;
  const padding = 16;
  const bottom = padding + 39 + Math.max(...tables.map(table => table.columns.length)) * columnHeight;
  const height = bottom + 34 + diagram.relationships.length * 43;
  const width = padding * 2 + tables.length * card + (tables.length - 1) * gap;
  const positions = new Map();
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
  svg.setAttribute('width', width);
  svg.setAttribute('height', height);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-labelledby', 'erd-title erd-description');
  function add(tag, attributes, value = '') {
    const shape = document.createElementNS(ns, tag);
    for (const [key, setting] of Object.entries(attributes)) shape.setAttribute(key, setting);
    if (value) shape.textContent = value;
    svg.append(shape);
  }
  add('title', { id: 'erd-title' }, 'Entity relationship diagram');
  const schemas = tables.map(({ name, columns }) => name + ': ' + columns.map(([column, type]) => column + ' ' + type).join(', '));
  const relationships = diagram.relationships.map(([a, countA, b, countB, key]) =>
    countA + ' ' + a + ' to ' + countB + ' ' + b + ' by ' + key);
  add('desc', { id: 'erd-description' }, [...schemas, ...relationships].join('. '));
  tables.forEach(({ name, columns }, index) => {
    const x = padding + index * (card + gap);
    const h = 38 + columns.length * columnHeight;
    positions.set(name, { mid: x + card / 2, bottom: padding + h });
    add('rect', { x, y: padding, width: card, height: h, rx: 7, class: 'entity-box' });
    add('text', { x: x + 12, y: padding + 24, class: 'entity-title' }, name);
    add('line', { x1: x, y1: padding + 36, x2: x + card, y2: padding + 36, class: 'entity-divider' });
    columns.forEach(([column, type], i) => {
      const y = padding + 55 + i * columnHeight;
      add('text', { x: x + 12, y, class: 'entity-column' }, column + '  ' + type);
      if (diagram.keys[name]?.includes(column)) {
        add('text', { x: x + card - 12, y, 'text-anchor': 'end', class: 'entity-key' }, 'PK');
      }
    });
  });
  diagram.relationships.forEach(([first, firstCount, last, lastCount, label], index) => {
    const a = positions.get(first);
    const b = positions.get(last);
    const offsets = first === last ? [-64, 64] : [index * 12 - 6, index * 12 - 6];
    const start = a.mid + offsets[0];
    const end = b.mid + offsets[1];
    const y = bottom + 33 + index * 43;
    add('path', { d: 'M ' + start + ' ' + a.bottom + ' V ' + y + ' H ' + end + ' V ' + b.bottom, class: 'entity-edge' });
    add('text', { x: start + 7, y: a.bottom + 17, class: 'entity-key' }, firstCount);
    add('text', { x: end - 7, y: b.bottom + 17, 'text-anchor': 'end', class: 'entity-key' }, lastCount);
    add('text', { x: (start + end) / 2, y: y + 18, 'text-anchor': 'middle', class: 'entity-column' }, label);
  });
  const diagramWrap = document.createElement('div');
  diagramWrap.className = 'table-wrap er-diagram';
  diagramWrap.tabIndex = 0;
  diagramWrap.setAttribute('role', 'region');
  diagramWrap.setAttribute('aria-label', 'Entity relationship diagram');
  diagramWrap.append(svg);
  return diagramWrap;
}

function configureNavigation(params, exercise) {
  const back = document.querySelector('#exercise-back');
  const mock = params.has('mock') ? loadMock() : null;
  const index = mock?.ids.indexOf(exercise.id) ?? -1;
  if (index >= 0) {
    back.href = './?mode=mock';
    back.textContent = 'Mock Interview';
    const navigation = document.querySelector('#mock-navigation');
    const position = document.createElement('span');
    position.className = 'muted';
    position.textContent = 'Question ' + (index + 1) + ' of ' + mock.ids.length;
    navigation.append(position);
    const next = document.createElement('a');
    const last = index === mock.ids.length - 1;
    next.className = 'home-link';
    next.href = last ? './?mode=mock' : exerciseUrl(mock.ids[index + 1], { mock: 1 });
    next.textContent = last ? 'Finish round' : 'Next question →';
    if (last) next.addEventListener('click', () => {
      mock.finished = true;
      sessionStorage.setItem('sql-practice:mock', JSON.stringify(mock));
    });
    if (index > 0) {
      const previous = document.createElement('a');
      previous.className = 'home-link';
      previous.href = exerciseUrl(mock.ids[index - 1], { mock: 1 });
      previous.textContent = 'Previous';
      navigation.append(previous);
    }
    navigation.append(next);
    navigation.hidden = false;
    sessionStorage.setItem('sql-practice:mock', JSON.stringify({ ...mock, step: index }));
    return 'sql-practice:mock:' + mock.token + ':' + exercise.id;
  }

  const topic = params.get('from');
  if (topic && /^[a-z-]+$/.test(topic)) {
    back.href = './?topic=' + topic;
    back.textContent = '← Back to lesson';
  } else {
    const practice = new URLSearchParams({ mode: 'practice' });
    if (params.has('practice')) practice.set('topic', params.get('practice'));
    if (params.has('format')) practice.set('format', params.get('format'));
    back.href = './?' + practice;
    back.textContent = '← Practice';
  }
  return 'sql-practice:exercise:' + exercise.id;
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

  const checking = Boolean(exercise.diagram) || event.submitter === checkButton;
  runButton.disabled = checkButton.disabled = true;
  setStatus(checking ? 'Checking your query…' : 'Running your query…');
  try {
    const results = await execute(query, exercise.tables, checking);
    const [sample] = results;
    if (!exercise.diagram) output.append(makeTable(sample.columns, sample.values, 'Sample query results'));

    if (!checking) {
      const count = sample.values.length;
      setStatus(sample.truncated ? 'Showing the first 100 rows.' : `${count} ${count === 1 ? 'row' : 'rows'} returned.`);
    } else if (!results.every(result => result.columns.length === exercise.columns.length &&
      result.columns.every((name, i) => name.toLowerCase() === exercise.columns[i]))) {
      setStatus('Check the names and order of your output columns.', 'error');
    } else if (!matchesRows(sample, exercise.expected[0])) {
      setStatus(exercise.diagram ? 'One or more checks failed.' : 'Check your sample results and sort order.', 'error');
    } else if (!matchesRows(results[1], exercise.expected[1])) {
      setStatus(exercise.diagram ? 'One or more checks failed.' : 'The sample passed. Check your query against the other cases described in the question.', 'error');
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
    const params = new URLSearchParams(location.search);
    const id = Number(params.get('id'));
    const exercises = await loadBank();
    const exercise = exercises.find(item => item.id === id);
    if (!exercise) throw new Error('Exercise not found. Choose a question from the directory.');
    displayExercise(exercise);
    const progressKey = configureNavigation(params, exercise);
    if (exercise.diagram) {
      runButton.hidden = true;
      setStatus('Submit to check your query against two internal datasets.');
    }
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
        if (!runButton.disabled) form.requestSubmit(exercise.diagram ? checkButton : runButton);
      }
    });
    loading.remove();
    document.querySelector('#exercise').hidden = false;
  } catch (error) {
    loading.textContent = error.message;
  }
}

initialize();
