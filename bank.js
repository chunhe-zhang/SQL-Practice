async function readBank(file) {
  const response = await fetch(new URL(file, import.meta.url));
  if (!response.ok) throw new Error('The exercises could not load. Refresh the page and try again.');
  return response.json();
}

export async function loadBank() {
  const banks = await Promise.all([readBank('./exercises.json'), readBank('./schema-exercises.json?v=2')]);
  return banks.flat();
}

// Only for the Learn directory. Never add these to the Practice or Mock pools.
export function loadDrills() {
  return readBank('./learn-exercises.json?v=1');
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
  return exercise.diagram.relationships.length ? 'diagram' : 'schema';
}

export const formatLabels = {
  diagram: 'ER diagram',
  schema: 'Table schema',
  sample: 'With sample data'
};
