// Keep the editor and the results inside one workspace. Each site remembers
// its own preferred split, even if a short window temporarily limits it.
const panel = document.querySelector('#exercise .panel');
const editor = panel.querySelector('.editor');
const pane = editor.querySelector('.code-pane');
const divider = panel.querySelector('.split-handle');
const output = panel.querySelector('.output');
const prefix = document.documentElement.dataset.site + '-practice:editor-share';
function preferenceKey() {
  return panel.classList.contains('expanded') ? prefix + ':expanded' : prefix;
}
function defaultShare() {
  return panel.classList.contains('expanded') ? 0.75 : 0.65;
}
function readShare() {
  try {
    const stored = Number(localStorage.getItem(preferenceKey()));
    if (stored > 0 && stored < 1) return stored;
  } catch {}
  return defaultShare();
}
let share = readShare();

let available, low, high, position;
function sizePanel() {
  available = panel.clientHeight - divider.offsetHeight;
  if (available <= 0) return;
  // Allow the controls to wrap at small widths or larger text sizes.
  const controls = editor.offsetHeight - pane.offsetHeight;
  available = Math.max(available, controls + 216);
  low = controls + 112;
  high = available - 104;
  position = Math.max(low, Math.min(high, Math.round(available * share)));
  panel.style.setProperty('--editor-height', position + 'px');
  divider.setAttribute('aria-valuemin', Math.round(100 * low / available));
  divider.setAttribute('aria-valuemax', Math.round(100 * high / available));
  divider.setAttribute('aria-valuenow', Math.round(100 * position / available));
}
function moveTo(px) {
  share = Math.max(low, Math.min(high, px)) / available;
  sizePanel();
}
function save() {
  try { localStorage.setItem(preferenceKey(), String(share)); } catch {}
}
function reset() {
  share = defaultShare();
  sizePanel();
  save();
}
new MutationObserver(() => {
  share = readShare();
  sizePanel();
}).observe(panel, {attributes: true, attributeFilter: ['class']});
const observer = new ResizeObserver(sizePanel);
observer.observe(panel);
for (const el of editor.children) if (el !== pane) observer.observe(el);
let drag;
divider.addEventListener('pointerdown', event => {
  if (event.button !== 0 || drag) return;
  divider.setPointerCapture(event.pointerId);
  drag = {id: event.pointerId, start: event.clientY, height: position};
  divider.classList.add('dragging');
});
divider.addEventListener('pointermove', event => {
  if (drag?.id === event.pointerId) moveTo(drag.height + event.clientY - drag.start);
});
divider.addEventListener('lostpointercapture', event => {
  if (drag?.id !== event.pointerId) return;
  drag = null;
  divider.classList.remove('dragging');
  save();
});
divider.addEventListener('dblclick', reset);
divider.addEventListener('keydown', event => {
  const step = event.shiftKey ? 48 : 16;
  const targets = {ArrowUp: position - step, ArrowDown: position + step, Home: low, End: high};
  if (event.key === 'Enter') reset();
  else if (Object.hasOwn(targets, event.key)) {
    moveTo(targets[event.key]);
    save();
  } else return;
  event.preventDefault();
});
// A second run should always show its status, even after reading a long result.
new MutationObserver(() => { output.scrollTop = 0; })
  .observe(output.querySelector('#status'), {childList: true, characterData: true, subtree: true});
