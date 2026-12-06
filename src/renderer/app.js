/* Sticky Sketch Book — renderer: draws the notebook and handles everything on the page. */
'use strict';

// ---------------------------------------------------------------- tiny helpers
const $ = (s, r = document) => r.querySelector(s);
function h(tag, attrs = {}, ...kids) {
  const el = tag === 'svg' || tag === 'path' ? document.createElementNS('http://www.w3.org/2000/svg', tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.setAttribute('class', v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = !!v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}
// replaceChildren, but skipping empty values and flattening arrays
const fill = (el, ...kids) => el.replaceChildren(...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// seeded randomness so each task's pencil line / tilt is always the same
function hash(str) { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
function rng(seed) { let a = hash(String(seed)); return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- dates
const pad2 = (n) => String(n).padStart(2, '0');
const dkey = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dkey(d); };
const daysBetween = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 86400000);
const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const fmtShort = (k) => { const d = parseKey(k); return `${DOW[d.getDay()].slice(0, 3)} ${d.getDate()} ${MON[d.getMonth()].slice(0, 3)}`; };
const fmtMargin = (k) => { const d = parseKey(k); return `${d.getDate()} ${MON[d.getMonth()].slice(0, 3)}`; };
const fmtTime = (iso) => { const d = new Date(iso); let hh = d.getHours(); const ap = hh >= 12 ? 'pm' : 'am'; hh = hh % 12 || 12; return d.getMinutes() ? `${hh}:${pad2(d.getMinutes())}${ap}` : `${hh}${ap}`; };
const today = () => dkey();

// ---------------------------------------------------------------- themes
const PAPERS = {
  cream:    { paper: '#fdf8e7', rule: '#b9cbe6', marginc: '#e6a0a0', hover: 'rgba(0,0,0,.06)', field: '#fffdf3', sticky: '#ffe97a', label: 'Cream' },
  white:    { paper: '#fdfdfb', rule: '#c6d4ea', marginc: '#f0a2a2', hover: 'rgba(0,0,0,.05)', field: '#ffffff', sticky: '#ffe97a', label: 'White' },
  yellow:   { paper: '#fff4a8', rule: '#9fb6d6', marginc: '#de6464', hover: 'rgba(0,0,0,.06)', field: '#fffad0', sticky: '#ffc9d6', label: 'Legal yellow' },
  blue:     { paper: '#eef4fb', rule: '#bccfe9', marginc: '#e7a0a0', hover: 'rgba(0,0,0,.05)', field: '#f8fbff', sticky: '#ffe97a', label: 'Blue tint' },
  pink:     { paper: '#fdebee', rule: '#e2b6c0', marginc: '#d98080', hover: 'rgba(0,0,0,.05)', field: '#fff5f7', sticky: '#fff0a0', label: 'Pink' },
  kraft:    { paper: '#d8bd8e', rule: '#b4955f', marginc: '#9c4f36', hover: 'rgba(0,0,0,.07)', field: '#e6d2ae', sticky: '#ffe97a', label: 'Kraft', grain: .35 },
  chalk:    { paper: '#26382d', rule: 'rgba(255,255,255,.13)', marginc: 'rgba(255,170,170,.35)', hover: 'rgba(255,255,255,.08)', field: '#30463a', sticky: '#ffe97a', label: 'Chalkboard', dark: true },
  midnight: { paper: '#1f2535', rule: '#343f5a', marginc: '#6e3b4c', hover: 'rgba(255,255,255,.07)', field: '#283049', sticky: '#ffe97a', label: 'Midnight', dark: true },
};
const STYLES = { ruled: 'Ruled lines', legal: 'Legal pad (double margin)', grid: 'Grid', dotted: 'Dotted', blank: 'Blank' };
const FONTS = { 'Caveat': 25, 'Patrick Hand': 21, 'Kalam': 19, 'Indie Flower': 20, 'Shadows Into Light': 21 };
const INKS = ['#1d3a8a', '#222222', '#b3261e', '#1e6b3a', '#5b2c83', '#6b4423', '#f2f2f2', '#cfe0ff'];
const PENCILS = ['#4a4a4a', '#222222', '#c0392b', '#2a5bb8', '#2f7d4a', '#f5f5f5', '#ff8a8a'];
const PRESETS = {
  Classic:    { paper: 'cream', style: 'ruled', font: 'Caveat', ink: '#1d3a8a', pencil: '#4a4a4a' },
  'Legal pad':{ paper: 'yellow', style: 'legal', font: 'Patrick Hand', ink: '#222222', pencil: '#c0392b' },
  Kraft:      { paper: 'kraft', style: 'ruled', font: 'Kalam', ink: '#3b2a1a', pencil: '#222222' },
  Graph:      { paper: 'white', style: 'grid', font: 'Kalam', ink: '#222222', pencil: '#2a5bb8' },
  Chalkboard: { paper: 'chalk', style: 'blank', font: 'Shadows Into Light', ink: '#f2f2f2', pencil: '#f5f5f5' },
  Midnight:   { paper: 'midnight', style: 'dotted', font: 'Caveat', ink: '#cfe0ff', pencil: '#ff8a8a' },
};
const SHAPES = { spiral: 'Spiral pad', torn: 'Torn sheet', perforated: 'Perforated', taped: 'Taped note' };
const SIZES = { Small: { width: 280, height: 440 }, Medium: { width: 400, height: 640 }, Large: { width: 520, height: 860 } };
const TAB_COLORS = ['#f6d76b', '#9fd3a8', '#9cc3f0', '#f4a6a6', '#c9b2ec', '#f7c08a'];

// ---------------------------------------------------------------- state
let data = null;
const view = { follow: true, date: today(), page: 1 };
let undoStack = [];
let saveTimer = null;
let pendingOpen = false;
let justStruck = null;
let flashId = null;
let pinned = false;
let overlayKind = null;
let currentDay = today();

const nb = () => data.notebooks.find((n) => n.id === data.activeNotebookId) || data.notebooks[0];

// ---------------------------------------------------------------- persistence & undo
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => window.pad.save(data), 200);
}
function mutate(fn, { undo = true } = {}) {
  const n = nb();
  if (undo) {
    undoStack.push({ id: n.id, tasks: JSON.stringify(n.tasks) });
    if (undoStack.length > 50) undoStack.shift();
  }
  fn(n);
  save();
  render();
}
function undo() {
  const last = undoStack.pop();
  if (!last) return toast('Nothing to undo');
  const n = data.notebooks.find((x) => x.id === last.id);
  if (!n) return;
  n.tasks = JSON.parse(last.tasks);
  data.activeNotebookId = n.id;
  save();
  render();
  toast('Undone');
}
async function applySettings() {
  clearTimeout(saveTimer);
  const res = await window.pad.applySettings(data);
  return res;
}

// ---------------------------------------------------------------- notebook model
// Running mode: which page new tasks go onto (a full page moves you to the next one).
function lastPage(n = nb()) { return n.tasks.reduce((m, t) => Math.max(m, t.page || 1), 1); }
function writePage(n = nb()) {
  const lp = lastPage(n);
  const used = n.tasks.filter((t) => (t.page || 1) === lp).length;
  return Math.max(used >= n.linesPerPage ? lp + 1 : lp, n.minPage || 1);
}
function currentLoc(n = nb()) { return n.mode === 'daily' ? today() : writePage(n); }
function tasksOn(n, loc) { return n.tasks.filter((t) => (n.mode === 'daily' ? t.date === loc : (t.page || 1) === loc)); }
function locOf(n, t) { return n.mode === 'daily' ? t.date : t.page || 1; }
function isEarlier(n, t) { return n.mode === 'daily' ? t.date < today() : (t.page || 1) < writePage(n); }
function pendingTasks(n = nb()) { return n.tasks.filter((t) => t.status === 'open' && isEarlier(n, t)); }

function makeTask(n, text, loc) {
  const t = { id: uid(), text, desc: '', status: 'open', star: false, createdAt: new Date().toISOString() };
  if (n.mode === 'daily') t.date = loc || today();
  else t.page = loc || writePage(n);
  return t;
}
function addTask(n, text, loc) {
  if (n.mode === 'running') loc = writePage(n); // running notepads always write on the next free line
  const t = makeTask(n, text, loc);
  n.tasks.push(t);
  return t;
}
// Move an unfinished task forward. The old line keeps an arrow, like a bullet journal.
function migrate(n, t, target) {
  if (n.mode === 'running') target = writePage(n);
  const copy = makeTask(n, t.text, target);
  Object.assign(copy, { desc: t.desc, star: t.star, remindAt: t.remindAt, reminded: t.reminded, createdAt: t.createdAt, from: t.from || locOf(n, t) });
  t.status = 'migrated';
  t.migratedTo = locOf(n, copy);
  t.migratedId = copy.id;
  n.tasks.push(copy);
  return copy;
}
function setStatus(t, status) {
  t.status = status;
  if (status === 'done') t.doneAt = new Date().toISOString();
  else delete t.doneAt;
}

function convertMode(n, mode) {
  if (n.mode === mode) return;
  if (mode === 'running') {
    const sorted = [...n.tasks].sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.createdAt.localeCompare(b.createdAt));
    sorted.forEach((t, i) => {
      t.page = Math.floor(i / n.linesPerPage) + 1;
      if (t.status === 'migrated') t.migratedTo = undefined;
      if (t.from) t.from = undefined;
    });
    n.tasks = sorted;
  } else {
    n.tasks.forEach((t) => { t.date = t.date || dkey(new Date(t.createdAt)); if (t.from) t.from = undefined; if (t.migratedTo) t.migratedTo = undefined; });
  }
  n.mode = mode;
}

// ---------------------------------------------------------------- hand-drawn shapes
function strikePaths(seed) {
  const mk = (s, wobble) => {
    const r = rng(s);
    const slope = (r() - 0.5) * 2.4;
    let y = 5.2 + slope * -0.5 + (r() - 0.5) * 1.2;
    let d = `M -1 ${y.toFixed(2)}`;
    const n = 7;
    for (let i = 1; i <= n; i++) {
      const x = -1 + (i * 102) / n;
      const yy = 5.2 + slope * (i / n - 0.5) + (r() - 0.5) * wobble;
      const cx = x - 102 / n / 2;
      const cy = (y + yy) / 2 + (r() - 0.5) * wobble;
      d += ` Q ${cx.toFixed(1)} ${cy.toFixed(2)} ${x.toFixed(1)} ${yy.toFixed(2)}`;
      y = yy;
    }
    return d;
  };
  return [mk(seed, 1.6), mk(seed + 'b', 2.2)];
}
function scribblePath(seed) {
  const r = rng(seed);
  let d = 'M -1 5';
  let up = true;
  for (let x = 3; x <= 101; x += 5.5) { d += ` L ${x.toFixed(1)} ${(up ? 3.2 + r() * 0.8 : 6.8 - r() * 0.8).toFixed(2)}`; up = !up; }
  return d;
}
function strikeSvg(t, animate) {
  const svg = h('svg', { class: 'strike' + (animate ? ' draw' : ''), viewBox: '0 0 100 10', preserveAspectRatio: 'none' });
  if (t.status === 'dropped') svg.append(h('path', { class: 'p1', d: scribblePath(t.id) }));
  else {
    const [a, b] = strikePaths(t.id);
    svg.append(h('path', { class: 'p1', d: a }), h('path', { class: 'p2', d: b }));
  }
  return svg;
}
function circleSvg(seed, kind = 'open') {
  const svg = h('svg', { viewBox: '0 0 20 20' });
  const st = { fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round' };
  if (kind === 'migrated') {
    svg.append(h('path', { ...st, d: 'M 4 10 Q 10 9.4 15 10 M 11 6 Q 13.5 8 15.5 10 Q 13.5 12 11 14' }));
    return svg;
  }
  if (kind === 'add') {
    svg.append(h('path', { ...st, d: 'M 10 4.5 L 10 15.5 M 4.5 10 L 15.5 10' }));
    return svg;
  }
  const r = rng(seed);
  const start = r() * Math.PI * 2;
  let d = '';
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const a = start + (i / steps) * (Math.PI * 2 + 0.55);
    const rad = 6.3 + (r() - 0.5) * 1.1 + (i / steps) * 0.6;
    const x = 10 + Math.cos(a) * rad;
    const y = 10.5 + Math.sin(a) * rad * 0.92;
    d += (i ? ' L ' : 'M ') + x.toFixed(2) + ' ' + y.toFixed(2);
  }
  svg.append(h('path', { ...st, d }));
  if (kind === 'done') svg.append(h('path', { ...st, d: 'M 6.5 10.5 L 9.2 13.2 L 14.5 6.2', 'stroke-width': 1.8 }));
  return svg;
}

// ---------------------------------------------------------------- sound
let audioCtx = null;
function scratchSound() {
  if (!data.settings.sounds) return;
  try {
    audioCtx = audioCtx || new AudioContext();
    const ctx = audioCtx;
    const dur = 0.38;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.sin(i / 90));
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = 0.9;
    const g = ctx.createGain();
    const now = ctx.currentTime;
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.03);
    g.gain.linearRampToValueAtTime(0.11, now + dur * 0.7);
    g.gain.linearRampToValueAtTime(0, now + dur);
    src.connect(bp).connect(g).connect(ctx.destination);
    src.start();
  } catch { /* sound is optional */ }
}

// ---------------------------------------------------------------- toast
let toastTimer;
function toast(msg, action) {
  const el = $('#toast');
  el.replaceChildren(msg);
  if (action) el.append(h('button', { onclick: () => { action.fn(); el.classList.remove('show'); } }, action.label));
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), action ? 4000 : 1800);
}

// ---------------------------------------------------------------- theme
function applyTheme() {
  const n = nb();
  const th = n.theme;
  const p = PAPERS[th.paper] || PAPERS.cream;
  const pad = $('#pad');
  const fs = FONTS[th.font] || 22;
  const vars = {
    '--paper': p.paper, '--rule': p.rule, '--marginc': p.marginc, '--hover': p.hover, '--field': p.field,
    '--sticky': p.sticky, '--ink': th.ink, '--pencil': th.pencil, '--font': `'${th.font}'`, '--fs': fs + 'px',
    '--accent': p.dark ? '#ffb86b' : '#c0392b', '--drop': p.dark ? '#ff9a9a' : '#b3261e',
    '--hl': p.dark ? 'rgba(255,230,120,.18)' : 'rgba(255,220,80,.45)',
    '--marginc-text': p.dark ? 'rgba(255,200,200,.7)' : p.marginc,
    '--grain': p.grain || 0.22,
  };
  // smaller pads get slightly smaller writing and lines so they still hold a useful list
  const w = data.settings.width;
  const scale = w < 290 ? 0.82 : w < 340 ? 0.9 : 1;
  vars['--fs'] = Math.round(fs * scale) + 'px';
  vars['--lh'] = Math.round(34 * scale) + 'px';
  vars['--margin'] = Math.round(64 * scale) + 'px';
  vars['--fringe'] = p.dark ? 'rgba(255,255,255,.10)' : 'rgba(255,255,255,.75)';
  for (const [k, v] of Object.entries(vars)) pad.style.setProperty(k, v);
  pad.dataset.style = th.style;
  pad.classList.toggle('dark', !!p.dark);
  applyShape(n);
  placeGrip();
}

// ---------------------------------------------------------------- page shapes
// A torn or perforated top edge is a clip-path polygon. It is seeded by the notebook id,
// so each notebook keeps the same tear every time it opens.
function edgePoints(seed, shape) {
  const r = rng(seed + shape);
  const pts = [];
  if (shape === 'perforated') {
    for (let x = 0; x <= 100; x += 0.8) pts.push([x, (Math.round(x / 0.8) % 2 ? 3.2 : 1.2) + r() * 0.6]);
  } else {
    let y = 4;
    let x = 0;
    while (x < 100) {
      pts.push([x, y]);
      x += 0.7 + r() * 1.6;
      y = Math.max(0.5, Math.min(9, y + (r() - 0.5) * 4.2));
    }
    pts.push([100, y]);
  }
  return pts;
}
const shapeCache = {};
function applyShape(n) {
  const shape = n.theme.shape || 'spiral';
  const pad = $('#pad');
  pad.dataset.shape = shape;
  $('#wrap').classList.toggle('cut', shape === 'torn' || shape === 'perforated');
  if (shape !== 'torn' && shape !== 'perforated') {
    pad.style.clipPath = '';
    return;
  }
  const key = n.id + shape;
  if (!shapeCache[key]) {
    const pts = edgePoints(n.id, shape);
    const top = pts.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(1)}px`);
    const r = rng(n.id + 'fringe');
    // the fringe is the rough white fibre strip just under the tear
    const under = [...pts].reverse().map(([x, y]) => `${x.toFixed(2)}% ${(y + (shape === 'torn' ? 1.8 + r() * 2.6 : 1)).toFixed(1)}px`);
    shapeCache[key] = {
      pad: `polygon(${top.join(',')}, 100% 100%, 0% 100%)`,
      fringe: `polygon(${top.join(',')}, ${under.join(',')})`,
    };
  }
  pad.style.clipPath = shapeCache[key].pad;
  $('#fringe').style.clipPath = shapeCache[key].fringe;
}

// ---------------------------------------------------------------- resize grip
// The grip sits on the corner that can grow: docked on the right → left edge, docked bottom → top edge.
function gripCorner() {
  const s = data.settings;
  if (s.position === 'free') return 'br';
  const h = s.side === 'left' ? 'r' : 'l';
  const v = s.vertical === 'bottom' ? 't' : 'b';
  return v + h;
}
function placeGrip() {
  const g = $('#grip');
  if (!g.classList.contains('active')) g.className = 'grip ' + gripCorner();
}
(function setupGrip() {
  const g = $('#grip');
  let start = null;
  let frame = 0;
  g.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    g.setPointerCapture(e.pointerId);
    const s = data.settings;
    start = { x: e.screenX, y: e.screenY, w: s.width, h: s.height, corner: gripCorner(), center: s.position !== 'free' && s.vertical === 'center' };
    g.classList.add('active');
    window.pad.pin(true); // don't hide while resizing
  });
  g.addEventListener('pointermove', (e) => {
    if (!start) return;
    const s = data.settings;
    const dx = e.screenX - start.x;
    const dy = (e.screenY - start.y) * (start.center ? 2 : 1);
    s.width = Math.max(240, Math.min(900, Math.round(start.corner.includes('l') ? start.w - dx : start.w + dx)));
    s.height = Math.max(300, Math.min(1400, Math.round(start.corner.includes('t') ? start.h - dy : start.h + dy)));
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => window.pad.resizeLive(s.width, s.height));
  });
  const end = async () => {
    if (!start) return;
    start = null;
    g.classList.remove('active');
    await window.pad.pin(pinned);
    await applySettings();
    applyTheme();
    if (overlayKind === 'settings') openSettingsKeepScroll();
  };
  g.addEventListener('pointerup', end);
  g.addEventListener('pointercancel', end);
})();

// ---------------------------------------------------------------- render
function render() {
  if (!data) return;
  const n = nb();
  const cur = currentLoc(n);
  if (view.follow) {
    if (n.mode === 'daily') view.date = cur; else view.page = cur;
  }
  if (n.mode === 'daily' && n.carryOver === 'auto' && view.date === today()) {
    const pend = pendingTasks(n);
    if (pend.length) { pend.forEach((t) => migrate(n, t, today())); save(); }
  }
  applyTheme();
  renderTabs();
  renderSpiral();
  renderHeader();
  renderLines();
  renderPending();
  renderFooter();
}

function renderTabs() {
  const tabs = $('#tabs');
  tabs.replaceChildren(
    ...data.notebooks.map((x, i) =>
      h('button', {
        class: 'nbtab' + (x.id === data.activeNotebookId ? ' active' : ''),
        style: { '--tabc': TAB_COLORS[i % TAB_COLORS.length] },
        title: `${x.name} (${x.mode === 'daily' ? 'day-wise pages' : 'running notepad'}) · Ctrl+${i + 1}`,
        onclick: () => switchNotebook(x.id),
      }, x.name)),
    h('button', { class: 'nbtab add', title: 'Add a notebook', onclick: () => openNewNotebook() }, '+'),
  );
}
function switchNotebook(id) {
  if (data.activeNotebookId === id) return;
  data.activeNotebookId = id;
  view.follow = true;
  pendingOpen = false;
  closeOverlay();
  save();
  render();
  flip('next');
}

function renderSpiral() {
  const sp = $('#spiral');
  const want = Math.max(6, Math.floor(sp.clientWidth / 26));
  if (sp.children.length !== want) sp.replaceChildren(...Array.from({ length: want }, () => h('div', { class: 'ring' })));
}

function renderHeader() {
  const n = nb();
  const t1 = $('#pageTitle'), t2 = $('#pageSub'), stamp = $('#stamp');
  stamp.className = 'stamp';
  if (n.mode === 'daily') {
    const d = parseKey(view.date);
    t1.textContent = DOW[d.getDay()];
    t2.textContent = `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`;
    const diff = daysBetween(today(), view.date);
    if (diff === 0) stamp.textContent = 'TODAY';
    else if (diff === 1) { stamp.textContent = 'TOMORROW'; stamp.classList.add('blue'); }
    else if (diff > 1) { stamp.textContent = 'PLANNED'; stamp.classList.add('blue'); }
    else { stamp.textContent = diff === -1 ? 'YESTERDAY' : `${-diff} DAYS AGO`; stamp.classList.add('grey'); }
    $('#prev').disabled = false;
    $('#next').disabled = false;
  } else {
    const wp = writePage(n);
    t1.textContent = `Page ${view.page}`;
    t2.textContent = `${n.name} · ${wp} page${wp > 1 ? 's' : ''}`;
    stamp.textContent = view.page === wp ? 'CURRENT' : '';
    $('#prev').disabled = view.page <= 1;
    $('#next').disabled = view.page >= wp;
  }
}

function renderLines() {
  const n = nb();
  const lines = $('#lines');
  const loc = n.mode === 'daily' ? view.date : view.page;
  const list = tasksOn(n, loc);
  const rows = [];
  let prevDay = null;
  list.forEach((t) => {
    rows.push(taskRow(n, t, prevDay));
    prevDay = dkey(new Date(t.createdAt));
  });

  const canWrite = n.mode === 'daily' ? view.date >= today() : view.page === writePage(n);
  if (canWrite) rows.push(inputRow(n, prevDay));
  else if (n.mode === 'daily' && list.length === 0) rows.push(h('div', { class: 'pagenote' }, 'nothing was written on this page'));
  else if (n.mode === 'daily') rows.push(h('div', { class: 'pagenote' }, 'past page · you can still scratch out or move tasks'));
  else if (n.mode === 'running' && view.page < writePage(n)) rows.push(h('div', { class: 'pagenote' }, list.length >= n.linesPerPage ? 'page full · turn over ›' : 'continued on a fresh page ›'));

  lines.replaceChildren(...rows);
  lines.classList.toggle('fixed', n.mode === 'running');
  lines.style.setProperty('--rows', n.mode === 'running' ? n.linesPerPage + 1 : 0);
  justStruck = null;
  if (flashId) {
    const el = lines.querySelector(`[data-id="${flashId}"]`);
    if (el) { el.classList.add('flash'); el.scrollIntoView({ block: 'nearest' }); }
    flashId = null;
  }
}

function taskRow(n, t, prevDay) {
  const r = rng(t.id);
  const day = dkey(new Date(t.createdAt));
  const showDate = n.mode === 'running' && n.marginDates && day !== prevDay;
  const kind = t.status === 'migrated' ? 'migrated' : t.status === 'done' ? 'done' : 'open';
  const txt = h('span', {
    class: 'txt' + (t.star ? ' star' : ''),
    style: { transform: `rotate(${((r() - 0.5) * 0.9).toFixed(2)}deg) translateX(${((r() - 0.5) * 3).toFixed(1)}px)` },
    title: t.desc ? `${t.text}\n\n${t.desc}` : t.text,
  }, t.star ? '★ ' : '', t.text);
  if (t.status === 'done' || t.status === 'dropped') txt.append(strikeSvg(t, justStruck === t.id));

  // click = open details, drag left→right across the words = scratch it out (like a pencil)
  let downX = null;
  txt.addEventListener('pointerdown', (e) => { downX = e.clientX; txt.setPointerCapture(e.pointerId); });
  txt.addEventListener('pointerup', (e) => {
    if (downX === null) return;
    const dx = e.clientX - downX;
    downX = null;
    if (dx > 35 && t.status !== 'migrated') toggleDone(t, 'done');
    else if (dx < -35 && t.status === 'done') toggleDone(t, 'open');
    else if (Math.abs(dx) < 6) openDetail(t);
  });

  const meta = h('span', { class: 'meta' });
  if (t.desc) meta.append('✎ ');
  if (t.remindAt && t.status === 'open') meta.append(`⏰${fmtTime(t.remindAt)} `);
  if (t.from && t.status !== 'migrated') {
    const age = n.mode === 'daily' ? daysBetween(t.from, today()) : 0;
    meta.append(h('span', { class: 'go ' + (age >= 4 ? 'age2' : age >= 2 ? 'age1' : ''), title: 'Go to where it was first written', onclick: () => goTo(n, t.from) },
      n.mode === 'daily' ? `from ${fmtShort(t.from)}` : `from pg ${t.from}`));
  }
  if (t.status === 'migrated' && t.migratedTo) {
    meta.append(h('span', { class: 'go', title: 'Go to where it was moved', onclick: () => goTo(n, t.migratedTo, t.migratedId) },
      n.mode === 'daily' ? `→ ${t.migratedTo === today() ? 'today' : fmtShort(t.migratedTo)}` : `→ pg ${t.migratedTo}`));
  }

  const bullet = h('button', {
    class: 'bullet',
    title: t.status === 'migrated' ? 'Moved forward' : t.status === 'open' ? 'Scratch out (done)' : 'Bring back (not done)',
    onclick: () => { if (t.status !== 'migrated') toggleDone(t); },
  }, circleSvg(t.id, kind));

  const acts = h('div', { class: 'acts' },
    t.status === 'open' ? h('button', { class: 'act' + (t.star ? ' on' : ''), title: 'Important', onclick: () => mutate(() => { t.star = !t.star; }) }, '★') : null,
    t.status === 'open' && isEarlier(n, t) ? h('button', { class: 'act', title: n.mode === 'daily' ? 'Move to today' : 'Move to current page', onclick: () => mutate((x) => { const c = migrate(x, t, today()); flashId = c.id; view.follow = true; }) }, '→') : null,
    t.status === 'open' ? h('button', { class: 'act', title: 'Drop it (not doing this)', onclick: () => mutate(() => setStatus(t, 'dropped')) }, '⊘') : null,
    h('button', { class: 'act', title: 'Erase from the page', onclick: () => eraseTask(t) }, '✕'),
  );

  return h('div', { class: `row ${t.status}`, 'data-id': t.id },
    h('div', { class: 'margin' }, showDate ? h('span', { class: 'mdate' }, fmtMargin(day)) : null, bullet),
    h('div', { class: 'body' }, txt, meta),
    acts,
  );
}

// Text typed on the "new task" line but not added yet. It survives re-draws and the pad being hidden.
let draft = '';
let pointerIsDown = false;
window.addEventListener('pointerdown', () => { pointerIsDown = true; }, true);
window.addEventListener('pointerup', () => { pointerIsDown = false; });
window.addEventListener('blur', () => { pointerIsDown = false; });

// Adds the typed task to the notebook/page it was typed on.
function commitTask(nbId, loc, text) {
  const n = data.notebooks.find((x) => x.id === nbId);
  if (!n || !text) return;
  const before = n.mode === 'running' ? writePage(n) : null;
  undoStack.push({ id: n.id, tasks: JSON.stringify(n.tasks) });
  const t = addTask(n, text, n.mode === 'daily' && loc < today() ? today() : loc);
  draft = '';
  save();
  if (n.id === data.activeNotebookId && n.mode === 'running' && writePage(n) !== before) {
    view.follow = true; render(); flip('next');
  } else {
    flashId = t.id;
    render();
  }
}

function inputRow(n, prevDay) {
  const input = h('input', {
    class: 'newtask', id: 'newtask', type: 'text', maxlength: 300, spellcheck: 'true', value: draft,
    placeholder: n.mode === 'daily' && view.date > today() ? 'plan a task for this day…' : 'write a new task…',
  });
  input.addEventListener('input', () => { draft = input.value; });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && input.value.trim()) {
      const text = input.value.trim();
      input.value = '';
      commitTask(n.id, view.date, text);
      focusInput();
    }
    if (e.key === 'Escape' && input.value) { input.value = ''; draft = ''; e.stopPropagation(); }
  });
  // Clicking anywhere else on the page adds the task (if that setting is on).
  // Switching to another app keeps the text as a draft instead.
  input.addEventListener('blur', () => {
    const text = input.value.trim();
    // only a mouse click inside the pad counts (not switching apps, not the page re-drawing)
    if (!text || !data.settings.addOnClickAway || !pointerIsDown) return;
    const nbId = n.id;
    const loc = n.mode === 'daily' ? view.date : view.page;
    // let the click finish first, so buttons and tabs still work, then add the task
    window.addEventListener('pointerup', () => setTimeout(() => {
      if (draft.trim() === text) commitTask(nbId, loc, text);
    }, 0), { once: true });
  });
  const showDate = n.mode === 'running' && n.marginDates && prevDay && prevDay !== today();
  return h('div', { class: 'row input' },
    h('div', { class: 'margin' }, showDate ? h('span', { class: 'mdate' }, fmtMargin(today())) : null, h('span', { class: 'bullet' }, circleSvg('add', 'add'))),
    input);
}
function focusInput() {
  const el = $('#newtask');
  if (el) setTimeout(() => el.focus(), 20);
}

function toggleDone(t, force) {
  const to = force || (t.status === 'open' ? 'done' : 'open');
  if (to === t.status) return;
  if (to === 'done') { justStruck = t.id; scratchSound(); }
  mutate(() => setStatus(t, to));
}
function eraseTask(t) {
  mutate((n) => { n.tasks = n.tasks.filter((x) => x.id !== t.id); });
  toast('Erased', { label: 'Undo', fn: undo });
}

function goTo(n, loc, highlightId) {
  view.follow = false;
  const back = n.mode === 'daily' ? loc < view.date : loc < view.page;
  if (n.mode === 'daily') view.date = loc; else view.page = loc;
  if (loc === currentLoc(n)) view.follow = true;
  flashId = highlightId || null;
  render();
  flip(back ? 'prev' : 'next');
}
function flip(dir) {
  const l = $('#lines');
  l.classList.remove('flip-next', 'flip-prev');
  void l.offsetWidth;
  l.classList.add('flip-' + dir);
}
function step(dir) {
  const n = nb();
  if (n.mode === 'daily') {
    view.date = addDays(view.date, dir);
    view.follow = view.date === today();
  } else {
    const wp = writePage(n);
    const p = Math.min(wp, Math.max(1, view.page + dir));
    if (p === view.page) return;
    view.page = p;
    view.follow = p === wp;
  }
  render();
  flip(dir > 0 ? 'next' : 'prev');
}

// ---------------------------------------------------------------- pending sticky note
function renderPending() {
  const n = nb();
  const el = $('#pending');
  const atCurrent = n.mode === 'daily' ? view.date === today() : view.page === writePage(n);
  const list = pendingTasks(n);
  if (!atCurrent || list.length === 0) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  el.classList.toggle('collapsed', !pendingOpen);
  const head = h('div', { class: 'sh', onclick: () => { pendingOpen = !pendingOpen; renderPending(); } },
    '📌', h('span', {}, 'Still pending ', h('b', {}, list.length)), h('span', { class: 'grow' }), h('span', {}, pendingOpen ? '▴' : '▾'));
  if (!pendingOpen) { el.replaceChildren(head); return; }
  const sorted = [...list].sort((a, b) => String(locOf(n, a)).localeCompare(String(locOf(n, b)), undefined, { numeric: true }));
  const items = sorted.map((t) => {
    const loc = locOf(n, t);
    const orig = t.from || loc;
    const age = n.mode === 'daily' ? daysBetween(orig, today()) : 0;
    const where = n.mode === 'daily' ? `${fmtShort(orig)} · ${age === 1 ? 'yesterday' : age + ' days ago'}` : `page ${loc}`;
    return h('li', {},
      h('div', { class: 'pt' },
        h('div', { class: 'n', title: 'Show it on its page', onclick: () => goTo(n, loc, t.id) }, (t.star ? '★ ' : '') + t.text),
        h('div', { class: 'o ' + (age >= 4 ? 'age2' : age >= 2 ? 'age1' : '') }, where)),
      h('button', { class: 'sb', title: 'Done — scratch it out', onclick: () => { justStruck = t.id; scratchSound(); mutate(() => setStatus(t, 'done')); toast('Scratched out on its page'); } }, '✓'),
      h('button', { class: 'sb', title: n.mode === 'daily' ? 'Bring to today' : 'Bring to this page', onclick: () => mutate((x) => { flashId = migrate(x, t, today()).id; }) }, '→'),
      h('button', { class: 'sb', title: 'Drop it', onclick: () => mutate(() => setStatus(t, 'dropped')) }, '⊘'));
  });
  el.replaceChildren(head, h('ul', {}, items),
    h('button', { class: 'all', onclick: () => mutate((x) => { pendingTasks(x).forEach((t) => migrate(x, t, today())); pendingOpen = false; }) },
      n.mode === 'daily' ? 'bring all to today' : 'bring all to this page'));
}

// ---------------------------------------------------------------- footer
function renderFooter() {
  const n = nb();
  const weekAgo = Date.now() - 7 * 86400000;
  let week = 0;
  const doneDays = new Set();
  for (const t of n.tasks) {
    if (t.status === 'done' && t.doneAt) {
      const ts = new Date(t.doneAt);
      if (ts.getTime() >= weekAgo) week++;
      doneDays.add(dkey(ts));
    }
  }
  let streak = 0;
  let k = doneDays.has(today()) ? today() : addDays(today(), -1);
  while (doneDays.has(k)) { streak++; k = addDays(k, -1); }
  const tally = '𝍸'.repeat(Math.floor(Math.min(week, 25) / 5)) + '|'.repeat(Math.min(week, 25) % 5);
  const loc = n.mode === 'daily' ? view.date : view.page;
  const onPage = tasksOn(n, loc).filter((t) => t.status !== 'migrated');
  const doneHere = onPage.filter((t) => t.status === 'done').length;

  const foot = $('#foot');
  fill(foot,
    h('span', { title: `${week} tasks done in the last 7 days` }, '✓ ', h('span', { class: 'tally' }, tally || '—'), ` ${week} this week`),
    streak > 1 ? h('span', {}, `· ${streak}-day streak`) : null,
    h('span', { class: 'grow' }),
    onPage.length ? h('span', {}, `${doneHere}/${onPage.length} here`) : null,
    n.mode === 'running' && view.page === writePage(n) && onPage.some((t) => t.status !== 'open')
      ? h('button', { class: 'link', title: 'Copy the unfinished tasks onto a clean page', onclick: freshPage }, 'fresh page ↷')
      : null,
  );
}
// Start a clean page and copy every unfinished task onto it (like rewriting your list on a new sheet).
function freshPage() {
  mutate((n) => {
    const wp = writePage(n);
    const open = n.tasks.filter((t) => t.status === 'open' && (t.page || 1) <= wp);
    n.minPage = wp + 1;
    open.forEach((t) => migrate(n, t));
    view.follow = true;
  });
  flip('next');
}

// ---------------------------------------------------------------- overlays
function openOverlay(kind, title, ...body) {
  overlayKind = kind;
  $('#ovTitle').textContent = title;
  fill($('#ovBody'), ...body);
  $('#overlay').classList.remove('hidden');
}
function closeOverlay() {
  if (!overlayKind) return;
  overlayKind = null;
  $('#overlay').classList.add('hidden');
  window.pad.suspendHotkeys(false);
  render();
  focusInput();
}

// --- task detail card
function openDetail(t) {
  const n = nb();
  const textEl = h('textarea', { class: 'card-text', rows: 2, value: t.text });
  textEl.addEventListener('input', () => { t.text = textEl.value.replace(/\n/g, ' '); save(); });
  const descEl = h('textarea', { rows: 5, placeholder: 'Add a description, notes, links, steps…', value: t.desc || '' });
  descEl.addEventListener('input', () => { t.desc = descEl.value; save(); });
  const remind = h('input', { type: 'datetime-local', value: t.remindAt || '' });
  remind.addEventListener('change', () => { t.remindAt = remind.value || undefined; t.reminded = false; save(); });

  const statusLabel = { open: 'Not done yet', done: 'Done ✓', dropped: 'Dropped', migrated: 'Moved forward' }[t.status];
  const body = [
    h('div', { class: 'fld' }, h('label', {}, 'Task')),
    textEl,
    h('div', { class: 'fld' }, h('label', {}, 'Description')),
    descEl,
    h('div', { class: 'fld' }, h('label', {}, 'Important ★'), h('input', { type: 'checkbox', checked: t.star, onchange: (e) => { t.star = e.target.checked; save(); } })),
    h('div', { class: 'fld' }, h('label', {}, 'Remind me at', h('span', { class: 'help' }, 'A desktop notification pops up at this time.')), remind),
  ];
  if (n.mode === 'daily' && t.status === 'open') {
    const dateIn = h('input', { type: 'date', value: t.date });
    body.push(h('div', { class: 'fld' }, h('label', {}, 'Move to another day'), dateIn,
      h('button', { class: 'btn small', onclick: () => { if (dateIn.value && dateIn.value !== t.date) { mutate((x) => migrate(x, t, dateIn.value)); closeOverlay(); toast(`Moved to ${fmtShort(dateIn.value)}`); } } }, 'Move')));
  }
  body.push(
    h('div', { class: 'fld' }, h('label', {}, 'Status: ', h('b', {}, statusLabel),
      h('span', { class: 'help' }, `Written ${new Date(t.createdAt).toLocaleString()}${t.doneAt ? ` · done ${new Date(t.doneAt).toLocaleString()}` : ''}`))),
    h('div', { class: 'row-btns' },
      t.status === 'open' ? h('button', { class: 'btn primary', onclick: () => { closeOverlay(); toggleDone(t, 'done'); } }, 'Scratch out') : null,
      t.status === 'done' || t.status === 'dropped' ? h('button', { class: 'btn', onclick: () => { closeOverlay(); toggleDone(t, 'open'); } }, 'Not done yet') : null,
      t.status === 'open' ? h('button', { class: 'btn', onclick: () => { mutate(() => setStatus(t, 'dropped')); closeOverlay(); } }, 'Drop it') : null,
      h('button', { class: 'btn danger', onclick: () => { closeOverlay(); eraseTask(t); } }, 'Erase'),
    ),
  );
  undoStack.push({ id: n.id, tasks: JSON.stringify(n.tasks) });
  openOverlay('detail', 'Task', ...body);
  setTimeout(() => { textEl.focus(); textEl.setSelectionRange(textEl.value.length, textEl.value.length); }, 30);
}

// --- search
function openSearch() {
  const input = h('input', { class: 'search-in', type: 'text', placeholder: 'Search every page…' });
  const results = h('div', {});
  const run = () => {
    const q = input.value.trim().toLowerCase();
    if (!q) { results.replaceChildren(h('div', { class: 'legend' }, 'Searches task names and descriptions in all notebooks.')); return; }
    const out = [];
    for (const x of data.notebooks) {
      for (const t of x.tasks) {
        if (t.status === 'migrated') continue;
        const hay = (t.text + ' ' + (t.desc || '')).toLowerCase();
        if (hay.includes(q)) out.push({ x, t });
      }
    }
    out.sort((a, b) => b.t.createdAt.localeCompare(a.t.createdAt));
    results.replaceChildren(...(out.length ? out.slice(0, 100).map(({ x, t }) => {
      const i = t.text.toLowerCase().indexOf(q);
      const title = i >= 0 ? [t.text.slice(0, i), h('mark', {}, t.text.slice(i, i + q.length)), t.text.slice(i + q.length)] : [t.text];
      const where = x.mode === 'daily' ? fmtShort(t.date) : `page ${t.page || 1}`;
      return h('div', { class: 'res', onclick: () => { data.activeNotebookId = x.id; closeOverlay(); goTo(x, locOf(x, t), t.id); } },
        h('div', { class: 'rt' + (t.status === 'done' ? ' done' : '') }, ...title),
        h('div', { class: 'rm' }, `${x.name} · ${where} · ${t.status === 'open' ? 'pending' : t.status}`));
    }) : [h('div', { class: 'legend' }, 'Nothing found.')]));
  };
  input.addEventListener('input', run);
  openOverlay('search', 'Search', input, results);
  run();
  setTimeout(() => input.focus(), 30);
}

// --- index: calendar (daily) or page list (running)
function openIndex(monthKey) {
  const n = nb();
  if (n.mode === 'running') {
    const wp = writePage(n);
    const rows = [];
    for (let p = wp; p >= 1; p--) {
      const list = tasksOn(n, p).filter((t) => t.status !== 'migrated');
      const done = list.filter((t) => t.status !== 'open').length;
      const open = list.length - done;
      rows.push(h('div', { class: 'pg', onclick: () => { closeOverlay(); goTo(n, p); } },
        h('span', { class: 'num' }, `Page ${p}`),
        h('span', { class: 'bar' }, h('i', { style: { width: list.length ? `${(done / list.length) * 100}%` : '0' } })),
        h('span', {}, list.length ? (open ? `${open} open` : 'all done ✓') : 'empty')));
    }
    openOverlay('index', `${n.name} · pages`, ...rows);
    return;
  }
  const base = monthKey ? parseKey(monthKey) : parseKey(view.date);
  base.setDate(1);
  const y = base.getFullYear(), m = base.getMonth();
  const stats = {};
  for (const t of n.tasks) {
    if (t.status === 'migrated') continue;
    const s = (stats[t.date] = stats[t.date] || { open: 0, total: 0 });
    s.total++;
    if (t.status === 'open') s.open++;
  }
  const first = new Date(y, m, 1);
  const startOffset = (first.getDay() + 6) % 7; // Monday first
  const cells = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => h('div', { class: 'dow' }, d));
  for (let i = 0; i < 42; i++) {
    const d = new Date(y, m, 1 - startOffset + i);
    const k = dkey(d);
    const s = stats[k];
    const mk = s ? (s.open ? h('span', { class: 'mk open' }, '●'.repeat(Math.min(s.open, 3))) : h('span', { class: 'mk all' }, '✓')) : h('span', { class: 'mk none' }, '');
    cells.push(h('button', {
      class: 'day' + (k === today() ? ' today' : '') + (d.getMonth() !== m ? ' out' : ''),
      title: s ? `${s.total} task(s), ${s.open} not done` : '',
      onclick: () => { closeOverlay(); goTo(n, k); },
    }, d.getDate(), mk));
    if (i >= 34 && d.getMonth() !== m && d.getDay() === 0) break;
  }
  const prevM = dkey(new Date(y, m - 1, 1)), nextM = dkey(new Date(y, m + 1, 1));
  openOverlay('index', `${n.name} · calendar`,
    h('div', { class: 'cal-head' },
      h('button', { class: 'arrow', onclick: () => openIndex(prevM) }, '‹'),
      h('span', {}, `${MON[m]} ${y}`),
      h('button', { class: 'arrow', onclick: () => openIndex(nextM) }, '›')),
    h('div', { class: 'cal' }, ...cells),
    h('div', { class: 'legend' }, '✓ everything done · ● tasks still open · click a day to open its page'));
}

// --- new notebook
function openNewNotebook() {
  const name = h('input', { type: 'text', value: 'Notes', maxlength: 24 });
  let mode = 'running';
  let preset = 'Classic';
  const modeSel = h('select', { onchange: (e) => { mode = e.target.value; } },
    h('option', { value: 'running', selected: true }, 'Running notepad (no dates)'),
    h('option', { value: 'daily' }, 'Day-wise pages'));
  const presets = h('div', { class: 'presets' });
  const drawPresets = () => presets.replaceChildren(...Object.entries(PRESETS).map(([k, p]) => presetTile(k, p, k === preset, () => { preset = k; drawPresets(); })));
  drawPresets();
  openOverlay('new', 'New notebook',
    h('div', { class: 'fld' }, h('label', {}, 'Name'), name),
    h('div', { class: 'fld' }, h('label', {}, 'Kind', h('span', { class: 'help' }, 'Running: keep listing, a new page starts when one is full. Day-wise: one page per date.')), modeSel),
    h('div', { class: 'sec' }, 'Look'), presets,
    h('div', { class: 'row-btns' }, h('button', {
      class: 'btn primary',
      onclick: () => {
        const nbk = {
          id: uid(), name: name.value.trim() || 'Notes', mode, theme: { ...PRESETS[preset] },
          linesPerPage: 14, marginDates: true, carryOver: 'sticky', tasks: [],
        };
        data.notebooks.push(nbk);
        data.activeNotebookId = nbk.id;
        view.follow = true;
        save();
        closeOverlay();
      },
    }, 'Create')));
  setTimeout(() => { name.focus(); name.select(); }, 30);
}
function presetTile(name, p, sel, onclick) {
  const paper = PAPERS[p.paper];
  return h('button', {
    class: 'preset' + (sel ? ' sel' : ''), onclick,
    style: {
      background: `${p.style === 'blank' ? '' : `linear-gradient(to bottom, transparent 13px, ${paper.rule} 13px, ${paper.rule} 14px) 0 0 / 100% 14px,`} ${paper.paper}`,
      color: p.ink, fontFamily: `'${p.font}', cursive`,
    },
  }, name);
}

// --- settings
function openSettings() {
  const s = data.settings;
  const n = nb();
  const apply = async () => {
    const res = await applySettings();
    if (res) {
      hk1.status.replaceChildren(res.hotkey ? '' : h('span', { class: 'warn' }, 'Could not use this shortcut (another app has it?)'));
      hk2.status.replaceChildren(res.quickAddHotkey ? '' : h('span', { class: 'warn' }, 'Could not use this shortcut (another app has it?)'));
    }
  };
  const chk = (key, label, help, obj = s, after) => h('div', { class: 'fld' },
    h('label', {}, label, help ? h('span', { class: 'help' }, help) : null),
    h('input', { type: 'checkbox', checked: obj[key], onchange: (e) => { obj[key] = e.target.checked; after ? after() : apply(); } }));
  const sel = (key, label, opts, help, obj = s, after) => h('div', { class: 'fld' },
    h('label', {}, label, help ? h('span', { class: 'help' }, help) : null),
    h('select', { onchange: (e) => { obj[key] = isNaN(+e.target.value) || e.target.value === '' ? e.target.value : +e.target.value; after ? after() : apply(); } },
      ...Object.entries(opts).map(([v, l]) => h('option', { value: v, selected: String(obj[key]) === v }, l))));
  const range = (key, label, min, max, stepv, fmt, help) => {
    const out = h('span', { style: { width: '44px', textAlign: 'right' } }, fmt(s[key]));
    return h('div', { class: 'fld' }, h('label', {}, label, help ? h('span', { class: 'help' }, help) : null),
      h('input', { type: 'range', min, max, step: stepv, value: s[key], oninput: (e) => { s[key] = +e.target.value; out.textContent = fmt(s[key]); }, onchange: apply }), out);
  };

  const hk1 = hotkeyField('hotkey', 'hotkeyEnabled', 'Open / hide shortcut', 'Press it anywhere to show or hide the pad.', apply);
  const hk2 = hotkeyField('quickAddHotkey', 'quickAddEnabled', 'Quick-add shortcut', 'Opens a single line to jot a task without opening the pad.', apply);

  const nbTheme = () => { save(); render(); openSettingsKeepScroll(); };
  const th = n.theme;
  const swatches = (key, colors) => h('div', { class: 'swatches' }, ...colors.map((c) =>
    h('button', { class: 'sw' + (th[key] === c ? ' sel' : ''), style: { background: c }, title: c, onclick: () => { th[key] = c; nbTheme(); } })),
    h('input', { type: 'color', value: th[key], title: 'Custom colour', style: { width: '28px', height: '26px', border: 'none', background: 'none' }, onchange: (e) => { th[key] = e.target.value; nbTheme(); } }));
  const presets = h('div', { class: 'presets' }, ...Object.entries(PRESETS).map(([k, p]) =>
    presetTile(k, p, Object.keys(p).every((kk) => th[kk] === p[kk]), () => { Object.assign(th, p); nbTheme(); })));

  const nameIn = h('input', { type: 'text', value: n.name, maxlength: 24, onchange: (e) => { n.name = e.target.value.trim() || n.name; save(); render(); } });
  let delArmed = false;
  const delBtn = h('button', {
    class: 'btn danger', disabled: data.notebooks.length < 2,
    onclick: () => {
      if (!delArmed) { delArmed = true; delBtn.textContent = `Click again to delete “${n.name}” and all its pages`; return; }
      data.notebooks = data.notebooks.filter((x) => x.id !== n.id);
      data.activeNotebookId = data.notebooks[0].id;
      view.follow = true;
      save();
      closeOverlay();
    },
  }, 'Delete this notebook');

  const modeSel = h('select', {
    onchange: (e) => {
      const to = e.target.value;
      undoStack.push({ id: n.id, tasks: JSON.stringify(n.tasks) });
      convertMode(n, to);
      view.follow = true;
      save(); render(); openSettingsKeepScroll();
      toast(to === 'running' ? 'Now a running notepad — pages fill up and turn over' : 'Now day-wise — one page per date');
    },
  }, h('option', { value: 'daily', selected: n.mode === 'daily' }, 'Day-wise pages'), h('option', { value: 'running', selected: n.mode === 'running' }, 'Running notepad (no dates)'));

  openOverlay('settings', 'Settings',
    h('div', { class: 'sec' }, 'Opening the pad'),
    hk1.el, hk2.el,
    sel('trayClick', 'Tray icon opens it with', { single: 'a single click', double: 'a double click' }, 'The notepad icon near the clock.'),
    chk('edgePeek', 'Edge peek tab', 'A thin paper tab on the screen edge. Hover on it to open.'),
    range('edgePeekDelay', 'Hover time before it opens', 200, 1500, 100, (v) => `${(v / 1000).toFixed(1)}s`, 'Longer = harder to open by accident.'),
    chk('edgePeekRequireCtrl', 'Only open the tab while holding Ctrl', 'Safest: the mouse passing by never opens it.'),
    chk('hideOnBlur', 'Hide when I click on another app', 'Turn off to keep it on screen (or use the pin ⚲ button).'),

    h('div', { class: 'sec' }, 'Size & place on screen'),
    h('div', { class: 'fld' }, h('label', {}, 'Quick size', h('span', { class: 'help' }, 'Or drag the corner grip ◢ on the page.')),
      h('div', { class: 'swatches' }, ...Object.entries(SIZES).map(([name, sz]) =>
        h('button', { class: 'btn small' + (s.width === sz.width && s.height === sz.height ? ' primary' : ''), onclick: async () => { Object.assign(s, sz); await apply(); applyTheme(); openSettingsKeepScroll(); } }, name)))),
    range('width', 'Width', 240, 900, 10, (v) => v + 'px'),
    range('height', 'Height', 300, 1200, 10, (v) => v + 'px', 'It never grows taller than your screen.'),
    sel('position', 'Placement', { docked: 'Docked to a screen edge', free: 'Free — drag it anywhere' },
      s.position === 'free' ? 'Drag the top of the page (date / title) to move it. It remembers the spot.' : 'Snaps to the side and corner below.', s,
      async () => {
        if (s.position === 'free' && !Number.isFinite(s.freeX)) { const b = await window.pad.bounds(); s.freeX = b.x; s.freeY = b.y; }
        $('#wrap').classList.toggle('free', s.position === 'free');
        $('#wrap').classList.add('in');
        await apply(); applyTheme(); openSettingsKeepScroll();
      }),
    sel('side', s.position === 'free' ? 'Notebook tabs on the' : 'Screen side', { right: s.position === 'free' ? 'Left side of the page' : 'Right', left: s.position === 'free' ? 'Right side of the page' : 'Left' }, null, s,
      async () => { $('#wrap').classList.toggle('left', s.side === 'left'); await apply(); applyTheme(); }),
    s.position === 'free' ? null : sel('vertical', 'Corner', { bottom: 'Bottom', center: 'Middle', top: 'Top' }, null, s, async () => { await apply(); applyTheme(); }),
    range('opacity', 'Opacity', 0.6, 1, 0.05, (v) => Math.round(v * 100) + '%'),

    h('div', { class: 'sec' }, `This notebook · ${n.name}`),
    h('div', { class: 'fld' }, h('label', {}, 'Name'), nameIn),
    h('div', { class: 'fld' }, h('label', {}, 'Kind', h('span', { class: 'help' }, 'You can switch at any time; tasks are kept.')), modeSel),
    n.mode === 'running'
      ? [
        sel('linesPerPage', 'Lines per page', { 8: '8', 10: '10', 12: '12', 14: '14', 16: '16', 18: '18', 20: '20', 25: '25' }, 'When a page is full the next task starts a new page.', n, () => { save(); render(); }),
        chk('marginDates', 'Write the date in the margin', 'Small date note when you start writing on a new day.', n, () => { save(); render(); }),
      ]
      : sel('carryOver', 'Unfinished tasks from earlier days', { sticky: 'show them on a sticky note', auto: 'move them into today automatically' }, null, n, () => { save(); render(); }),
    h('div', { class: 'sec' }, 'Look'),
    h('div', { class: 'fld' }, h('label', {}, 'Page shape')),
    h('div', { class: 'presets shapes' }, ...Object.entries(SHAPES).map(([k, label]) =>
      h('button', { class: `preset shape-tile s-${k}` + ((th.shape || 'spiral') === k ? ' sel' : ''), style: { background: (PAPERS[th.paper] || PAPERS.cream).paper, color: th.ink, fontFamily: `'${th.font}', cursive` }, onclick: () => { th.shape = k; nbTheme(); } },
        h('span', { class: 'mini' }), label))),
    h('div', { class: 'fld' }, h('label', {}, 'Theme')),
    presets,
    sel('paper', 'Paper', Object.fromEntries(Object.entries(PAPERS).map(([k, v]) => [k, v.label])), null, th, nbTheme),
    sel('style', 'Page style', STYLES, null, th, nbTheme),
    sel('font', 'Handwriting', Object.fromEntries(Object.keys(FONTS).map((f) => [f, f])), null, th, nbTheme),
    h('div', { class: 'fld' }, h('label', {}, 'Ink colour'), swatches('ink', INKS)),
    h('div', { class: 'fld' }, h('label', {}, 'Pencil colour', h('span', { class: 'help' }, 'Used for the scratch-out line.')), swatches('pencil', PENCILS)),
    h('div', { class: 'row-btns' }, delBtn),

    h('div', { class: 'sec' }, 'Writing tasks'),
    chk('addOnClickAway', 'Add the task when I click anywhere on the page', 'Turn off to add tasks only with Enter. If you switch to another app, the text stays as a draft.', s, () => save()),

    h('div', { class: 'sec' }, 'General'),
    chk('startWithWindows', window.pad.platform === 'linux' ? 'Start on login' : 'Start with Windows', 'Works in the installed version.'),
    chk('sounds', 'Pencil scratch sound', null, s, () => save()),
    chk('autoShowPending', 'Unfold the pending note on the first open each day', null, s, () => save()),

    h('div', { class: 'sec' }, 'Your data'),
    h('div', { class: 'legend' }, 'Everything is saved on this laptop only. A backup is made every day (last 30 kept).'),
    h('div', { class: 'row-btns' },
      h('button', { class: 'btn', onclick: () => window.pad.openDataFolder() }, 'Open data folder'),
      h('button', { class: 'btn', onclick: async () => { await window.pad.backupNow(); toast('Backup saved'); } }, 'Back up now'),
      h('button', { class: 'btn', onclick: exportMarkdown }, 'Export notebook (.md)'),
      h('button', { class: 'btn danger', onclick: () => window.pad.quit() }, 'Quit app')),
    h('div', { class: 'sec' }, 'Keys'),
    h('div', { class: 'legend' }, 'Enter add task · drag across a task left→right to scratch it out · click a task for details · Ctrl+Z undo · Alt+←/→ turn pages · Home current page · Ctrl+F search · Ctrl+I index · Ctrl+1…9 switch notebook · Esc hide'),
  );
}
function openSettingsKeepScroll() {
  const body = $('#ovBody');
  const top = body.scrollTop;
  openSettings();
  body.scrollTop = top;
}

function hotkeyField(key, enabledKey, label, help, apply) {
  const s = data.settings;
  const status = h('div', {});
  const btn = h('button', { class: 'btn rec', title: 'Click, then press the keys you want' }, s[key]);
  let listening = false;
  const stop = async (save) => {
    listening = false;
    btn.classList.remove('listening');
    window.removeEventListener('keydown', onKey, true);
    await window.pad.suspendHotkeys(false);
    if (save) await apply();
    btn.textContent = s[key];
  };
  const onKey = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') return stop(false);
    const mods = [];
    if (e.ctrlKey) mods.push('Ctrl');
    if (e.altKey) mods.push('Alt');
    if (e.shiftKey) mods.push('Shift');
    if (e.metaKey) mods.push('Super');
    const k = codeToKey(e.code);
    if (!k) { btn.textContent = mods.length ? mods.join('+') + '+…' : 'press keys…'; return; }
    if (!e.ctrlKey && !e.altKey && !e.metaKey) {
      status.replaceChildren(h('span', { class: 'warn' }, 'Use Ctrl or Alt with a key, so it never fires by accident.'));
      return;
    }
    s[key] = [...mods, k].join('+');
    status.replaceChildren(h('span', { class: 'ok' }, 'Saved'));
    stop(true);
  };
  btn.addEventListener('click', async () => {
    if (listening) return stop(false);
    listening = true;
    btn.classList.add('listening');
    btn.textContent = 'press keys…';
    status.replaceChildren();
    await window.pad.suspendHotkeys(true);
    window.addEventListener('keydown', onKey, true);
  });
  const el = h('div', {},
    h('div', { class: 'fld' },
      h('label', {}, label, h('span', { class: 'help' }, help)),
      h('input', { type: 'checkbox', checked: s[enabledKey], title: 'On / off', onchange: (e) => { s[enabledKey] = e.target.checked; apply(); } }),
      btn),
    status);
  return { el, status };
}
function codeToKey(code) {
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^F\d{1,2}$/.test(code)) return code;
  if (/^Numpad\d$/.test(code)) return 'num' + code.slice(6);
  const map = { Space: 'Space', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', Insert: 'Insert', Delete: 'Delete' };
  return map[code] || null;
}

// --- export
async function exportMarkdown() {
  const n = nb();
  const mark = (t) => ({ open: '[ ]', done: '[x]', dropped: '[-]', migrated: '[>]' }[t.status]);
  const lines = [`# ${n.name}`, ''];
  const groups = new Map();
  for (const t of n.tasks) {
    const k = locOf(n, t);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(t);
  }
  const keys = [...groups.keys()].sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true }));
  for (const k of keys) {
    lines.push(n.mode === 'daily' ? `## ${fmtShort(k)} ${k.slice(0, 4)}` : `## Page ${k}`, '');
    for (const t of groups.get(k)) {
      lines.push(`- ${mark(t)} ${t.star ? '★ ' : ''}${t.text}`);
      if (t.desc) t.desc.split('\n').forEach((l) => lines.push(`  > ${l}`));
    }
    lines.push('');
  }
  lines.push('_[x] done · [ ] open · [-] dropped · [>] moved forward_');
  const path = await window.pad.exportFile(`${n.name.replace(/[^\w -]/g, '')}-${today()}.md`, lines.join('\n'));
  if (path) toast('Exported');
}

// ---------------------------------------------------------------- keyboard
window.addEventListener('keydown', (e) => {
  const typing = e.target.matches('input, textarea, select');
  if (e.key === 'Escape') {
    if (overlayKind) { e.preventDefault(); closeOverlay(); return; }
    if (pendingOpen) { pendingOpen = false; renderPending(); return; }
    window.pad.hide();
    return;
  }
  if (e.ctrlKey && e.key.toLowerCase() === 'z' && !(typing && e.target.value)) { e.preventDefault(); if (overlayKind) closeOverlay(); undo(); return; }
  if (e.ctrlKey && e.key.toLowerCase() === 'f') { e.preventDefault(); openSearch(); return; }
  if (e.ctrlKey && e.key.toLowerCase() === 'i') { e.preventDefault(); overlayKind === 'index' ? closeOverlay() : openIndex(); return; }
  if (e.ctrlKey && e.key.toLowerCase() === 'n') { e.preventDefault(); closeOverlay(); goTo(nb(), currentLoc(nb())); focusInput(); return; }
  if (e.ctrlKey && /^[1-9]$/.test(e.key)) { const x = data.notebooks[+e.key - 1]; if (x) { e.preventDefault(); switchNotebook(x.id); } return; }
  if (overlayKind) return;
  if ((e.altKey && e.key === 'ArrowLeft') || (!typing && e.key === 'PageUp')) { e.preventDefault(); step(-1); }
  if ((e.altKey && e.key === 'ArrowRight') || (!typing && e.key === 'PageDown')) { e.preventDefault(); step(1); }
  if (!typing && e.key === 'Home') { view.follow = true; render(); }
});

// ---------------------------------------------------------------- wiring
$('#prev').onclick = () => step(-1);
$('#next').onclick = () => step(1);
$('#btnToday').onclick = () => { closeOverlay(); const back = !view.follow; view.follow = true; render(); if (back) flip('next'); };
$('#btnIndex').onclick = () => (overlayKind === 'index' ? closeOverlay() : openIndex());
$('#btnSearch').onclick = () => (overlayKind === 'search' ? closeOverlay() : openSearch());
$('#btnSettings').onclick = () => (overlayKind === 'settings' ? closeOverlay() : openSettings());
$('#btnClose').onclick = () => window.pad.hide();
$('#btnPin').onclick = async () => {
  pinned = await window.pad.pin(!pinned);
  $('#btnPin').classList.toggle('on', pinned);
  toast(pinned ? 'Pinned: stays open when you click elsewhere' : 'Unpinned');
};
$('#ovClose').onclick = () => closeOverlay();

window.pad.on('pad:shown', async (opts) => {
  await ready;
  const wrap = $('#wrap');
  wrap.classList.toggle('left', opts.side === 'left');
  wrap.classList.toggle('free', opts.position === 'free');
  wrap.classList.remove('in');
  void wrap.offsetWidth;
  wrap.classList.add('in');
  if (today() !== currentDay) { currentDay = today(); view.follow = true; }
  if (data.settings.autoShowPending && data.meta.lastPendingShownDay !== today() && pendingTasks().length) {
    pendingOpen = true;
    data.meta.lastPendingShownDay = today();
    save();
  }
  render();
  if (opts.openSettings) openSettings();
  else if (!overlayKind) focusInput();
});
window.pad.on('pad:hiding', () => $('#wrap').classList.remove('in'));
window.pad.on('pad:focus-input', () => { closeOverlay(); view.follow = true; render(); focusInput(); });
window.pad.on('pad:quick-add', async (text) => {
  await ready;
  view.follow = true;
  mutate((x) => { flashId = addTask(x, text, today()).id; });
  toast(`Added to “${nb().name}”`);
});
window.pad.on('data:changed', (d) => { data = d; render(); });
window.pad.on('pad:moved', ({ x, y }) => { data.settings.freeX = x; data.settings.freeY = y; save(); });
window.addEventListener('resize', () => { if (data) { applyTheme(); renderSpiral(); } });

const ready = (async function init() {
  data = await window.pad.getData();
  render();
})();
