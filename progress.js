import { records } from './records.js?v=3';
// A solved exercise stays solved when the draft is edited or a mock round ends.
const prefix = 'sql-practice:';
const memory = new Map();

function read(key) {
  if (memory.has(key)) return memory.get(key);
  try { return records.getItem(prefix + key); } catch { return null; }
}

function write(key, value) {
  try {
    records.setItem(prefix + key, value);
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
  ['membership', 'exists', [1056, 70, 1032]],
  ['self-join', 'unique-pairs', [1016]],
  ['join-filter', 'missing-matches', [3]],
  ['full-join', 'outer-join', [1035]],
  ['ratios', 'conversion', [14]],
  ['exists', 'membership', [1021]],
  ['top-n', 'cte', [78]],
  ['lag', 'next-event', [62]],
  ['first-latest', 'nth', [23]],
  ['plans', 'composite-indexes', []],
  ['quality', 'first-latest', [1059, 123, 149]],
  ['scd', 'as-of', [109, 124, 156]]
];

// Old Learn and Practice links carry the original exercise ID.
const formerSubqueries = new Map([
  [1057, 'with-basics'], [1043, 'window-basics'], [87, 'window-basics'],
  [22, 'with-basics'], [24, 'top-n'], [70, 'min'], [76, 'having'],
  [79, 'first-latest'], [147, 'division'], [150, 'window-basics']
]);

export function exerciseTopic(topic, exerciseId) {
  if (topic === 'derived' || topic === 'scalar') return formerSubqueries.get(exerciseId) ?? topic;
  return lessonSplits.find(([oldId, , ids]) => topic === oldId && ids.includes(exerciseId))?.[1] ?? topic;
}

// Deep links use the original slugs even when two lessons share a new page.
const redirects = new Map([
  ["avg","sum"],
  ["max","min"],
  ["strings","cleanup"],
  ["as-of","intervals"],
  ["totals","min"],
  ["derived","with-basics"],
  ["scalar","sum"],
  ["cohorts","count-join"],
  ["value-functions","first-latest"],
  ["attribution","funnel"],
  ["distributions","min"],
  ["subtotals","groups"],
  ["any-all","exists"],
  ["frequencies","group-max"],
  ["cdc","first-latest"],
  ["deduplication","first-latest"],
  ["scd","full-join"],
  ["change-detection","full-join"],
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
