// Draws the tray icon in code (a tiny yellow notepad), so no image files are needed.
const { nativeImage } = require('electron');

function makeIcon(size = 32, badge = false) {
  const buf = Buffer.alloc(size * size * 4);
  const s = size / 32;
  const set = (x, y, [r, g, b, a = 255]) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    // nativeImage bitmaps are BGRA
    buf[i] = b; buf[i + 1] = g; buf[i + 2] = r; buf[i + 3] = a;
  };
  const rect = (x0, y0, x1, y1, c) => {
    for (let y = Math.round(y0 * s); y < Math.round(y1 * s); y++)
      for (let x = Math.round(x0 * s); x < Math.round(x1 * s); x++) set(x, y, c);
  };
  // page with dark outline
  rect(5, 5, 27, 31, [60, 50, 30]);
  rect(6, 6, 26, 30, [255, 236, 140]);
  // ruled lines
  for (let ly = 12; ly < 29; ly += 4) rect(7, ly, 25, ly + 1, [90, 130, 210]);
  // red margin
  rect(10, 6, 11, 30, [220, 70, 70]);
  // spiral rings on top
  for (let rx = 8; rx < 26; rx += 5) rect(rx, 2, rx + 2, 8, [80, 80, 90]);
  // a pencil strike over one line
  rect(12, 15, 24, 16, [40, 40, 40]);
  if (badge) {
    const cx = 25 * s, cy = 7 * s, r = 6 * s;
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++)
        if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) set(x, y, [225, 40, 40]);
  }
  return nativeImage.createFromBitmap(buf, { width: size, height: size });
}

module.exports = { makeIcon };
