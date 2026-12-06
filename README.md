# Sticky Sketch Book

A handwritten-notebook to-do pad for **Windows and Linux**. It lives in your system tray and slides in from the edge of the screen when you press a shortcut, so your tasks are always one keypress away.

<p align="center">
  <img src="docs/screenshots/daily-page.png" width="300" alt="Daily page with the 'still pending' sticky note">
  &nbsp;
  <img src="docs/screenshots/running-list.png" width="300" alt="Running list notebook on a torn yellow sheet">
</p>
<p align="center">
  <img src="docs/screenshots/calendar-index.png" width="300" alt="Calendar index of all pages">
  &nbsp;
  <img src="docs/screenshots/settings.png" width="300" alt="Settings page">
</p>

## Features

- **Looks like real paper**: handwriting fonts, ruled or legal paper, spiral, torn, perforated or taped pages, and scribbled-out tasks.
- **Always one keypress away**: `Ctrl + Alt + N` shows or hides the pad. `Ctrl + Alt + Space` adds a task without opening it.
- **Nothing gets forgotten**: unfinished tasks from earlier days show up on a yellow "Still pending" sticky note.
- **Two kinds of notebook**: day-by-day pages, or one long running list.
- **Reminders**: get a desktop notification at the time you set.
- **Works offline and keeps your data on your PC**: no account, no internet needed. See [Privacy and security](#privacy-and-security).

---

## Install (Windows 10 / 11)

1. Go to the [**Releases**](../../releases/latest) page of this repository.
2. Download **`Sticky-Sketch-Book-Setup-0.1.0.exe`**.
3. Double-click the file to run it.
4. Windows may show a blue **"Windows protected your PC"** box. This happens because the app is new and not signed with a paid code-signing certificate, not because anything is wrong with it. Click **More info**, then **Run anyway**.
5. Choose where to install it (the default is fine) and click **Install**. No administrator password is needed: it installs just for your user account.
6. The pad opens once. After that it hides in the **system tray** (the little notepad icon near the clock). Click the `^` arrow next to the clock if you don't see it.

To start it automatically when Windows starts: right-click the tray icon and tick **Start with Windows**.

To uninstall: open **Windows Settings → Apps → Installed apps**, find **Sticky Sketch Book**, and click **Uninstall**.

---

## Install (Linux)

Works on 64-bit (x86_64) Linux. Two downloads are on the [**Releases**](../../releases/latest) page. Pick one:

| File | Best for |
|---|---|
| `Sticky-Sketch-Book-0.1.0-amd64.deb` | Ubuntu, Debian, Linux Mint, Pop!_OS, Zorin, elementary OS |
| `Sticky-Sketch-Book-0.1.0-x86_64.AppImage` | Any other Linux (Fedora, Arch, openSUSE…). One file, nothing to install |

### Ubuntu / Debian / Mint (.deb)

Open a terminal in the folder where you downloaded it and run:

```bash
sudo apt install ./Sticky-Sketch-Book-0.1.0-amd64.deb
```

`apt` installs everything the app needs automatically. Then open **Sticky Sketch Book** from your app menu, or type `sticky-sketch-book` in a terminal.

To uninstall: `sudo apt remove sticky-sketch-book`

### Any Linux (AppImage)

```bash
chmod +x Sticky-Sketch-Book-0.1.0-x86_64.AppImage
./Sticky-Sketch-Book-0.1.0-x86_64.AppImage
```

If you get **"AppImages require FUSE to run"**, install FUSE 2 once:

| Distro | Command |
|---|---|
| Ubuntu 24.04 and newer | `sudo apt install libfuse2t64` |
| Ubuntu 22.04, Debian, Mint | `sudo apt install libfuse2` |
| Fedora | `sudo dnf install fuse-libs` |
| Arch | `sudo pacman -S fuse2` |

To uninstall: just delete the file.

### Linux notes

- **Tray icon:** on most Linux desktops, clicking the tray icon opens a menu. Choose **Open task pad** at the top. On **GNOME (standard Ubuntu, Fedora)** tray icons need the *AppIndicator* extension. Ubuntu has it already. On Fedora, install "AppIndicator and KStatusNotifierItem Support" from Extension Manager.
- **Start automatically:** tick **Start on login** in the tray menu or in Settings.
- **Shortcut keys on Wayland:** most new desktops (Ubuntu 22.04+, Fedora) use Wayland, which may block apps from catching `Ctrl + Alt + N` while you're in another app. If the shortcut doesn't work, add it in your desktop settings instead (on Ubuntu: **Settings → Keyboard → View and Customize Shortcuts → Custom Shortcuts → +**):

  | Name | Command | Shortcut |
  |---|---|---|
  | Sticky Sketch Book | `sticky-sketch-book --toggle` | `Ctrl + Alt + N` |
  | Sticky Sketch Book quick add | `sticky-sketch-book --quick-add` | `Ctrl + Alt + Space` |

  With the AppImage, use the full path to the file instead of `sticky-sketch-book`.
- **Desktops without a compositor** (rare, e.g. Xfce with compositing turned off) may show the area around the page as a black box instead of see-through.

---

## Run it from source (Windows or Linux)

You need [Node.js](https://nodejs.org/) (version 20 or newer) and [Git](https://git-scm.com/).

```bash
git clone https://github.com/Vishal-Autade185/sticky-sketch-book.git
cd sticky-sketch-book
npm install
npm start
```

### Build your own installer

| Command | Run it on | Makes (in the `dist` folder) |
|---|---|---|
| `npm run dist` | Windows | `Sticky Sketch Book Setup 0.1.0.exe` |
| `npm run dist:linux` | Linux (or WSL) | `.AppImage` and `.deb` |

---

## Where your notes are saved

| System | Folder |
|---|---|
| Windows | `%APPDATA%\Sticky Sketch Book\` |
| Linux | `~/.config/Sticky Sketch Book/` |

The notes are in `notebook.json`, with daily backups in `backups/`. Right-click the tray icon → **Open data folder** to go there. Uninstalling the app does **not** delete your notes. Delete this folder too if you want them gone.

---

## How to use it

### Opening and closing

| How | Default |
|---|---|
| Show / hide the pad | `Ctrl + Alt + N` |
| Quick-add one task without opening the pad | `Ctrl + Alt + Space` |
| Tray icon | single click (can be changed to double click) |
| Edge peek tab | off by default. Turn it on in Settings |
| Hide | `Esc`, the ✕ button, or click on another app (the pin button keeps it open) |

Right-click the tray icon (on Linux: click it) for: **Settings**, **Start with Windows** / **Start on login**, **Open data folder**, **Quit**.

### Writing tasks

- Type and press **Enter** to add a task (or just click somewhere else on the page).
- Click the **circle**, or **drag across the words from left to right**, to scratch a task out. Drag right to left to undo it.
- **Click a task** to open its details: description, ★ important, reminder time, move to another day, drop, or erase.
- Hover over a task for quick buttons: ★ important, → bring forward, ⊘ drop, ✕ erase.
- The **Still pending** sticky note lists unfinished tasks from earlier pages. You can tick them off, bring them to today, or drop them.
- The **tabs on the side** switch notebooks. **+** adds a new notebook.

### Two kinds of notebook (change any time in Settings)

- **Day-wise pages**: one page per date. You can plan future days.
- **Running notepad**: no dates, just keep writing. A full page (14 lines by default) starts a new one. *fresh page ↷* copies unfinished tasks onto a clean page.

### Look, size and position

- **Page shape** (Settings → Look): spiral pad, torn sheet, perforated or taped note.
- **Size**: Small / Medium / Large, the width and height sliders, or drag the ◢ corner of the page.
- **Placement**: *Docked* sticks to a side of the screen. *Free* lets you drag it anywhere and remembers where you put it.

### Keyboard shortcuts

| Keys | Action |
|---|---|
| `Ctrl + Z` | Undo |
| `Alt + ←` / `Alt + →` or `PgUp` / `PgDn` | Turn pages |
| `Home` | Go to the current page |
| `Ctrl + F` | Search |
| `Ctrl + I` | Calendar / page index |
| `Ctrl + N` | New task |
| `Ctrl + 1` … `9` | Switch notebook |

---

## Privacy and security

Sticky Sketch Book is built to keep your tasks private and on your own computer:

- **No internet connection.** The app has no code that sends or downloads anything. It works with Wi-Fi off. Fonts are bundled inside the app.
- **No account, no tracking.** No sign-up, no login, no analytics and no ads.
- **Your data stays on your PC.** Tasks are saved in one file, `notebook.json` (see [Where your notes are saved](#where-your-notes-are-saved)).
- **Locked-down windows.** The pages run in Electron's sandbox with context isolation turned on and Node.js access turned off. A strict Content-Security-Policy only allows the app's own files to load.
- **No admin rights on Windows.** It installs only for your user account. (On Linux the `.deb` needs `sudo` to install, like any package. The AppImage needs nothing.)
- **Open source.** All the code is in this repository, so anyone can check what it does.

Good to know:

- The notes file is **not encrypted**. Anyone who can sign in to your user account can open it. Don't store passwords or other secrets in it.
- The downloads are **not code-signed** yet, which is why Windows SmartScreen shows a warning the first time (see step 4 above). Only download them from this repository's Releases page.

### Backups and export

A backup is made automatically every day in the `backups` folder next to your notes, and the last 30 are kept. You can also go to **Settings → Export** to save a notebook as a Markdown file.

---

## For developers

| Path | What it is |
|---|---|
| `src/main.js` | Tray, shortcuts, windows, reminders, saving |
| `src/store.js` | Data file, defaults, backups |
| `src/preload.js` | The small, safe bridge between the page and the app |
| `src/renderer/` | The notebook page (`index.html`, `style.css`, `app.js`), the edge tab (`peek.html`) and the quick-add strip (`quick.html`) |
| `dev/` | Browser preview with sample data, and the screenshot script |

- Browser preview: `node dev/serve.js`, then open http://127.0.0.1:5178/dev/preview.html
- Update the README screenshots: `npx electron dev/screenshots.js`

## License

[MIT](LICENSE)
