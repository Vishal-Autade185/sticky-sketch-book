const {
  app, BrowserWindow, Tray, Menu, globalShortcut, ipcMain, screen, Notification, dialog, shell,
} = require('electron');
const path = require('path');
const fs = require('fs');
const { Store } = require('./store');
const { makeIcon } = require('./icon');

// Extra room around the page inside the transparent window: notebook tabs + shadow.
const TAB_SPACE = 46;
const PAD = 18;

const IS_LINUX = process.platform === 'linux';

// Wayland doesn't let apps place their own windows or stay on top, which the
// slide-in pad needs, so on Linux run through X11 (XWayland on Wayland desktops).
if (IS_LINUX) app.commandLine.appendSwitch('ozone-platform', 'x11');

if (!app.requestSingleInstanceLock()) {
  app.quit();
}

app.setAppUserModelId('local.stickysketchbook');

let store;
let tray;
let padWin;
let peekWin;
let quickWin;
let hotkeysSuspended = false;
let pinned = false;
let lastHiddenAt = 0;

const settings = () => store.data.settings;

// ---------- helpers ----------
function todayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function pendingCount() {
  let n = 0;
  const today = todayKey();
  for (const nb of store.data.notebooks) {
    if (nb.mode === 'daily') {
      n += nb.tasks.filter((t) => t.status === 'open' && t.date && t.date < today).length;
    } else {
      // same rule as the page: a full last page means new tasks go on the next one
      const last = nb.tasks.reduce((m, t) => Math.max(m, t.page || 1), 1);
      const used = nb.tasks.filter((t) => (t.page || 1) === last).length;
      const write = Math.max(used >= nb.linesPerPage ? last + 1 : last, nb.minPage || 1);
      n += nb.tasks.filter((t) => t.status === 'open' && (t.page || 1) < write).length;
    }
  }
  return n;
}

function updateTray() {
  if (!tray) return;
  const n = pendingCount();
  tray.setImage(makeIcon(32, n > 0));
  tray.setToolTip(n > 0 ? `Sticky Sketch Book: ${n} pending from earlier pages` : 'Sticky Sketch Book');
}

function activeDisplay() {
  return screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
}

const MIN_W = 240;
const MAX_W = 900;
const MIN_H = 300;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function padBounds() {
  const s = settings();
  s.width = clamp(Math.round(s.width), MIN_W, MAX_W);
  s.height = Math.max(MIN_H, Math.round(s.height));
  if (s.position === 'free' && Number.isFinite(s.freeX) && Number.isFinite(s.freeY)) {
    // free mode: stay where the user dragged it, but never off-screen
    const wa = screen.getDisplayNearestPoint({ x: s.freeX + 40, y: s.freeY + 40 }).workArea;
    const width = Math.min(s.width + TAB_SPACE + PAD * 2, wa.width);
    const height = Math.min(s.height + PAD * 2, wa.height);
    return {
      x: clamp(s.freeX, wa.x, wa.x + wa.width - width),
      y: clamp(s.freeY, wa.y, wa.y + wa.height - height),
      width, height,
    };
  }
  const wa = activeDisplay().workArea;
  const width = Math.min(s.width + TAB_SPACE + PAD * 2, wa.width);
  const height = Math.min(s.height + PAD * 2, wa.height);
  const x = s.side === 'left' ? wa.x : wa.x + wa.width - width;
  let y;
  if (s.vertical === 'top') y = wa.y;
  else if (s.vertical === 'center') y = wa.y + Math.round((wa.height - height) / 2);
  else y = wa.y + wa.height - height;
  return { x, y, width, height };
}

// ---------- pad window ----------
function createPad() {
  padWin = new BrowserWindow({
    ...padBounds(),
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: true, // only the page header is draggable, and only in free mode
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  padWin.on('moved', () => {
    const s = settings();
    if (s.position !== 'free') return;
    const b = padWin.getBounds();
    s.freeX = b.x;
    s.freeY = b.y;
    padWin.webContents.send('pad:moved', { x: b.x, y: b.y });
  });
  padWin.setAlwaysOnTop(true, 'floating');
  padWin.setOpacity(settings().opacity);
  padWin.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  padWin.on('blur', () => {
    if (settings().hideOnBlur && !pinned && padWin.isVisible() && !hotkeysSuspended) hidePad();
  });
  padWin.on('close', (e) => {
    if (!app.isQuitting) {
      e.preventDefault();
      hidePad();
    }
  });
}

function showPad(opts = {}) {
  if (!padWin) return;
  padWin.setBounds(padBounds());
  padWin.setOpacity(settings().opacity);
  padWin.show();
  padWin.focus();
  padWin.webContents.send('pad:shown', { side: settings().side, position: settings().position, vertical: settings().vertical, ...opts });
  if (peekWin) peekWin.hide();
}

function hidePad() {
  if (!padWin || !padWin.isVisible()) return;
  lastHiddenAt = Date.now();
  padWin.webContents.send('pad:hiding');
  // let the slide-out animation play
  setTimeout(() => {
    if (padWin && !padWin.isDestroyed()) padWin.hide();
    showPeek();
  }, 180);
}

function togglePad() {
  if (padWin.isVisible()) hidePad();
  else if (Date.now() - lastHiddenAt > 250) showPad(); // ignore the click that just caused a blur-hide
}

// ---------- edge peek tab ----------
function peekBounds() {
  const s = settings();
  const wa = screen.getPrimaryDisplay().workArea;
  const width = 16;
  const height = 120;
  const x = s.side === 'left' ? wa.x : wa.x + wa.width - width;
  const y = wa.y + Math.round(wa.height * 0.55 - height / 2);
  return { x, y, width, height };
}

function createPeek() {
  peekWin = new BrowserWindow({
    ...peekBounds(),
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    focusable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
    },
  });
  peekWin.setAlwaysOnTop(true, 'floating');
  peekWin.loadFile(path.join(__dirname, 'renderer', 'peek.html'));
  peekWin.webContents.on('did-finish-load', () => sendPeekConfig());
}

function sendPeekConfig() {
  if (!peekWin) return;
  const s = settings();
  peekWin.webContents.send('peek:config', {
    delay: s.edgePeekDelay, requireCtrl: s.edgePeekRequireCtrl, side: s.side,
  });
}

// The edge tab window only exists while the setting is on (saves memory).
function showPeek() {
  if (!settings().edgePeek) {
    if (peekWin) { peekWin.destroy(); peekWin = null; }
    return;
  }
  if (!peekWin) createPeek();
  if (padWin && padWin.isVisible()) { peekWin.hide(); return; }
  peekWin.setBounds(peekBounds());
  peekWin.showInactive();
}

// ---------- quick add ----------
function createQuick() {
  quickWin = new BrowserWindow({
    width: 520,
    height: 96,
    show: false,
    frame: false,
    transparent: true,
    resizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
    },
  });
  quickWin.setAlwaysOnTop(true, 'floating');
  quickWin.loadFile(path.join(__dirname, 'renderer', 'quick.html'));
  quickWin.on('blur', () => quickWin.hide());
}

function showQuick() {
  if (padWin.isVisible()) {
    // the pad is already open: just focus its "new task" line
    padWin.webContents.send('pad:focus-input');
    return;
  }
  if (!quickWin) {
    createQuick(); // created on first use, then kept
    quickWin.webContents.once('did-finish-load', showQuick);
    return;
  }
  const wa = activeDisplay().workArea;
  quickWin.setBounds({ x: wa.x + Math.round((wa.width - 520) / 2), y: wa.y + Math.round(wa.height * 0.18), width: 520, height: 96 });
  const nb = store.data.notebooks.find((n) => n.id === store.data.activeNotebookId);
  quickWin.webContents.send('quick:shown', { notebook: nb ? nb.name : '', font: nb ? nb.theme.font : 'Caveat' });
  quickWin.show();
  quickWin.focus();
}

// ---------- hotkeys / startup ----------
function registerHotkeys() {
  globalShortcut.unregisterAll();
  const s = settings();
  const result = { hotkey: true, quickAddHotkey: true };
  if (hotkeysSuspended) return result;
  if (s.hotkeyEnabled && s.hotkey) {
    try { result.hotkey = globalShortcut.register(s.hotkey, togglePad); } catch { result.hotkey = false; }
  }
  if (s.quickAddEnabled && s.quickAddHotkey) {
    try { result.quickAddHotkey = globalShortcut.register(s.quickAddHotkey, showQuick); } catch { result.quickAddHotkey = false; }
  }
  return result;
}

const LOGIN_LABEL = IS_LINUX ? 'Start on login' : 'Start with Windows';

// Linux has no login-item API: use an XDG autostart .desktop file instead.
function applyLinuxAutostart(on) {
  const dir = path.join(app.getPath('home'), '.config', 'autostart');
  const file = path.join(dir, 'sticky-sketch-book.desktop');
  try {
    if (!on) { if (fs.existsSync(file)) fs.unlinkSync(file); return; }
    const exe = process.env.APPIMAGE || process.execPath; // AppImage path survives updates of the mount point
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, [
      '[Desktop Entry]', 'Type=Application', 'Name=Sticky Sketch Book',
      `Exec="${exe}" --hidden`, 'X-GNOME-Autostart-enabled=true', '',
    ].join('\n'), 'utf8');
  } catch (e) {
    /* best effort */
  }
}

function applyLoginItem() {
  if (!app.isPackaged) return; // only meaningful for the installed app
  // at login start quietly in the tray instead of popping the pad open
  if (IS_LINUX) applyLinuxAutostart(!!settings().startWithWindows);
  else app.setLoginItemSettings({ openAtLogin: !!settings().startWithWindows, args: ['--hidden'] });
}

function buildTrayMenu() {
  const s = settings();
  // Linux tray menus (AppIndicator) can't show shortcut hints and log GTK errors for them
  const hint = (on, key) => (on && !IS_LINUX ? key : undefined);
  return Menu.buildFromTemplate([
    { label: 'Open task pad', accelerator: hint(s.hotkeyEnabled, s.hotkey), click: () => showPad() },
    { label: 'Quick add a task', accelerator: hint(s.quickAddEnabled, s.quickAddHotkey), click: () => showQuick() },
    { label: 'Settings', click: () => showPad({ openSettings: true }) },
    { type: 'separator' },
    {
      label: LOGIN_LABEL, type: 'checkbox', checked: !!s.startWithWindows, enabled: app.isPackaged,
      click: (item) => { s.startWithWindows = item.checked; store.save(); applyLoginItem(); refreshTrayMenu(); broadcastData(); },
    },
    { label: 'Open data folder', click: () => shell.openPath(store.dir) },
    { type: 'separator' },
    { label: 'Quit', click: () => { app.isQuitting = true; app.quit(); } },
  ]);
}

function createTray() {
  tray = new Tray(makeIcon(32));
  tray.on('click', () => { if (settings().trayClick === 'single') togglePad(); });
  tray.on('double-click', () => { if (settings().trayClick === 'double') togglePad(); });
  tray.on('right-click', () => tray.popUpContextMenu(buildTrayMenu()));
  refreshTrayMenu();
  updateTray();
}

// Most Linux desktops (AppIndicator) never send tray clicks: they only show a
// menu attached with setContextMenu, so keep one attached there.
function refreshTrayMenu() {
  if (IS_LINUX && tray) tray.setContextMenu(buildTrayMenu());
}

function broadcastData() {
  if (padWin && !padWin.isDestroyed()) padWin.webContents.send('data:changed', store.data);
}

function applySettings() {
  const res = registerHotkeys();
  applyLoginItem();
  refreshTrayMenu(); // shortcut labels may have changed
  sendPeekConfig();
  showPeek();
  if (padWin && padWin.isVisible()) {
    padWin.setBounds(padBounds());
    padWin.setOpacity(settings().opacity);
  }
  return res;
}

// ---------- reminders ----------
function checkReminders() {
  const now = new Date();
  let changed = false;
  for (const nb of store.data.notebooks) {
    for (const t of nb.tasks) {
      if (t.status === 'open' && t.remindAt && !t.reminded && new Date(t.remindAt) <= now) {
        t.reminded = true;
        changed = true;
        if (Notification.isSupported()) {
          const n = new Notification({ title: 'Task reminder', body: t.text, silent: false });
          n.on('click', () => showPad());
          n.show();
        }
      }
    }
  }
  if (changed) { store.save(); broadcastData(); }
}

// ---------- IPC ----------
ipcMain.handle('data:get', () => store.data);
ipcMain.handle('data:save', (_e, data) => {
  store.save(data);
  updateTray();
  return true;
});
ipcMain.handle('settings:apply', (_e, data) => {
  store.save(data);
  updateTray();
  return applySettings();
});
ipcMain.handle('hotkeys:suspend', (_e, on) => {
  hotkeysSuspended = !!on;
  return registerHotkeys();
});
ipcMain.handle('pad:hide', () => hidePad());
ipcMain.handle('pad:bounds', () => padWin.getBounds());
// live resize while the corner grip is dragged (saved by settings:apply when the drag ends)
ipcMain.handle('pad:resize-live', (_e, { width, height }) => {
  const s = settings();
  s.width = width;
  s.height = height;
  padWin.setBounds(padBounds());
  return { width: s.width, height: s.height };
});
ipcMain.handle('pad:pin', (_e, on) => { pinned = !!on; return pinned; });
ipcMain.handle('peek:open', () => showPad());
ipcMain.handle('quick:add', (_e, text) => {
  if (quickWin) quickWin.hide();
  if (text && text.trim()) padWin.webContents.send('pad:quick-add', text.trim());
});
ipcMain.handle('quick:close', () => { if (quickWin) quickWin.hide(); });
ipcMain.handle('app:open-data-folder', () => shell.openPath(store.dir));
ipcMain.handle('app:backup-now', () => {
  const target = path.join(store.backupDir, `notebook-manual-${Date.now()}.json`);
  fs.copyFileSync(store.file, target);
  return target;
});
ipcMain.handle('app:export', async (_e, { name, content }) => {
  pinned = true; // keep the pad open while the save dialog has focus
  const res = await dialog.showSaveDialog(padWin, {
    defaultPath: path.join(app.getPath('documents'), name),
    filters: [{ name: 'Markdown', extensions: ['md'] }],
  });
  pinned = false;
  if (res.canceled || !res.filePath) return null;
  fs.writeFileSync(res.filePath, content, 'utf8');
  return res.filePath;
});
ipcMain.handle('app:info', () => ({ packaged: app.isPackaged, dataDir: store.dir }));
ipcMain.handle('app:quit', () => { app.isQuitting = true; app.quit(); });

// ---------- lifecycle ----------
// Launching the app again talks to the running copy. `--toggle` and `--quick-add`
// let a desktop keyboard shortcut drive it where global hotkeys don't reach (Wayland).
app.on('second-instance', (_e, argv) => {
  if (!padWin) return;
  if (argv.includes('--toggle')) togglePad();
  else if (argv.includes('--quick-add')) showQuick();
  else showPad();
});

app.whenReady().then(() => {
  store = new Store(app.getPath('userData'));
  createPad();
  createTray();
  registerHotkeys();
  applyLoginItem();
  showPeek();
  setInterval(checkReminders, 30 * 1000);
  setInterval(updateTray, 10 * 60 * 1000); // catch the day changing
  screen.on('display-metrics-changed', () => showPeek());
  // First launch from a terminal / shortcut: show the pad once so the user sees it.
  if (process.argv.includes('--quick-add')) padWin.once('ready-to-show', () => showQuick());
  else if (!process.argv.includes('--hidden')) padWin.once('ready-to-show', () => showPad());
});

// Any real quit (menu, logout/shutdown, SIGTERM) must let the windows close;
// only the window's own close button is turned into "hide".
app.on('before-quit', () => { app.isQuitting = true; });
app.on('window-all-closed', (e) => e.preventDefault());
app.on('will-quit', () => globalShortcut.unregisterAll());
