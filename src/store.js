// Local storage: one JSON file in the user's app-data folder, plus daily backups.
const fs = require('fs');
const path = require('path');

const DEFAULT_SETTINGS = {
  // Opening
  hotkeyEnabled: true,
  hotkey: 'Ctrl+Alt+N',
  quickAddEnabled: true,
  quickAddHotkey: 'Ctrl+Alt+Space',
  trayClick: 'single', // 'single' | 'double'
  edgePeek: false,
  edgePeekDelay: 500, // ms of hovering before it opens
  edgePeekRequireCtrl: false,
  hideOnBlur: true,
  // Placement
  position: 'docked', // 'docked' (snaps to a screen edge) | 'free' (drag it anywhere)
  freeX: null,
  freeY: null,
  side: 'right', // 'right' | 'left'
  vertical: 'bottom', // 'top' | 'center' | 'bottom'
  width: 400,
  height: 640,
  opacity: 1,
  // Behaviour
  startWithWindows: false,
  sounds: true,
  autoShowPending: true,
  addOnClickAway: true, // clicking elsewhere on the page adds the typed task (Enter always works) // expand the pending sticky note on the first open of a day
};

const DEFAULT_THEME = {
  shape: 'spiral', // 'spiral' | 'torn' | 'perforated' | 'taped'
  paper: 'cream',
  style: 'ruled',
  font: 'Caveat',
  ink: '#1d3a8a',
  pencil: '#4a4a4a',
};

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function newNotebook(name, mode, theme) {
  return {
    id: uid(),
    name,
    mode, // 'daily' | 'running'
    theme: { ...DEFAULT_THEME, ...(theme || {}) },
    linesPerPage: 14,
    marginDates: true,
    carryOver: 'sticky', // 'sticky' (show on the pending note) | 'auto' (move into today automatically)
    tasks: [],
  };
}

function defaultData() {
  const daily = newNotebook('Daily', 'daily');
  const running = newNotebook('List', 'running', { paper: 'yellow', style: 'legal', font: 'Patrick Hand' });
  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS },
    activeNotebookId: daily.id,
    notebooks: [daily, running],
    meta: { lastPendingShownDay: null },
  };
}

class Store {
  constructor(dir) {
    this.dir = dir;
    this.file = path.join(dir, 'notebook.json');
    this.backupDir = path.join(dir, 'backups');
    fs.mkdirSync(this.backupDir, { recursive: true });
    this.data = this.load();
    this.backup();
  }

  load() {
    try {
      const raw = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      const saved = raw.settings && typeof raw.settings === 'object' && !Array.isArray(raw.settings) ? raw.settings : {};
      raw.settings = { ...DEFAULT_SETTINGS, ...saved };
      for (const k of ['width', 'height', 'opacity', 'edgePeekDelay']) {
        if (!Number.isFinite(raw.settings[k])) raw.settings[k] = DEFAULT_SETTINGS[k];
      }
      raw.meta = raw.meta || { lastPendingShownDay: null };
      if (!Array.isArray(raw.notebooks) || raw.notebooks.length === 0) raw.notebooks = defaultData().notebooks;
      raw.notebooks.forEach((nb) => {
        nb.theme = { ...DEFAULT_THEME, ...(nb.theme || {}) };
        nb.tasks = nb.tasks || [];
      });
      if (!raw.notebooks.find((n) => n.id === raw.activeNotebookId)) raw.activeNotebookId = raw.notebooks[0].id;
      return raw;
    } catch (e) {
      if (fs.existsSync(this.file)) {
        // Keep the unreadable file instead of overwriting it silently.
        fs.copyFileSync(this.file, this.file + '.broken-' + Date.now());
      }
      const d = defaultData();
      this.data = d;
      this.save();
      return d;
    }
  }

  save(data) {
    if (data) this.data = data;
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.data, null, 1), 'utf8');
    fs.renameSync(tmp, this.file);
  }

  backup() {
    try {
      const d = new Date();
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const target = path.join(this.backupDir, `notebook-${key}.json`);
      if (!fs.existsSync(target) && fs.existsSync(this.file)) fs.copyFileSync(this.file, target);
      const files = fs.readdirSync(this.backupDir).filter((f) => f.startsWith('notebook-')).sort();
      while (files.length > 30) fs.unlinkSync(path.join(this.backupDir, files.shift()));
    } catch (e) {
      /* backups are best effort */
    }
  }
}

module.exports = { Store, DEFAULT_SETTINGS, DEFAULT_THEME, newNotebook, uid };
