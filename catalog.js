import { highlightLesson, syntaxText } from './highlights.js?v=2';
import { isSolved, lessonDone, setLessonDone } from './progress.js?v=1';
import { chapters, topics } from './lessons.js?v=7';
import { exerciseFormat, formatLabels, exerciseUrl, loadBank, loadDrills, loadMock } from './bank.js?v=6';

const params = new URLSearchParams(location.search);
// Preserve links to the former single-function lessons.
const mergedTopics = new Map([['avg', 'sum'], ['max', 'min']]);
if (mergedTopics.has(params.get('topic'))) params.set('topic', mergedTopics.get(params.get('topic')));
if (params.get('format') === 'schema') params.set('format', 'diagram');
const mode = params.get('mode') || 'learn';
const page = document.querySelector('#page');

function node(tag, value = '', className = '') {
  const element = document.createElement(tag);
  element.textContent = value;
  if (className) element.className = className;
  return element;
}

function link(href, value, className = '') {
  const element = node('a', value, className);
  element.href = href;
  return element;
}

function heading(title, description = '') {
  const block = node('div', '', 'page-heading');
  block.append(node('h1', title));
  if (description) block.append(node('p', description, 'muted'));
  page.append(block);
}

function topicLabel(topic) {
  return node('span', topic.priority, 'priority ' + topic.priority.toLowerCase());
}


const symbols = ["M3 4h18v16H3z M3 9h18 M9 9v11 M3 14h18","M15 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0 M21 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0","M4 19V9m5 10V4m6 15v-6m5 6V7","M3 5h12v7H3z M9 16v3h12v-7h-2 M5 16v3","M3 4h18v16H3z M3 9h18 M3 15h18 M9 9v6 M15 9v6","M5 3h5v5H5z M14 16h5v5h-5z M10 5.5h7v6m-3-3 3 3 3-3 M14 18H7v-6m-3 3 3-3 3 3","M3 18a10 10 0 1 1 18 0 M12 14l5-6 M12 6v1M6 10l1 1m4 4a1 1 0 1 1 2 0 1 1 0 1 1-2 0","M3 5h18l-7 8v6l-4 2v-8z","M11 3a9 9 0 1 0 10 10H11z M15 3v6h6a8 8 0 0 0-6-6","M2 12l10-5 10 5-10 5z M2 16l10 5 10-5 M2 8l10-5 10 5"];
const resumeKey = 'sql-practice:last-topic';

function overview() {
  page.classList.add('overview');
  const lead = page.querySelector('.page-heading');
  const track = node('div', '', 'path-info');
  const resume = link('./', '', 'cta');
  resume.id = 'resume';
  track.append(resume, node('span', '', 'path-status'));
  lead.append(track);
  const line = node('div', '', 'section-line');
  line.append(node('h2', 'Chapters'), node('span', chapters.length + ' chapters  /  ' + topics.length + ' lessons'));
  page.append(line);
}

function refreshPath() {
  const resume = page.querySelector('#resume');
  if (!resume) return;
  let recent;
  try { recent = topics.find(t => t.id === localStorage.getItem(resumeKey)); } catch {}
  const pending = topics.filter(t => !lessonDone(t));
  const target = recent && !lessonDone(recent) ? recent : pending[0] || topics[0];
  resume.href = '?topic=' + target.id;
  resume.textContent = !pending.length ? 'Review lessons →' : recent || pending.length < topics.length
    ? 'Continue ' + target.number + ' →' : 'Start learning →';
  resume.title = target.title;
  page.querySelector('.path-status').textContent = (topics.length - pending.length) + ' of ' + topics.length + ' lessons completed';
}

function chapterCard(card, section) {
  const i = chapters.indexOf(section);
  const icon = node('span', '', 'symbol');
  icon.setAttribute('aria-hidden','true');
  icon.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + symbols[i] + '"/></svg>';
  const progress = node('progress');
  progress.max = section.parts.length;
  progress.setAttribute('aria-label', section.title + ' progress');
  const footer = node('div', '', 'chapter-progress');
  footer.append(progress, node('span', '', 'ratio'));
  card.prepend(icon);
  card.append(footer);
}

function syncProgress() {
  refreshPath();
  const solved = new Map();
  const done = id => {
    if (!solved.has(id)) solved.set(id, isSolved(id));
    return solved.get(id);
  };
  const questions = page.querySelectorAll('[data-question]');
  let count = 0;
  for (const item of questions) {
    const complete = done(Number(item.dataset.question));
    item.classList.toggle('completed', complete);
    item.setAttribute('aria-label', item.textContent + (complete ? ', solved' : ''));
    if (complete) count++;
  }
  const counter = page.querySelector('.result-count');
  if (counter) counter.textContent = questions.length + (questions.length === 1 ? ' question' : ' questions') + ' · ' + count + ' solved';

  for (const card of page.querySelectorAll('[data-chapter]')) {
    const chapter = chapters.find(c => c.id === card.dataset.chapter);
    const finished = chapter.parts.filter(lessonDone).length;
    card.classList.toggle('completed', finished === chapter.parts.length);
    card.querySelector('.lesson-number').textContent = 'Chapter ' + String(chapters.indexOf(chapter) + 1).padStart(2, '0');
    card.querySelector('progress').value = finished;
    card.querySelector('.ratio').textContent = finished + ' / ' + chapter.parts.length;
  }
  for (const block of page.querySelectorAll('[data-lesson]')) {
    const topic = topics.find(t => t.id === block.dataset.lesson);
    const complete = lessonDone(topic);
    const solvedCount = topic.learn.filter(done).length;
    const info = block.querySelector('.progress-info');
    block.classList.toggle('completed', complete);
    info.classList.toggle('completed', complete);
    const parts = [];
    if (complete) parts.push('Completed');
    if (topic.learn.length) parts.push(solvedCount + '/' + topic.learn.length + ' solved');
    info.textContent = parts.join(' · ') || 'Reading';
    const toggle = page.querySelector('#mark-lesson');
    if (toggle) {
      toggle.textContent = complete ? '✓ Completed' : 'Mark as complete';
      toggle.setAttribute('aria-pressed', String(complete));
      toggle.title = complete ? 'Mark this lesson as incomplete' : 'Mark this lesson as complete';
    }
  }
}

window.addEventListener('pageshow', syncProgress);
window.addEventListener('storage', event => {
  if (!event.key || event.key.startsWith('sql-practice:')) syncProgress();
});

function renderLearn(bank) {
  page.classList.add('learning');
  const topic = topics.find(item => item.id === params.get('topic'));
  const chapter = chapters.find(item => item.id === (topic?.chapterId || params.get('chapter')));
  if (!topic) {
    const list = node('div', '', 'topic-list');
    if (!chapter) {
      heading('SQL for data interviews', 'Explore PostgreSQL with worked examples and hands-on queries.');
      overview();
      const legend = node('div', '', 'priority-guide');
      for (const [priority, text] of [['Essential', 'Core interview skills'], ['Standard', 'Common extensions'], ['Optional', 'Specialized topics']]) {
        const item = node('span', '', 'muted');
        item.append(topicLabel({ priority }), ' ' + text);
        legend.append(item);
      }
      page.append(legend);
      chapters.forEach(section => {
        const card = link('?chapter=' + section.id, '', 'topic-card');
        card.dataset.chapter = section.id;
        card.append(node('span', '', 'lesson-number'));
        card.append(node('h2', section.title), node('p', section.summary, 'muted'));
        syntaxText(card.querySelector('p'), /\b(?:query clauses|date operations|missing rows|joined result|reporting grain|distributions|membership|missing values|running totals|moving averages|sessions|execution plan|time windows|reporting dates|attribution windows|denominators|repeatable transformations|history)\b/gi, () => 'term');
        chapterCard(card, section);
        list.append(card);
      });
      page.append(list, legend);
      return;
    }
    page.append(link('./', '← All chapters', 'back-link'));
    const chapterNumber = chapters.indexOf(chapter) + 1;
    heading('Chapter ' + chapterNumber + ' · ' + chapter.title, chapter.summary);
    for (const section of topics.filter(item => item.chapterId === chapter.id)) {
      const card = link('?topic=' + section.id, '', 'topic-card');
      const label = node('div', '', 'topic-title');
      label.append(node('h2', section.number + ' ' + section.title), topicLabel(section));
      card.dataset.lesson = section.id;
      card.append(label, node('p', section.summary, 'muted'), node('div', '', 'progress-info'));
      list.append(card);
    }
    page.append(list);
    return;
  }

  page.append(link('?chapter=' + chapter.id, '← ' + chapter.title, 'back-link'));
  page.classList.add('reading');
  try { localStorage.setItem(resumeKey, topic.id); } catch {}
  heading(topic.title);
  const title = page.querySelector('h1');
  title.prepend(node('span', topic.number + ' ', 'lesson-id'));
  const meta = node('div', '', 'lesson-progress');
  meta.dataset.lesson = topic.id;
  meta.append(topicLabel(topic), node('span', '', 'progress-info'));
  meta.append(readingSize());
  page.lastElementChild.append(meta);
  const article = node('article', '', 'lesson');
  const concepts = node('section', '', 'lesson-concepts');
  concepts.append(node('h2', 'Concepts'));
  appendLessonBlocks(concepts, topic.concepts);
  article.append(concepts);

  const examples = node('section', '', 'lesson-examples');
  examples.append(node('h2', 'Worked examples'));
  for (const example of topic.examples) {
    const section = node('section', '', 'worked-example');
    const heading = node('div', '', 'example-heading');
    heading.append(node('h3', example.title), node('p', example.question, 'example-question'));
    section.append(heading);
    appendLessonBlocks(section, example.blocks);
    examples.append(section);
  }
  article.append(examples);
  highlightLesson(article);
  page.append(article);
  const practice = node('section', '', 'lesson practice-links');
  const actions = node('div', '', 'lesson-actions');
  const toggle = node('button');
  toggle.id = 'mark-lesson';
  toggle.type = 'button';
  toggle.addEventListener('click', () => {
    setLessonDone(topic, !lessonDone(topic));
    syncProgress();
  });
  actions.append(node('h2', 'Practice this topic'), toggle);
  practice.append(actions);
  appendLessonBlocks(practice, topic.checks);
  if (topic.checks.length) highlightLesson(practice);
  if (topic.learn.length) {
    practice.append(exerciseList(topic.learn.map(id => bank.get(id)), { from: topic.id }));
  }
  page.append(practice);
  colorLessonColumns(page);
  const nav = node('nav', '', 'lesson-nav');
  const next = topics[topics.indexOf(topic) + 1];
  nav.append(link('?chapter=' + chapter.id, '← ' + chapter.title));
  nav.append(next ? link('?topic=' + next.id, next.number + ' ' + next.title + ' →')
    : link('?mode=practice', 'Practice →'));
  page.append(nav);
}

function readingSize() {
  const group = node('div', '', 'reading-size');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-label', 'Lesson text size');
  const key = 'practice:reading-size';
  const choices = [['small', 'Smaller'], ['normal', 'Default'], ['large', 'Larger']];
  function select(size) {
    page.dataset.text = size;
    for (const button of group.children) {
      button.setAttribute('aria-pressed', String(button.value === size));
    }
  }
  for (const [value, label] of choices) {
    const button = node('button', 'A');
    button.type = 'button';
    button.value = value;
    button.title = label + ' text';
    button.setAttribute('aria-label', button.title);
    button.addEventListener('click', () => {
      select(value);
      try { localStorage.setItem(key, value); } catch {}
    });
    group.append(button);
  }
  let saved;
  try { saved = localStorage.getItem(key); } catch {}
  select(choices.some(([v]) => v === saved) ? saved : 'normal');
  return group;
}


// Mark only text nodes. Preserve the exact source when a learner copies a snippet.
function appendLessonBlocks(section, blocks) {
  const concepts = !section.classList.contains('worked-example');
  const isTable = block => Array.isArray(block.columns);
  const codeIndex = blocks.findIndex(block => block.sql || block.code);
  const tables = blocks.filter(isTable);
  const lastTable = tables[tables.length - 1];
  const inputs = blocks.slice(0, Math.max(codeIndex, 0)).filter(isTable);
  let sources;

  for (const [index, block] of blocks.entries()) {
    if (typeof block === 'string') {
      section.append(node('p', block));
    } else if (isTable(block)) {
      const figure = lessonTable(block);
      if (concepts) {
        figure.dataset.stage = block === tables[0] ? 'concept' : 'illustration';
      } else if (index < codeIndex) {
        figure.dataset.stage = 'source';
        // Only put consecutive inputs side by side. Keep wide schemas full width.
        if (inputs.length > 1 && inputs.length === codeIndex) {
          if (!sources) {
            sources = node('div', '', 'source-tables');
            section.append(sources);
          }
          if (block.columns.length > 3) sources.classList.add('stacked');
          sources.append(figure);
          continue;
        }
      } else {
        figure.dataset.stage = block === lastTable ? 'result' : 'step';
      }
      section.append(figure);
    } else {
      const pre = node('pre');
      pre.append(node('code', block.sql || block.code));
      section.append(pre);
    }
  }
}

// Match repeated field names across a lesson, keeping siblings distinct.
function colorLessonColumns(page) {
  const colors = ['sky', 'violet', 'apricot', 'mint', 'rose', 'gold', 'aqua'];
  const preferred = {
    concept: ['violet', 'apricot', 'aqua'],
    illustration: ['sky', 'rose', 'mint'],
    source: ['sky', 'violet', 'apricot'],
    step: ['sky', 'apricot', 'gold'],
    result: ['violet', 'gold', 'mint']
  };
  const tables = [...page.querySelectorAll('.lesson-table table')].map(table => ({
    table, names: [...table.tHead.rows[0].cells].map(cell => cell.textContent.trim().toLowerCase())
  }));
  // Two inputs can later appear together in the same joined result.
  const fields = new Map();
  for (const {table, names} of tables) {
    const stage = table.closest('figure').dataset.stage;
    const pair = table.closest('.source-tables');
    const tones = names.map((name, i) => {
      if (fields.has(name)) return fields.get(name);
      const peers = tables.filter(t => t.names.includes(name) || (pair && pair.contains(t.table)));
      const taken = new Set(peers.flatMap(t => t.names.map(n => fields.get(n))));
      const first = stage === 'result' && i === names.length - 1 ? 'mint' : preferred[stage]?.[i];
      const tone = [first, ...colors].find(color => color && !taken.has(color)) || colors[i % colors.length];
      fields.set(name, tone);
      return tone;
    });
    for (const row of table.rows) {
      for (const cell of row.cells) {
        cell.dataset.tone = tones[cell.cellIndex];
        if (cell.tagName !== 'TD') continue;
        const value = cell.textContent.trim().toLowerCase();
        if (['true', 'false', 'null', 'none', 'unknown'].includes(value)) cell.dataset.literal = value;
      }
    }
  }
}

function lessonTable({ title, columns, rows }) {
  const figure = node('figure', '', 'lesson-table');
  const wrapper = node('div', '', 'table-wrap');
  wrapper.tabIndex = 0;
  wrapper.setAttribute('role', 'region');
  wrapper.setAttribute('aria-label', title);
  const table = node('table');
  // Explanations use proportional text. Keep data and code in the mono face.
  if (columns.length === 2 && /^(Meaning|Use|How to read it|What .*|Outcome|Rule|Effect|Why it matters|Interpretation|Action|Evidence|Purpose|Question|Included rows|Qualifying offset in days)$/.test(columns[1])) {
    table.classList.add('reference');
  }
  table.append(node('caption', title));
  const header = table.createTHead().insertRow();
  for (const name of columns) {
    const cell = node('th', name);
    cell.scope = 'col';
    header.append(cell);
  }
  const body = table.createTBody();
  for (const row of rows) {
    const tr = body.insertRow();
    for (const value of row) tr.append(node('td', value ?? 'NULL'));
  }
  wrapper.append(table);
  figure.append(wrapper);
  return figure;
}

function exerciseList(exercises, from = {}) {
  const list = node('ul', '', 'exercise-list');
  for (const exercise of exercises) {
    const row = node('li');
    const item = link(exerciseUrl(exercise.id, from), '');
    item.dataset.question = exercise.id;
    const title = node('span', exercise.title);
    if (exercise.diagram) title.append(node('small', formatLabels[exerciseFormat(exercise)], 'exercise-type'));
    item.append(node('span', String(from.from ? list.childElementCount + 1 : exercise.id).padStart(2, '0'), 'exercise-index'), title);
    row.append(item);
    list.append(row);
  }
  return list;
}

function renderPractice(bank) {
  heading('Practice', 'Find questions by topic or work through the full bank.');
  const filters = node('div', '', 'filters');
  const fields = [
    { label: 'Topic', options: [['all', 'All topics'], ...topics.map(topic => [topic.id, topic.number + ' ' + topic.title])] },
    { label: 'Question format', options: [['all', 'All formats'], ...Object.entries(formatLabels)] }
  ];
  const [topicsFilter, formatFilter] = fields.map(({ label, options }) => {
    const wrapper = node('label', label);
    const select = node('select');
    for (const [value, title] of options) {
      const option = node('option', title);
      option.value = value;
      select.append(option);
    }
    wrapper.append(select);
    filters.append(wrapper);
    return select;
  });
  topicsFilter.value = topics.some(topic => topic.id === params.get('topic')) ? params.get('topic') : 'all';
  formatFilter.value = Object.hasOwn(formatLabels, params.get('format')) ? params.get('format') : 'all';
  const searchLabel = node('label', 'Search');
  const search = node('input');
  search.type = 'search';
  search.placeholder = 'Find a question…';
  search.value = params.get('q') || '';
  searchLabel.append(search);
  const statusLabel = node('label', 'Progress');
  const status = node('select');
  for (const [value, text] of [['all','All progress'],['todo','Unsolved'],['done','Solved']]) {
    status.add(new Option(text, value));
  }
  if (['todo','done'].includes(params.get('status'))) status.value = params.get('status');
  statusLabel.append(status);
  filters.prepend(searchLabel);
  filters.append(statusLabel);
  const count = node('p', '', 'muted result-count');
  count.setAttribute('role', 'status');
  const grid = node('div');
  page.append(filters, count, grid);
  function refresh() {
    const topic = topics.find(item => item.id === topicsFilter.value);
    const pool = topic ? topic.practice.map(id => bank.get(id)) : [...bank.values()];
    const candidates = pool.filter(exercise => formatFilter.value === 'all'
      || exerciseFormat(exercise) === formatFilter.value);
    const state = new URLSearchParams({ mode: 'practice', topic: topicsFilter.value, format: formatFilter.value });
    const extra = {};
    const term = search.value.trim().toLowerCase();
    if (term) extra.q = search.value;
    if (status.value !== 'all') extra.status = status.value;
    for (const [key, value] of Object.entries(extra)) state.set(key, value);
    const selection = candidates.filter(q =>
      (status.value === 'all' || (status.value === 'done') === isSolved(q.id)) &&
      (!term || (q.title + ' ' + q.id).toLowerCase().includes(term)));
    history.replaceState(null, '', '?' + state);
    grid.replaceChildren(selection.length ? exerciseList(selection, {
      practice: topicsFilter.value, format: formatFilter.value, ...extra
    }) : node('p', 'No questions match these filters.', 'empty'));
    syncProgress();
  }
  search.addEventListener('input', refresh);
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
  filters.addEventListener('change', event => {
    if (event.target !== search) refresh();
  });
  refresh();
}

function pick(items) {
  return items.splice(Math.floor(Math.random() * items.length), 1)[0];
}

function renderMock(bank) {
  page.classList.add('mock-page');
  heading('Mock Interview', 'Three random questions, including one ER-diagram question.');
  const start = node('button', 'Start round', 'primary');
  start.type = 'button';
  const actions = node('div', '', 'actions');
  const message = node('p', '', 'muted');
  message.setAttribute('role', 'status');
  actions.append(start);
  const round = loadMock();
  if (round?.finished) message.textContent = 'Round complete.';
  if (round && !round.finished && round.ids.every(id => bank.has(id))) {
    actions.prepend(link(exerciseUrl(round.ids[round.step || 0], { mock: 1 }), 'Resume round', 'home-link'));
    start.textContent = 'Start a new round';
  }
  start.addEventListener('click', () => {
    const exercises = [...bank.values()];
    const regular = exercises.filter(exercise => exerciseFormat(exercise) !== 'diagram');
    const diagrams = exercises.filter(exercise => exerciseFormat(exercise) === 'diagram');
    const picked = [pick(regular), pick(regular), pick(diagrams)].map(exercise => exercise.id);
    const ids = [pick(picked), pick(picked), pick(picked)];
    try {
      const token = crypto.randomUUID();
      sessionStorage.setItem('sql-practice:mock', JSON.stringify({ ids, token, step: 0 }));
      location.assign(exerciseUrl(ids[0], { mock: 1 }));
    } catch {
      message.textContent = 'Browser session storage is required to start a round.';
    }
  });
  const steps = node('ol', '', 'round-steps');
  for (const label of ["Three random questions","One ER diagram","Run & submit each query"]) {
    steps.append(node('li', label));
  }
  if (!round || !round.finished) page.append(steps);
  page.append(actions, message);
}

async function initialize() {
  try {
    const bank = new Map((await loadBank()).map(exercise => [exercise.id, exercise]));
    const selector = { learn: './', practice: '?mode=practice', mock: '?mode=mock' }[mode] || './';
    document.querySelector('.modes a:not(.brand)[href="' + selector + '"]').setAttribute('aria-current', 'page');
    page.replaceChildren();
    if (mode === 'practice') renderPractice(bank);
    else if (mode === 'mock') renderMock(bank);
    else {
      if (params.has('topic')) {
        for (const drill of await loadDrills()) bank.set(drill.id, drill);
      }
      renderLearn(bank);
      syncProgress();
    }
  } catch (error) {
    page.replaceChildren(node('p', error.message, 'error'));
  }
}

initialize();
