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
