// Dev-only stand-in for the Electron preload API, with sample tasks.
(function () {
  const d = new Date();
  const k = (off) => { const x = new Date(d); x.setDate(x.getDate() + off); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const iso = (off) => { const x = new Date(d); x.setDate(x.getDate() + off); return x.toISOString(); };
  let n = 0;
  const T = (text, date, status = 'open', extra = {}) => ({ id: 't' + n++, text, desc: '', status, star: false, createdAt: iso(0), date, ...(status === 'done' ? { doneAt: iso(0) } : {}), ...extra });
  const P = (text, page, status = 'open', off = 0) => ({ id: 'p' + n++, text, desc: '', status, star: false, createdAt: iso(off), page, ...(status === 'done' ? { doneAt: iso(off) } : {}) });
  const listTasks = [];
  for (let i = 0; i < 14; i++) listTasks.push(P(['Buy notebook refills', 'Call the bank', 'Reply to Priya', 'Read chapter 4', 'Fix bike brake', 'Pay electricity bill', 'Gym', 'Clean desk', 'Order charger', 'Water plants', 'Backup phone', 'Plan weekend', 'Email professor', 'Laundry'][i], 1, i % 3 === 1 ? 'open' : 'done', -3));
  listTasks.push(P('Finish assignment 3', 2, 'open', -1), P('Book train tickets', 2, 'done', -1), P('Revise DSA notes', 2, 'open', 0));
  const data = {
    version: 1,
    settings: { hotkeyEnabled: true, hotkey: 'Ctrl+Alt+N', quickAddEnabled: true, quickAddHotkey: 'Ctrl+Alt+Space', trayClick: 'single', edgePeek: false, edgePeekDelay: 500, edgePeekRequireCtrl: false, hideOnBlur: true, side: 'right', vertical: 'bottom', width: 400, height: 640, opacity: 1, startWithWindows: false, sounds: false, autoShowPending: true, addOnClickAway: true },
    activeNotebookId: 'nb1',
    meta: {},
    notebooks: [
      { id: 'nb1', name: 'Daily', mode: 'daily', theme: { paper: 'cream', style: 'ruled', font: 'Caveat', ink: '#1d3a8a', pencil: '#4a4a4a' }, linesPerPage: 14, marginDates: true, carryOver: 'sticky',
        tasks: [
          T('Submit lab report', k(-4)), T('Prepare slides for demo', k(-2), 'open', { star: true }), T('Call mom', k(-1), 'done'), T('Update resume', k(-1)),
          T('Finish ML assignment', k(0), 'done'), T('Review pull request', k(0), 'open', { desc: 'check the tests too', star: true }), T('Go for a walk', k(0), 'dropped'), T('Read 20 pages', k(0)), T('Team standup at 10', k(0), 'done'),
        ] },
      { id: 'nb2', name: 'List', mode: 'running', theme: { paper: 'yellow', style: 'legal', font: 'Patrick Hand', ink: '#222222', pencil: '#c0392b' }, linesPerPage: 14, marginDates: true, carryOver: 'sticky', tasks: listTasks },
    ],
  };
  const handlers = {};
  window.__emit = (ch, p) => (handlers[ch] || []).forEach((f) => f(p));
  window.pad = {
    getData: async () => data, save: async () => true, applySettings: async () => ({ hotkey: true, quickAddHotkey: true }),
    suspendHotkeys: async () => ({}), bounds: async () => ({ x: 100, y: 100, width: 480, height: 680 }),
    resizeLive: async (w, h) => { document.body.style.width = (w + 82) + 'px'; document.body.style.height = (h + 36) + 'px'; window.dispatchEvent(new Event('resize')); return { width: w, height: h }; }, hide: async () => {}, pin: async (on) => on, openDataFolder: async () => {}, backupNow: async () => {},
    exportFile: async () => null, quit: async () => {}, on: (ch, f) => { (handlers[ch] = handlers[ch] || []).push(f); },
  };
})();
