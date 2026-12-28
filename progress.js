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
  // A merged lesson can have new exercises even if its old completion flag is set.
  return topic.learn.length > 0 && topic.learn.every(isSolved);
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

// Deep links use the original slugs even when two lessons share a new page.
const redirects = new Map([
  ["avg","sum"],
  ["max","min"],
  ["strings","cleanup"],
  ["unique-pairs","self-join"],
  ["as-of","intervals"],
  ["totals","min"],
  ["scalar","derived"],
  ["membership","exists"],
  ["cohorts","count-join"],
  ["value-functions","first-latest"],
  ["attribution","funnel"],
  ["distributions","min"],
  ["subtotals","groups"],
  ["any-all","exists"],
  ["frequencies","group-max"],
  ["cdc","deduplication"],
  ["scd","change-detection"],
  ["experiments","business-metrics"],
  ["keyset","select"],
  ["incremental","select"],
  ["late-data","time-buckets"],
  ["allocation","ratios"],
  ["interval-islands","overlapping-intervals"],
  ["timezone","dates"],
  ["regex","cleanup"],
  ["quantiles","top-n"]
]);
export const currentTopic = id => redirects.get(id) ?? id;
