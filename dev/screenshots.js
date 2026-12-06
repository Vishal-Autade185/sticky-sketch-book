// Dev-only: saves README screenshots of the pad (with the sample data from mock.js).
// Run: npx electron dev/screenshots.js
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');

const out = path.join(__dirname, '..', 'docs', 'screenshots');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

app.whenReady().then(async () => {
  fs.mkdirSync(out, { recursive: true });
  const win = new BrowserWindow({
    width: 470, height: 680, show: false, useContentSize: true, frame: false,
    webPreferences: { contextIsolation: false, sandbox: false },
  });
  await win.loadFile(path.join(__dirname, 'preview.html'));
  await wait(2500);

  const shots = [
    ['daily-page.png', ''],
    [null, "switchNotebook('nb2');"], // let the notebook-switch animation finish first
    ['running-list.png', "data.notebooks[1].theme.shape = 'torn'; applyTheme(); render();"],
    ['settings.png', "switchNotebook('nb1'); openSettings();"],
    ['calendar-index.png', 'closeOverlay(); openIndex();'],
  ];
  for (const [file, js] of shots) {
    if (js) await win.webContents.executeJavaScript(js);
    await wait(1800);
    if (!file) continue;
    const img = await win.webContents.capturePage();
    fs.writeFileSync(path.join(out, file), img.toPNG());
    console.log('saved', file);
  }
  app.quit();
});
