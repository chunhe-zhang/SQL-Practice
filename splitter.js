// Keep the editor and the results inside one workspace. Each site remembers
// its own preferred split, even if a short window temporarily limits it.
const panel = document.querySelector('#exercise .panel');
const editor = panel.querySelector('.editor');
const pane = editor.querySelector('.code-pane');
const divider = panel.querySelector('.split-handle');
const output = panel.querySelector('.output');
const resultsGrip = panel.querySelector('.results-grip');
const maxExtra = 2000;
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
function readExtra(suffix, limit = Infinity) {
  try {
    const saved = Number(localStorage.getItem(preferenceKey() + suffix));
    if (Number.isFinite(saved) && saved > 0 && saved <= limit) return saved;
  } catch {}
  return 0;
}
let extra = readExtra(':results', maxExtra);
let codeExtra = readExtra(':code');
resultsGrip.setAttribute('aria-valuemin', '0');
resultsGrip.setAttribute('aria-valuemax', maxExtra);

let available, low, high, position;
function sizePanel() {
  const extension = extra + codeExtra;
  panel.style.setProperty('--workspace-extension', extension + 'px');
  resultsGrip.setAttribute('aria-valuenow', extra);
  resultsGrip.setAttribute('aria-valuetext', extra + ' extra pixels');
  // Only the original workspace participates in the code/results split.
  // In fullscreen the panel stays fixed and scrolls internally.
  const expanded = panel.classList.contains('expanded');
  available = panel.clientHeight - divider.offsetHeight - resultsGrip.offsetHeight - (expanded ? 0 : extension);
  if (available <= 0) return;
  // Allow the controls to wrap at small widths or larger text sizes.
  const controls = editor.offsetHeight - pane.offsetHeight;
  available = Math.max(available, controls + 216);
  low = controls + 112;
  high = available - 104;
  // Once results reach their minimum, grow the workspace along with the editor.
  position = codeExtra ? high + codeExtra : Math.max(low, Math.min(high, Math.round(available * share)));
  const total = available + codeExtra;
  panel.style.setProperty('--editor-height', position + 'px');
  panel.style.setProperty('--results-height', total - position + extra + 'px');
  divider.setAttribute('aria-valuemin', Math.round(100 * low / total));
  divider.setAttribute('aria-valuemax', '100');
  divider.setAttribute('aria-valuenow', Math.round(100 * position / total));
  divider.setAttribute('aria-valuetext', (position - controls) + ' pixels of code');
}
function moveTo(px) {
  codeExtra = Math.max(0, Math.round(px) - high);
  share = Math.max(low, Math.min(high, px)) / available;
  sizePanel();
}
function save() {
  try {
    localStorage.setItem(preferenceKey(), String(share));
    localStorage.setItem(preferenceKey() + ':code', String(codeExtra));
  } catch {}
}
function reset() {
  codeExtra = 0;
  share = defaultShare();
  sizePanel();
  save();
}
new MutationObserver(() => {
  share = readShare();
  extra = readExtra(':results', maxExtra);
  codeExtra = readExtra(':code');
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
// A pinned panel normally moves up as it grows. Keep the grip under the
// pointer during a drag, then let page scrolling reveal the new space.
let pinnedTop, lastScroll;
function releasePin() {
  pinnedTop = undefined;
  panel.style.removeProperty('--drag-top');
  window.removeEventListener('scroll', scrollPin);
}
function scrollPin() {
  pinnedTop -= Math.max(0, window.scrollY - lastScroll);
  lastScroll = window.scrollY;
  panel.style.setProperty('--drag-top', pinnedTop + 'px');
  if (panel.getBoundingClientRect().top > pinnedTop + 1) releasePin();
}
function resizeUnderPointer(px) {
  const sticky = getComputedStyle(panel).position === 'sticky';
  const top = sticky && panel.getBoundingClientRect().top;
  drag.move(px);
  if (sticky && panel.getBoundingClientRect().top < top - .5) {
    pinnedTop = top;
    lastScroll = window.scrollY;
    panel.style.setProperty('--drag-top', top + 'px');
    window.addEventListener('scroll', scrollPin);
  }
}
function extendResults(px) {
  extra = Math.max(0, Math.min(maxExtra, Math.round(px)));
  sizePanel();
}
function saveExtra() {
  try { localStorage.setItem(preferenceKey() + ':results', String(extra)); } catch {}
}
function resetResults() {
  extendResults(0);
  saveExtra();
}
// Allow a drag to continue past the viewport, even if the grip starts at the bottom.
function followEdge(time) {
  if (!drag?.edge) return;
  if (time < drag.nextStep) {
    drag.frame = requestAnimationFrame(followEdge);
    return;
  }
  // Pace the extension by time so high-refresh screens behave the same way.
  const delta = drag.edge * Math.min(16, 1 + Math.floor((time - drag.nextStep) * .36));
  drag.nextStep += Math.abs(delta) / .36;
  const scroller = panel.classList.contains('expanded') ? panel : window;
  const before = drag.current();
  resizeUnderPointer(before + delta);
  const change = drag.current() - before;
  if (!change) return;
  drag.size += change;
  scroller.scrollBy(0, change);
  drag.frame = requestAnimationFrame(followEdge);
}
function bindGrip(handle, axis, current, move, persist, restore) {
  handle.addEventListener('pointerdown', event => {
    if (event.button !== 0 || drag) return;
    handle.setPointerCapture(event.pointerId);
    drag = {id: event.pointerId, start: event[axis], size: current(), current, move};
    handle.classList.add('dragging');
  });
  handle.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const px = drag.size + event[axis] - drag.start;
    if (axis === 'clientX') return move(px);
    resizeUnderPointer(px);
    const edge = event.clientY >= innerHeight - 12 ? 1 : event.clientY <= 12 ? -1 : 0;
    if (drag.edge !== edge) {
      cancelAnimationFrame(drag.frame);
      drag.edge = edge;
      drag.nextStep = performance.now() + 140;
      if (edge) drag.frame = requestAnimationFrame(followEdge);
    }
  });
  handle.addEventListener('lostpointercapture', event => {
    if (drag?.id !== event.pointerId) return;
    cancelAnimationFrame(drag.frame);
    drag = null;
    handle.classList.remove('dragging');
    persist();
  });
  handle.addEventListener('dblclick', restore);
}
bindGrip(resultsGrip, 'clientY', () => extra, extendResults, saveExtra, resetResults);
resultsGrip.addEventListener('keydown', event => {
  const step = event.shiftKey ? 48 : 16;
  const targets = {ArrowUp: extra - step, ArrowDown: extra + step, Home: 0, End: maxExtra, Enter: 0};
  if (!Object.hasOwn(targets, event.key)) return;
  event.preventDefault();
  extendResults(targets[event.key]);
  saveExtra();
  resultsGrip.scrollIntoView({block: 'nearest'});
});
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
    if (!across) divider.scrollIntoView({block: 'nearest'});
  } else return;
  event.preventDefault();
}
widthHandle.addEventListener('keydown', keyboardResize);
divider.addEventListener('keydown', keyboardResize);
// A second run should always show its status, even after reading a long result.
new MutationObserver(() => { output.scrollTop = 0; })
  .observe(output.querySelector('#status'), {childList: true, characterData: true, subtree: true});
