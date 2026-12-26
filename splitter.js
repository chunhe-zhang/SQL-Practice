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
const workspace = panel.closest('#exercise');
const widthHandle = workspace.querySelector('.width-handle');
const prompt = workspace.querySelector('.prompt');
const widthKey = prefix + ':question';
let widthShare;
try {
  const stored = Number(localStorage.getItem(widthKey));
  if (stored > 0 && stored < 1) widthShare = stored;
} catch {}

// Keep each side usable when returning from a wider screen.
let span, minWidth, maxWidth;
function sizeColumns() {
  if (!widthHandle.offsetWidth) return;
  span = workspace.clientWidth - widthHandle.offsetWidth;
  minWidth = Math.min(Math.floor(span / 2), Math.max(320, Math.round(span * .28)));
  maxWidth = span - minWidth;
  if (widthShare == null) workspace.style.removeProperty('--prompt-width');
  else {
    const width = Math.max(minWidth, Math.min(maxWidth, Math.round(span * widthShare)));
    workspace.style.setProperty('--prompt-width', width + 'px');
  }
  widthHandle.setAttribute('aria-valuemin', Math.round(100 * minWidth / span));
  widthHandle.setAttribute('aria-valuemax', Math.round(100 * maxWidth / span));
  widthHandle.setAttribute('aria-valuenow', Math.round(100 * prompt.offsetWidth / span));
}
const columns = new ResizeObserver(sizeColumns);
columns.observe(workspace);
columns.observe(widthHandle);
function saveWidth() {
  try {
    if (widthShare == null) localStorage.removeItem(widthKey);
    else localStorage.setItem(widthKey, String(widthShare));
  } catch {}
}
function moveWidth(px) {
  widthShare = Math.max(minWidth, Math.min(maxWidth, px)) / span;
  sizeColumns();
}
function resetWidth() {
  widthShare = undefined;
  sizeColumns();
  saveWidth();
}

let drag;
function bindGrip(handle, axis, current, move, persist, restore) {
  handle.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    handle.setPointerCapture(event.pointerId);
    drag = {id: event.pointerId, start: event[axis], size: current()};
    handle.classList.add('dragging');
  });
  handle.addEventListener('pointermove', event => {
    if (drag?.id === event.pointerId) move(drag.size + event[axis] - drag.start);
  });
  handle.addEventListener('lostpointercapture', event => {
    if (drag?.id !== event.pointerId) return;
    drag = null;
    handle.classList.remove('dragging');
    persist();
  });
  handle.addEventListener('dblclick', restore);
}
bindGrip(widthHandle, 'clientX', () => prompt.offsetWidth, moveWidth, saveWidth, resetWidth);
for (const handle of [divider, pane.querySelector('.code-grip')]) {
  bindGrip(handle, 'clientY', () => position, moveTo, save, reset);
}

function keyboardResize(event) {
  const across = event.currentTarget === widthHandle;
  const step = event.shiftKey ? 48 : 16;
  const targets = across
    ? {ArrowLeft: prompt.offsetWidth - step, ArrowRight: prompt.offsetWidth + step, Home: minWidth, End: maxWidth}
    : {ArrowUp: position - step, ArrowDown: position + step, Home: low, End: high};
  if (event.key === 'Enter') (across ? resetWidth : reset)();
  else if (Object.hasOwn(targets, event.key)) {
    (across ? moveWidth : moveTo)(targets[event.key]);
    (across ? saveWidth : save)();
  } else return;
  event.preventDefault();
}
widthHandle.addEventListener('keydown', keyboardResize);
divider.addEventListener('keydown', keyboardResize);
// A second run should always show its status, even after reading a long result.
new MutationObserver(() => { output.scrollTop = 0; })
  .observe(output.querySelector('#status'), {childList: true, characterData: true, subtree: true});
