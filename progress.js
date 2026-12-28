// A solved exercise stays solved when the draft is edited or a mock round ends.
const prefix = 'sql-practice:';
const memory = new Map();

function read(key) {
  if (memory.has(key)) return memory.get(key);
  try { return localStorage.getItem(prefix + key); } catch { return null; }
}

function write(key, value) {
  try {
    localStorage.setItem(prefix + key, value);
    memory.delete(key);
  } catch {
    memory.set(key, value);
  }
}

export function rememberSolved(id) {
  write('solved:' + id, '1');
}

export function isSolved(id) {
  if (read('solved:' + id) === '1') return true;
  try {
    // Recognize passing drafts saved by the original two-case grader.
    if (JSON.parse(read('exercise:' + id))?.passed === true) {
      rememberSolved(id);
      return true;
    }
  } catch { /* Ignore a damaged draft. */ }
  return false;
}

export function lessonDone(topic) {
  const choice = read('lesson:' + topic.id);
  if (choice === '1' || choice === '0') return choice === '1';
  return topic.learn.length > 0 && topic.learn.every(isSolved);
}

export function setLessonDone(topic, done) {
  // Undoing an early manual check should still allow the last drill to complete the lesson.
  const allSolved = topic.learn.length > 0 && topic.learn.every(isSolved);
  write('lesson:' + topic.id, done ? '1' : allSolved ? '0' : 'auto');
}

// Preserve manual completion of the former combined lesson. Without a
// manual choice, each new lesson is determined by its own existing drill.
if (read('migration:join-split') !== '1') {
  const choice = read('lesson:self-join');
  if ((choice === '1' || choice === '0') && read('lesson:unique-pairs') === null) {
    write('lesson:unique-pairs', choice);
  }
  write('migration:join-split', '1');
}

// A manual mark covered both examples in the combined intervals lesson.
// Otherwise 1060 and 1018 now earn credit independently, including old drafts.
if (read('migration:interval-split') !== '1') {
  const choice = read('lesson:intervals');
  if ((choice === '1' || choice === '0') && read('lesson:overlapping-intervals') === null) {
    write('lesson:overlapping-intervals', choice);
  }
  write('migration:interval-split', '1');
}

// Each entry records the original lesson, the new lesson and the exercise IDs
// that moved exclusively to it. Shared Practice tags still return to the chosen filter.
const lessonSplits = [
  ['strings', 'regex', [1048]],
  ['totals', 'time-buckets', [1028, 10]],
  ['membership', 'any-all', [1056, 70]],
  ['plans', 'composite-indexes', []],
  ['quality', 'deduplication', [1059, 123, 149]],
  ['scd', 'as-of', [109, 124, 156]]
];

export function exerciseTopic(topic, exerciseId) {
  return lessonSplits.find(([oldId, , ids]) => topic === oldId && ids.includes(exerciseId))?.[1] ?? topic;
}

// Only copy explicit choices once. Automatic completion uses the original
// solved exercise IDs for each half independently.
if (read('migration:focused-lessons') !== '1') {
  for (const [oldId, newId] of lessonSplits) {
    const choice = read('lesson:' + oldId);
    if ((choice === '1' || choice === '0') && read('lesson:' + newId) === null) {
      write('lesson:' + newId, choice);
    }
  }
  write('migration:focused-lessons', '1');
}
