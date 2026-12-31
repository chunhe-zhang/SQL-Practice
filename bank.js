async function readBank(file) {
  const response = await fetch(new URL(file, import.meta.url));
  if (!response.ok) throw new Error('The exercises could not load. Refresh the page and try again.');
  return response.json();
}

export async function loadBank() {
  const banks = await Promise.all([readBank('./exercises.json?v=2'), readBank('./schema-exercises.json?v=3')]);
  return banks.flat().map(q => easy.has(q.id) ? { ...q, difficulty: 'Easy' }
    : medium.has(q.id) ? { ...q, difficulty: 'Medium' } : q);
}

// Keep legacy IDs stable so old bookmarks, drafts and completed lessons still work.
const easy = new Set([6,7,8,9,10,13,15,17,20,21,22,44,45,47,48,49,66,68,69,70,72,73,74,75,84,99,128,143]);
const medium = new Set([24,25,29,31,32,33,34,36,37,38,39,40,42,54,56,58,59,60,63,71,76,77,79,81,82,83,89,90,92,94,95,98,100,106,107,115,123,124,136,137,138,139,140,141]);

// Practice highlights reusable, multi-step interview patterns. Mock still draws
// from the original difficulty pools, independently of this display label.
const important = new Set([
  33, 34, 38, 42, 150, 175, // grouped ranking, pairs and comparisons
  54, 60, 63, 107, 155, 162, 163, // streaks, time windows and thresholds
  115, 123, 124, 156, 177, // reconciliation, deduplication and as-of joins
  138, 151, 152, 153, 161, // missing activity, cohorts and funnels
  178, 179, 180, 181, 184, 185, // ties, audits, retention, sessions, fanout and ordered steps
  187, 188, 189, 190 // counterparties, losing runs, merged intervals and peak exposure
]);

export function practiceLabel(exercise) {
  return important.has(exercise.id) ? 'Important' : exercise.difficulty;
}

export function loadInterviews() {
  return readBank('./interview-exercises.json?v=3');
}

// Keep older links, drafts and in-progress rounds accessible. Exclude
// specialist tasks and redundant variants from Practice and new rounds.
const archived = new Set([21, 56, 82, 95, 106, 128, 169, 172, 7, 32, 98, 100, 157, 173]);

export function isArchived(id) {
  return archived.has(id);
}

export async function practiceBank(topics) {
  const [legacy, interviews] = await Promise.all([loadBank(), loadInterviews()]);
  // Only intentionally mapped interview questions can enter Practice and new mocks.
  const pool = new Set(topics.flatMap(t => t.practice));
  const drills = new Set(topics.flatMap(t => t.learn));
  return [...legacy, ...interviews].filter(q => q.difficulty && pool.has(q.id) && !drills.has(q.id) && !isArchived(q.id));
}

// Only for the Learn directory. Never add these to the Practice or Mock pools.
export function loadDrills() {
  return readBank('./learn-exercises.json?v=10');
}

export function exerciseUrl(id, params = {}) {
  return './exercise.html?' + new URLSearchParams({ id, ...params });
}

export function loadMock() {
  try {
    const round = JSON.parse(sessionStorage.getItem('sql-practice:mock'));
    return Array.isArray(round?.ids) && round.ids.length === 3 ? round : null;
  } catch {
    return null;
  }
}

export function exerciseFormat(exercise) {
  if (!exercise.diagram) return 'sample';
  return 'diagram';
}

export const formatLabels = {
  diagram: 'ER diagram',
  sample: 'With sample data'
};
