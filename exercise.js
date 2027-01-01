import { records, readOnly, practiceDraft } from './records.js?v=3';
import { practiceOrigin } from './practice-topics.js?v=1';
import { highlightValue } from './highlights.js?v=2';
import { isSolved, rememberSolved, exerciseTopic, currentTopic } from './progress.js?v=12';
import { exerciseFormat, practiceLabel, formatLabels, exerciseUrl, loadBank, loadDrills, loadMock, loadInterviews } from './bank.js?v=19';

const form = document.querySelector('#query-form');
const editor = document.querySelector('#query');
const status = document.querySelector('#status');
const output = document.querySelector('#result');
const [runButton, checkButton] = form.querySelectorAll('button[type=submit]');
let codeView;

function focusQuery() {
  (codeView || editor).focus();
}

async function setupEditor(exercise) {
  const panel = form.closest('.panel');
  const expand = document.querySelector('#maximize');
  const apple = /Mac|iPhone|iPad/.test(navigator.platform);
  const shortcut = apple ? '⌘' : 'Ctrl+';
  const action = exercise.diagram ? checkButton : runButton;
  action.setAttribute('aria-keyshortcuts', 'Control+Enter Meta+Enter');
  function resize(expanded) {
    panel.classList.toggle('expanded', expanded);
    document.querySelector('header').inert = expanded;
    document.querySelector('.prompt').inert = expanded;
    expand.setAttribute('aria-pressed', String(expanded));
    expand.title = expanded ? 'Restore editor (Esc)' : 'Expand editor';
    expand.setAttribute('aria-label', expand.title);
    expand.querySelector('path').setAttribute('d', expanded
      ? 'M3 8h5V3m4 0v5h5M3 12h5v5m4 0v-5h5'
      : 'M3 8V3h5m4 0h5v5M3 12v5h5m4 0h5v-5');
    focusQuery();
    codeView?.requestMeasure();
  }
  expand.addEventListener('click', () => resize(!panel.classList.contains('expanded')));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !e.defaultPrevented && panel.classList.contains('expanded')) resize(false);
  });
  // Keep the textarea usable if the optional editor bundle fails to load.
  try {
    const { mount } = await import('./editor/sql-editor.js?v=4');
    codeView = mount(editor, exercise.tables, document.querySelector('#cursor-position'), () => {
      if (!action.disabled) form.requestSubmit(action);
    });
    document.querySelector('#editor-keys').textContent = 'Tab to complete or indent · ' + shortcut + '/ to comment';
    document.querySelector('#editor-meta').hidden = false;
  } catch (error) {
    console.warn('Using the plain SQL editor.', error);
  }
}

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
    for (const value of row) {
      const cell = tr.insertCell();
      cell.textContent = value ?? 'NULL';
      highlightValue(cell);
    }
  }
  wrap.append(table);
  return wrap;
}

function displayExercise(exercise) {
  document.title = `${exercise.title} | SQL Live Coding`;
  const params = new URLSearchParams(location.search);
  const index = document.querySelector('#question-index');
  if (exercise.id >= 1000 || params.has('from')) {
    index.textContent = 'Learn · Exercise';
  } else {
    const label = params.has('mock') ? exercise.difficulty : practiceLabel(exercise);
    index.textContent = '#' + String(exercise.id).padStart(2, '0');
    if (label) {
      const badge = document.createElement('span');
      badge.textContent = label;
      if (label === 'Important') badge.className = 'level-important';
      index.append(' · ', badge);
    }
  }
  document.querySelector('#question-title').textContent = exercise.title;
  const question = document.querySelector('#question');

  for (const paragraph of exercise.prompt) {
    const p = document.createElement('p');
    p.textContent = paragraph;
    question.append(p);
  }
  if (exercise.diagram) {
    question.append(diagramFigure(exercise));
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

function diagramFigure(exercise) {
  const { id, title, tables, diagram } = exercise;
  const format = formatLabels[exerciseFormat(exercise)];
  document.querySelector('#exercise').classList.add('with-diagram');
  const schema = tables.map(({ name, columns }) => {
    const fields = columns.map(([column, type]) =>
      column + ' ' + type + (diagram.keys[name]?.includes(column) ? ' PK' : '') +
      (diagram.relationships.some(e => e.kind === 'fk' && e.from === name && e.field === column) ? ' FK' : ''));
    return name + ' (' + fields.join(', ') + ')';
  });
  const links = diagram.relationships.map(e => e.kind === 'fk'
    ? e.from + '.' + e.field + ' references ' + e.to + '.' + e.target + ' (' + e.verb + ')'
    : diagram.note);
  const description = [...schema, ...links].join('. ');

  const figure = document.createElement('figure');
  figure.className = 'er-diagram';
  const expand = document.createElement('button');
  expand.type = 'button';
  expand.setAttribute('aria-haspopup', 'dialog');
  const label = document.createElement('span');
  label.className = 'diagram-label';
  label.textContent = format;
  const action = document.createElement('span');
  action.textContent = 'Expand ⤢';
  label.append(action);
  const image = new Image();
  image.alt = description;
  image.addEventListener('error', () => {
    figure.classList.add('schema-fallback');
    figure.textContent = description;
  });
  image.src = './diagrams/' + (exercise.diagramId ?? id) + '.svg?v=3';
  expand.append(label, image);
  figure.append(expand);
  if (diagram.note) {
    const caption = document.createElement('figcaption');
    caption.textContent = diagram.note;
    figure.append(caption);
  }

  const dialog = document.createElement('dialog');
  dialog.className = 'diagram-viewer';
  dialog.setAttribute('aria-label', format + ' for ' + title);
  const bar = document.createElement('div');
  bar.className = 'panel-head';
  const heading = document.createElement('strong');
  heading.textContent = title;
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Close ×';
  bar.append(heading, close);
  const viewport = document.createElement('div');
  viewport.className = 'diagram-viewport';
  viewport.tabIndex = 0;
  viewport.append(image.cloneNode());
  dialog.append(bar, viewport);
  figure.append(dialog);
  expand.addEventListener('click', () => dialog.showModal());
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  return figure;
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

  // Keep saved exercise links pointing to the right lesson after topic splits.
  function sourceTopic(key) {
    const topic = exerciseTopic(params.get(key), exercise.id);
    if (topic === 'intervals' && [1018, 90, 124].includes(exercise.id)) return 'overlapping-intervals';
    if (topic === 'cohorts' && key === 'practice') return 'count-join';
    return currentTopic(topic);
  }
  const topic = sourceTopic('from');
  if (topic && /^[a-z-]+$/.test(topic)) {
    const origin = new URLSearchParams({ topic });
    if (['knowledge', 'patterns'].includes(params.get('track'))) origin.set('track', params.get('track'));
    back.href = './?' + origin;
    back.textContent = '← Back to lesson';
  } else {
    const practice = new URLSearchParams({ mode: 'practice' });
    if (params.has('practice')) practice.set('topic', practiceOrigin(sourceTopic('practice'), exercise.id));
    if (params.has('format')) practice.set('format', params.get('format'));
    for (const key of ['q', 'status', 'difficulty']) if (params.has(key)) practice.set(key, params.get(key));
    back.href = './?' + practice;
    back.textContent = '← Practice';
  }
  return 'sql-practice:exercise:' + exercise.id;
}

function setStatus(message, state = '') {
  status.textContent = message;
  status.className = `muted ${state}`;
}

const suiteVersion = 2;
let extraCases;

async function prepareCases(exercise, checking) {
  const { tables, expected } = exercise;
  if (!checking) return { tables, datasets: ['sample'] };
  if (!exercise.extra && !extraCases) {
    const response = await fetch('./test-cases.json?v=' + suiteVersion);
    if (!response.ok) throw new Error('Could not load test cases. Please try again.');
    extraCases = await response.json();
  }
  const extra = exercise.extra ?? extraCases[exercise.id];
  if (!extra?.length || extra.some(c => c.data.length !== tables.length || !Array.isArray(c.expected))) {
    throw new Error('Test cases unavailable. Refresh and try again.');
  }
  const names = extra.map((_, i) => 'case' + (i + 3));
  return {
    datasets: ['sample', 'test', ...names],
    tables: tables.map((table, index) => ({
      ...table, ...Object.fromEntries(names.map((name, i) => [name, extra[i].data[index]]))
    })),
    expected: [...expected, ...extra.map(c => c.expected)]
  };
}

function showDatabaseError(error, query) {
  if (!error.code) {
    setStatus(error.message, 'error');
    return;
  }
  const parts = [error.severity, error.code].filter(Boolean);
  setStatus(parts.join(' ') + ': ' + error.message, 'error');
  const lines = [];
  const pos = Number(error.position);
  if (pos > 0) {
    const before = Array.from(query).slice(0, pos - 1).join('');
    const chunks = before.split('\n');
    const line = chunks.length;
    const column = Array.from(chunks.at(-1)).length + 1;
    const source = query.split('\n')[line - 1] ?? '';
    lines.push('LINE ' + line + ', COLUMN ' + column, source, chunks.at(-1).replace(/[^\t]/gu, ' ') + '^');
  }
  if (error.detail) lines.push('DETAIL: ' + error.detail);
  if (error.hint) lines.push('HINT: ' + error.hint);
  if (error.where) lines.push('CONTEXT: ' + error.where);
  if (lines.length) {
    const diagnostic = document.createElement('pre');
    diagnostic.className = 'sql-error';
    diagnostic.textContent = lines.join('\n');
    output.append(diagnostic);
  }
}

function restoreProgress(key) {
  try {
    const progress = JSON.parse(records.getItem(key));
    if (typeof progress?.query !== 'string') return;
    editor.value = progress.query;
    if (progress.passed === true) {
      if (progress.suiteVersion === suiteVersion) setStatus('Passed all test cases.', 'passed');
      else setStatus('Previously passed. Submit again to check the new test cases.');
    }
  } catch {
    // An unreadable or unavailable saved draft should not prevent practice.
  }
}

function saveProgress(key, passed = false) {
  try {
    if (editor.value) {
      records.setItem(key, JSON.stringify({ query: editor.value, passed, suiteVersion }));
    } else {
      records.removeItem(key);
    }
  } catch {
    // The editor and grader still work when browser storage is unavailable.
  }
}

function execute(query, tables, datasets, diagram) {
  return new Promise((resolve, reject) => {
    let worker;
    let timeout;
    function finish(error, results) {
      clearTimeout(timeout);
      worker?.terminate();
      if (error) reject(typeof error === 'string' ? new Error(error) : error);
      else resolve(results);
    }
    try {
      worker = new Worker('./postgres-worker.js?v=4', { type: 'module' });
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
    worker.postMessage({ query, tables, datasets, diagram });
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
  const query = editor.value;
  output.replaceChildren();
  if (!query.trim()) {
    setStatus('Enter a SQL query first.', 'error');
    focusQuery();
    return;
  }

  const checking = Boolean(exercise.diagram) || event.submitter === checkButton;
  runButton.disabled = checkButton.disabled = true;
  setStatus(checking ? 'Checking your query…' : 'Running your query…');
  try {
    const { tables, datasets, expected } = await prepareCases(exercise, checking);
    const results = await execute(query, tables, datasets, exercise.diagram);
    if (results.length !== datasets.length) throw new Error('Incomplete results. Please try again.');
    const [sample] = results;
    if (!exercise.diagram) output.append(makeTable(sample.columns, sample.values, 'Sample query results'));

    if (!checking) {
      const count = sample.values.length;
      setStatus(sample.truncated ? 'Showing the first 100 rows.' : `${count} ${count === 1 ? 'row' : 'rows'} returned.`);
    } else if (!results.every(result => result.columns.length === exercise.columns.length &&
      result.columns.every((name, i) => name.toLowerCase() === exercise.columns[i]))) {
      setStatus('Check the names and order of your output columns.', 'error');
    } else if (!matchesRows(sample, expected[0])) {
      setStatus(exercise.diagram ? 'One or more checks failed.' : 'Check your sample results and sort order.', 'error');
    } else if (!results.every((result, i) => matchesRows(result, expected[i]))) {
      setStatus(exercise.diagram ? 'One or more checks failed.' : 'The sample passed. Check your query against the other cases described in the question.', 'error');
    } else if (editor.value !== query) {
      setStatus('The submitted query passed all test cases. Submit your latest edits to check them.');
    } else {
      saveProgress(progressKey, true);
      if (!readOnly || progressKey.includes(':mock:')) {
        rememberSolved(exercise.id);
        const index = document.querySelector('#question-index');
        index.classList.add('completed');
        index.title = 'Solved';
      }
      setStatus('Passed all test cases.', 'passed');
    }
  } catch (error) {
    showDatabaseError(error, query);
  } finally {
    runButton.disabled = checkButton.disabled = false;
  }
}

async function initialize() {
  const loading = document.querySelector('#loading');
  try {
    const params = new URLSearchParams(location.search);
    const id = Number(params.get('id'));
    const exercises = id >= 1000 ? await loadDrills() : id >= 144 ? await loadInterviews() : await loadBank();
    const exercise = exercises.find(item => item.id === id);
    if (!exercise) throw new Error('Exercise not found. Choose a question from the directory.');
    displayExercise(exercise);
    const progressKey = configureNavigation(params, exercise);
    if (exercise.diagram) {
      runButton.hidden = true;
      setStatus('Submit to check your query against all test cases.');
    }
    restoreProgress(progressKey);
    practiceDraft(progressKey, editor);
    const index = document.querySelector('#question-index');
    if (isSolved(exercise.id)) {
      index.classList.add('completed');
      index.title = 'Solved';
    }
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
    setupEditor(exercise);
  } catch (error) {
    loading.textContent = error.message;
  }
}

initialize();
