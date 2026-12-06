// Generates build/icon.png (256x256) for the installer: a yellow spiral notepad with a pencil strike.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const S = 256;
const px = Buffer.alloc(S * S * 4); // RGBA
const blend = (x, y, [r, g, b, a = 255]) => {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= S || y >= S) return;
  const i = (y * S + x) * 4, al = a / 255, inv = 1 - al;
  px[i] = r * al + px[i] * inv; px[i + 1] = g * al + px[i + 1] * inv; px[i + 2] = b * al + px[i + 2] * inv;
  px[i + 3] = Math.min(255, a + px[i + 3] * inv);
};
const rrect = (x0, y0, x1, y1, rad, c) => {
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const dx = Math.max(x0 + rad - x, 0, x - (x1 - rad - 1)), dy = Math.max(y0 + rad - y, 0, y - (y1 - rad - 1));
    if (dx * dx + dy * dy <= rad * rad) blend(x, y, c);
  }
};
const line = (x0, y0, x1, y1, w, c) => {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
    for (let oy = -w; oy <= w; oy++) for (let ox = -w; ox <= w; ox++) if (ox * ox + oy * oy <= w * w) blend(x + ox, y + oy, c);
  }
};

rrect(40, 40, 222, 246, 14, [0, 0, 0, 60]);          // shadow
rrect(34, 32, 216, 238, 14, [255, 236, 140]);        // page
for (let y = 92; y < 230; y += 26) line(44, y, 206, y, 1, [110, 150, 215]); // rules
line(70, 34, 70, 236, 1.5, [220, 80, 80]);           // margin
for (let x = 52; x < 210; x += 26) {                 // spiral
  rrect(x + 2, 44, x + 16, 58, 7, [60, 60, 60]);
  rrect(x + 5, 12, x + 13, 52, 4, [150, 150, 160]);
}
// pencil strike over the first two lines of "writing"
line(84, 112, 190, 108, 4, [50, 50, 60]);
line(84, 138, 170, 138, 3, [29, 58, 138, 230]);
line(84, 164, 182, 164, 3, [29, 58, 138, 230]);
line(84, 190, 150, 190, 3, [29, 58, 138, 230]);
line(84, 86, 176, 86, 3, [29, 58, 138, 230]);

// encode PNG
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = crcTable[(c ^ v) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4); ihdr[8] = 8; ihdr[9] = 6;
const raw = Buffer.alloc(S * (S * 4 + 1));
for (let y = 0; y < S; y++) px.copy(raw, y * (S * 4 + 1) + 1, y * S * 4, (y + 1) * S * 4);
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
const out = path.join(__dirname, '..', 'build', 'icon.png');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, png);
console.log('wrote', out);
