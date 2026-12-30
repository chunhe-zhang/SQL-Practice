import { highlightLesson, syntaxText } from './highlights.js?v=2';
import { isSolved, lessonDone, currentTopic } from './progress.js?v=10';
import { chapters, topics } from './lessons.js?v=40';
import { exerciseFormat, practiceLabel, formatLabels, exerciseUrl, loadBank, loadDrills, loadMock, isArchived, practiceBank } from './bank.js?v=17';

const params = new URLSearchParams(location.search);
if (params.has('topic')) params.set('topic', currentTopic(params.get('topic')));
if (params.get('chapter') === 'engineering') params.set('chapter', 'analytics');
if (params.get('chapter') === 'metrics') params.set('chapter', 'analytics');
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

const symbols = ["M3 4h18v16H3z M3 9h18 M9 9v11 M3 14h18","M15 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0 M21 12a6 6 0 1 1-12 0 6 6 0 0 1 12 0","M4 19V9m5 10V4m6 15v-6m5 6V7","M3 5h12v7H3z M9 16v3h12v-7h-2 M5 16v3","M3 4h18v16H3z M3 9h18 M3 15h18 M9 9v6 M15 9v6","M5 3h5v5H5z M14 16h5v5h-5z M10 5.5h7v6m-3-3 3 3 3-3 M14 18H7v-6m-3 3 3-3 3 3","M3 18a10 10 0 1 1 18 0 M12 14l5-6 M12 6v1M6 10l1 1m4 4a1 1 0 1 1 2 0 1 1 0 1 1-2 0","M3 5h18l-7 8v6l-4 2v-8z","M11 3a9 9 0 1 0 10 10H11z M15 3v6h6a8 8 0 0 0-6-6","M2 12l10-5 10 5-10 5z M2 16l10 5 10-5 M2 8l10-5 10 5"];

const tracks = { knowledge: 'Knowledge', patterns: 'Patterns' };
const track = Object.hasOwn(tracks, params.get('track')) ? params.get('track') : 'all';
const visible = lessons => track === 'all' ? lessons : lessons.filter(t => t.track === track);
const learnURL = (key, value, filter = track) => {
  const query = new URLSearchParams();
  if (key) query.set(key, value);
  if (filter !== 'all') query.set('track', filter);
  return query.size ? '?' + query : './';
};

function trackPicker(chapter) {
  const bar = node('nav', '', 'track-picker');
  bar.setAttribute('aria-label', 'Filter lessons');
  const lessons = chapter?.parts || topics;
  for (const [key, name] of Object.entries({ all: 'All', ...tracks })) {
    const count = lessons.filter(t => key === 'all' || t.track === key).length;
    if (!count) continue;
    const option = link(learnURL(chapter && 'chapter', chapter?.id, key), name);
    option.dataset.track = key;
    option.append(node('span', String(count)));
    if (track === key) option.setAttribute('aria-current', 'page');
    bar.append(option);
  }
  return bar;
}

function renderMeters(container, lessons) {
  const rows = [];
  for (const [key, name] of Object.entries(tracks)) {
    const group = lessons.filter(t => t.track === key);
    if (!group.length) continue;
    const done = group.filter(lessonDone).length;
    const meter = node('div', '', 'track-meter');
    const bar = node('progress');
    bar.max = group.length;
    bar.value = done;
    bar.setAttribute('aria-label', name + ' lessons completed');
    meter.dataset.track = key;
    meter.classList.toggle('finished', done === group.length);
    meter.append(node('span', name), bar, node('span', done + ' / ' + group.length));
    rows.push(meter);
  }
  container.replaceChildren(...rows);
}

const resumeKey = 'sql-practice:last-topic';

function overview() {
  page.classList.add('overview');
  const lead = page.querySelector('.page-heading');
  const pathInfo = node('div', '', 'path-info');
  const resume = link('./', '', 'cta');
  resume.id = 'resume';
  pathInfo.append(resume, node('span', '', 'path-status'));
  lead.append(pathInfo);
  if (track === 'all') lead.append(node('div', '', 'path-meters'));
  const line = node('div', '', 'section-line');
  line.append(node('h2', 'Chapters'), trackPicker());
  page.append(line);
}

function showQuestions(container, finished, total) {
  const percent = total ? Math.round(100 * finished / total) : 0;
  const label = total + (total === 1 ? ' question' : ' questions') + ' · ' + finished + ' solved';
  container.classList.add('study-progress');
  container.replaceChildren(node('span', label));
  if (!total) return;
  const bar = node('progress');
  bar.max = total;
  bar.value = finished;
  bar.setAttribute('aria-label', 'Questions solved in this view');
  const figure = node('strong', percent + '%');
  figure.setAttribute('aria-hidden', 'true');
  container.append(figure, bar);
  container.classList.toggle('finished', finished === total);
}

function showLessons(container, lessons) {
  const done = lessons.filter(lessonDone).length;
  const total = lessons.length;
  container.classList.add('study-progress');
  container.classList.toggle('finished', done === total);
  const label = node('span', done + ' / ' + total + (track === 'all' ? ' lessons completed' : ' ' + tracks[track] + ' completed'));
  const percent = node('strong', Math.round(100 * done / total) + '%');
  percent.setAttribute('aria-hidden', 'true');
  const bar = node('progress');
  bar.max = total;
  bar.value = done;
  bar.setAttribute('aria-label', 'Lessons completed');
  container.replaceChildren(label, percent, bar);
}

function refreshPath() {
  const meter = page.querySelector('.chapter-meter');
  if (meter) {
    const chapter = chapters.find(c => c.id === meter.dataset.section);
    showLessons(meter, visible(chapter.parts));
    for (const group of page.querySelectorAll('.group-meter')) {
      renderMeters(group, chapter.parts.filter(t => t.track === group.dataset.track));
    }
  }
  const resume = page.querySelector('#resume');
  if (!resume) return;
  const scope = visible(topics);
  const pending = scope.filter(t => !lessonDone(t));
  let recent;
  try {
    const last = localStorage.getItem(resumeKey);
    recent = currentTopic(last);
    // Resume the first unfinished drill from the former combined lesson.
    if (last === 'derived' || last === 'scalar') {
      if (!isSolved(1057)) recent = 'with-basics';
      else if (!isSolved(1043) || !isSolved(87)) recent = 'window-basics';
    }
  } catch {}
  const target = pending.find(t => t.id === recent) || pending[0] || scope[0];
  resume.href = learnURL('topic', target.id);
  resume.textContent = !pending.length ? 'Review lessons →' : recent || pending.length < scope.length
    ? 'Continue ' + target.number + ' →' : 'Start learning →';
  resume.title = target.title;
  showLessons(page.querySelector('.path-status'), scope);
  if (track === 'all') renderMeters(page.querySelector('.path-meters'), scope);
}

function chapterCard(card, section) {
  const i = chapters.indexOf(section);
  const icon = node('span', '', 'symbol');
  icon.setAttribute('aria-hidden','true');
  icon.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + symbols[[0, 1, 2, 3, 4, 5, 8, 9][i]] + '"/></svg>';
  card.prepend(icon);
  card.append(node('div', '', 'chapter-progress'));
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
  if (counter) showQuestions(counter, count, questions.length);

  for (const card of page.querySelectorAll('[data-chapter]')) {
    const chapter = chapters.find(c => c.id === card.dataset.chapter);
    const required = visible(chapter.parts);
    card.classList.toggle('completed', required.length > 0 && required.every(lessonDone));
    card.querySelector('.lesson-number').textContent = 'Chapter ' + String(chapters.indexOf(chapter) + 1).padStart(2, '0');
    renderMeters(card.querySelector('.chapter-progress'), required);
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
  }
}

window.addEventListener('pageshow', syncProgress);
window.addEventListener('storage', event => {
  if (!event.key || event.key.startsWith('sql-practice:')) syncProgress();
});

function renderLearn(bank) {
  page.classList.add('learning');
  const topic = topics.find(item => item.id === params.get('topic'));
  if (topic && track !== 'all' && track !== topic.track) {
    location.replace(learnURL('topic', topic.id, 'all'));
    return;
  }
  const chapter = chapters.find(item => item.id === (topic?.chapterId || params.get('chapter')));
  if (!topic) {
    if (!chapter) {
      const list = node('div', '', 'topic-list');
      heading('SQL Live Coding', 'Learn SQL functions in Knowledge. Practice reusable interview solutions in Patterns.');
      overview();
      chapters.forEach(section => {
        if (!visible(section.parts).length) return;
        const card = link(learnURL('chapter', section.id), '', 'topic-card');
        card.dataset.chapter = section.id;
        card.append(node('span', '', 'lesson-number'));
        card.append(node('h2', section.title), node('p', section.summary, 'muted'));
        syntaxText(card.querySelector('p'), /\b(?:sort rows|missing values|missing combinations|double counting|membership|running totals|moving averages|streaks|sessions|retention|duplicate keys|snapshots)\b/gi, () => 'term');
        chapterCard(card, section);
        list.append(card);
      });
      page.append(list);
      return;
    }

    if (!visible(chapter.parts).length) {
      location.replace(learnURL('chapter', chapter.id, 'all'));
      return;
    }
    page.append(link(learnURL(), '← All chapters', 'back-link'));
    const chapterNumber = chapters.indexOf(chapter) + 1;
    heading('Chapter ' + chapterNumber + ' · ' + chapter.title, chapter.summary);
    const meter = node('div', '', 'chapter-meter');
    meter.dataset.section = chapter.id;
    page.querySelector('.page-heading').append(meter);
    if (new Set(chapter.parts.map(t => t.track)).size > 1) page.append(trackPicker(chapter));
    for (const key of Object.keys(tracks)) {
      const sections = visible(topics).filter(t => t.chapterId === chapter.id && t.track === key);
      if (!sections.length) continue;
      const group = node('section', '', 'track-section');
      group.dataset.track = key;
      const head = node('div', '', 'group-meter');
      head.dataset.track = key;
      head.setAttribute('role', 'heading');
      head.setAttribute('aria-level', '2');
      const cards = node('div', '', 'topic-list');
      for (const section of sections) {
        const card = link(learnURL('topic', section.id), '', 'topic-card');
        card.dataset.lesson = section.id;
        const label = node('div', '', 'topic-title');
        label.append(node('h2', section.number + ' ' + section.title));
        card.append(label, node('p', section.summary, 'muted'), node('div', '', 'progress-info'));
        cards.append(card);
      }
      group.append(head, cards);
      page.append(group);
    }
    return;
  }

  page.dataset.track = topic.track;
  page.append(link(learnURL('chapter', chapter.id), '← ' + chapter.title, 'back-link'));
  page.classList.add('reading');
  try { localStorage.setItem(resumeKey, topic.id); } catch {}
  heading(topic.title);
  const title = page.querySelector('h1');
  title.prepend(node('span', topic.number + ' ', 'lesson-id'));
  const meta = node('div', '', 'lesson-progress');
  meta.dataset.lesson = topic.id;
  meta.append(node('span', tracks[topic.track], 'track-label'), node('span', '', 'progress-info'));
  meta.append(readingSize());
  page.lastElementChild.append(meta);
  const article = node('article', '', 'lesson');
  const concepts = node('section', '', 'lesson-concepts');

  if (topic.guide) {
    const guide = node('section', '', 'guide');
    guide.append(node('h2', 'Recognize the pattern'), node('p', topic.guide.cue));
    const steps = node('ol');
    for (const step of topic.guide.steps) steps.append(node('li', step));
    guide.append(steps);
    article.append(guide);
  }
  concepts.append(node('h2', topic.guide ? 'Quick reference' : 'Concepts'));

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
  if (topic.guide) {
    const note = node('aside', '', 'pitfall');
    note.append(node('strong', 'Common mistake'), node('span', topic.guide.mistake));
    article.append(note);
  }

  highlightLesson(article);
  if (topic.guide) {
    for (const pre of examples.querySelectorAll('pre')) {
      const row = node('div', '', 'template-row');
      const copy = node('button', 'Copy SQL');
      copy.type = 'button';
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(pre.textContent);
          copy.textContent = 'Copied ✓';
        } catch {
          const range = document.createRange();
          range.selectNodeContents(pre);
          const selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
          copy.textContent = 'SQL selected';
        }
        setTimeout(() => { copy.textContent = 'Copy SQL'; }, 1800);
      });
      row.append(node('strong', 'SQL template'), copy);
      pre.before(row);
    }
  }
  page.append(article);
  const practice = node('section', '', 'lesson practice-links');
  const actions = node('div', '', 'lesson-actions');
  actions.append(node('h2', 'Practice this topic'));
  practice.append(actions);
  if (topic.learn.length) {
    practice.append(exerciseList(topic.learn.map(id => bank.get(id)), { from: topic.id, ...(track === 'all' ? {} : { track }) }));
  }
  page.append(practice);
  const nav = node('nav', '', 'lesson-nav');
  const path = visible(topics);
  const next = path[path.indexOf(topic) + 1];
  nav.append(link(learnURL('chapter', chapter.id), '← ' + chapter.title));
  nav.append(next ? link(learnURL('topic', next.id), next.number + ' ' + next.title + ' →')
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
  const tables = blocks.filter(block => isTable(block) && !block.source && !block.recap);
  const lastTable = tables[tables.length - 1];
  const stage = (block, index) => {
    if (!block?.columns) return null;
    if (block.source) return 'source';
    if (block.recap) return 'concept';
    if (concepts) return block === tables[0] ? 'concept' : 'illustration';
    if (index < codeIndex) return 'source';
    return block.result || block === lastTable ? 'result' : 'step';
  };
  // Keep input tables together and give a post-query comparison its own line.
  const groupAt = index => {
    const role = stage(blocks[index], index);
    if (role === 'source') return 'source';
    if (role === 'step' || role === 'result') return 'output';
    return null;
  };
  let group;

  for (const [index, block] of blocks.entries()) {
    if (typeof block === 'string') {
      section.append(node('p', block));
    } else if (isTable(block)) {
      const figure = lessonTable(block);
      figure.dataset.stage = stage(block, index);
      const key = groupAt(index);
      if (key && (groupAt(index - 1) === key || groupAt(index + 1) === key)) {
        if (groupAt(index - 1) !== key) {
          group = node('div', '', 'table-group');
          section.append(group);
        }
        group.append(figure);
      } else {
        section.append(figure);
      }
    } else {
      const pre = node('pre');
      pre.append(node('code', block.sql || block.code));
      section.append(pre);
    }
  }
}

function lessonTable({ title, columns, rows, recap }) {
  const figure = node('figure', '', 'lesson-table');
  // Native captions do not contribute their full text width to table sizing.
  figure.style.setProperty('--caption-length', title.length);
  const wrapper = node('div', '', 'table-wrap');
  wrapper.tabIndex = 0;
  wrapper.setAttribute('role', 'region');
  wrapper.setAttribute('aria-label', title);
  const table = node('table');
  if (recap && columns.length >= 3) table.classList.add('comparison');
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
    row.forEach((value, index) => {
      const cell = node('td', value ?? 'NULL');
      if (recap) cell.dataset.label = columns[index];
      tr.append(cell);
    });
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
    if (!from.from && exercise.difficulty) {
      const label = practiceLabel(exercise);
      const badge = node('small', label, 'exercise-type level-' + label.toLowerCase());
      if (exercise.diagram) badge.append(node('span', ' · ER diagram'));
      title.append(badge);
    } else if (exercise.diagram) title.append(node('small', formatLabels[exerciseFormat(exercise)], 'exercise-type'));
    item.append(node('span', String(from.from ? list.childElementCount + 1 : exercise.id).padStart(2, '0'), 'exercise-index'), title);
    row.append(item);
    list.append(row);
  }
  return list;
}

function renderPractice(bank) {
  page.classList.add('practice-page');
  heading('Practice', 'Solve SQL interview questions across topics, with sample data or an ER diagram.');
  const filters = node('div', '', 'filters');
  const practiceTopics = topics.filter(topic => topic.practice.some(id => bank.has(id)));
  const fields = [
    { label: 'Topic', options: [['all', 'All topics']] },
    { label: 'Difficulty', options: [['all', 'All levels'], ['Important', 'Important'], ['Easy', 'Easy'], ['Medium', 'Medium']] },
    { label: 'Question format', options: [['all', 'All formats'], ...Object.entries(formatLabels)] }
  ];
  const [topicsFilter, difficulty, formatFilter] = fields.map(({ label, options }) => {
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

  for (const [key, name] of Object.entries(tracks)) {
    const group = node('optgroup');
    group.label = name;
    group.append(new Option('All ' + name, key));
    for (const t of practiceTopics.filter(t => t.track === key)) {
      group.append(new Option(t.number + ' ' + t.title, t.id));
    }
    topicsFilter.append(group);
  }
  topicsFilter.value = [...topicsFilter.options].some(o => o.value === params.get('topic')) ? params.get('topic') : 'all';

  if ([...difficulty.options].some(option => option.value === params.get('difficulty'))) {
    difficulty.value = params.get('difficulty');
  }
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
    const group = practiceTopics.filter(t => t.track === topicsFilter.value);
    const ids = topic?.practice ?? (group.length ? [...new Set(group.flatMap(t => t.practice))] : null);
    const pool = ids ? ids.map(id => bank.get(id)).filter(Boolean) : [...bank.values()];
    const candidates = pool.filter(exercise => formatFilter.value === 'all'
      || exerciseFormat(exercise) === formatFilter.value);
    const state = new URLSearchParams({ mode: 'practice', topic: topicsFilter.value, format: formatFilter.value });
    const extra = {};
    const term = search.value.trim().toLowerCase();
    if (difficulty.value !== 'all') extra.difficulty = difficulty.value;
    if (term) extra.q = search.value;
    if (status.value !== 'all') extra.status = status.value;
    for (const [key, value] of Object.entries(extra)) state.set(key, value);
    const selection = candidates.filter(q =>
      (difficulty.value === 'all' || practiceLabel(q) === difficulty.value) &&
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
  if (round && !round.finished && round.ids.every(id => bank.has(id) || isArchived(id))) {
    actions.prepend(link(exerciseUrl(round.ids[round.step || 0], { mock: 1 }), 'Resume round', 'home-link'));
    start.textContent = 'Start a new round';
  }
  start.addEventListener('click', () => {
    const exercises = [...bank.values()];
    const regular = exercises.filter(exercise => exerciseFormat(exercise) !== 'diagram');
    const diagrams = exercises.filter(exercise => exerciseFormat(exercise) === 'diagram');
    const picked = [pick(regular.filter(q => q.difficulty === 'Easy')),
      pick(regular.filter(q => q.difficulty === 'Medium')), pick(diagrams)].map(exercise => exercise.id);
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
    const exercises = mode === 'practice' || mode === 'mock' ? await practiceBank(topics) : await loadBank();
    const bank = new Map(exercises.map(exercise => [exercise.id, exercise]));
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
