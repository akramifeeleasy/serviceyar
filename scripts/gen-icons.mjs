// ساخت آیکون‌های اپ (PNG) بدون کتابخانه خارجی: پس‌زمینه آبی گرادیان + دفترچه یادداشت و آچار
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePNG(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function roundRectContains(u, v, x0, y0, x1, y1, r) {
  if (u < x0 || u > x1 || v < y0 || v > y1) return false;
  const cx = Math.max(x0 + r, Math.min(x1 - r, u));
  const cy = Math.max(y0 + r, Math.min(y1 - r, v));
  return Math.hypot(u - cx, v - cy) <= r;
}
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function inSymbol(u, v) {
  // دفترچه یادداشت: قاب گرد
  const outer = roundRectContains(u, v, 0.16, 0.18, 0.60, 0.82, 0.07);
  const inner = roundRectContains(u, v, 0.16 + 0.045, 0.18 + 0.045, 0.60 - 0.045, 0.82 - 0.045, 0.07);
  if (outer && !inner) return true;
  // خطوط داخل دفترچه
  for (const yc of [0.32, 0.46, 0.60]) {
    if (Math.abs(v - yc) < 0.016 && u >= 0.22 && u <= 0.54) return true;
  }
  // آچار: دسته
  if (segDist(u, v, 0.60, 0.78, 0.78, 0.60) < 0.040) return true;
  // آچار: سر (دایره)
  if (Math.hypot(u - 0.80, v - 0.58) <= 0.12) return true;
  // آچار: شکاف سر (بریدگی)
  if (Math.hypot(u - 0.80, v - 0.58) <= 0.07) return false;
  return false;
}

function render(size, opts) {
  const { transparent, round } = opts;
  const buf = Buffer.alloc(size * size * 4);
  const S = size;
  const r = S * 0.22;
  const samples = 3;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      // ماسک گوشه‌ها
      let maskInside = true;
      if (!transparent) {
        if (round) {
          maskInside = Math.hypot(x - S / 2, y - S / 2) <= S / 2 - 0.5;
        } else {
          const cx = Math.max(r, Math.min(S - r, x));
          const cy = Math.max(r, Math.min(S - r, y));
          maskInside = Math.hypot(x - cx, y - cy) <= r;
        }
      }
      // گرادیان آبی
      const t = (x + y) / (2 * S);
      const gR = Math.round(37 + (30 - 37) * t);
      const gG = Math.round(99 + (64 - 99) * t);
      const gB = Math.round(235 + (175 - 235) * t);
      // نمونه‌برداری برای anti-alias نماد
      let symHits = 0;
      const total = samples * samples;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const uu = (x + (sx + 0.5) / samples) / S;
          const vv = (y + (sy + 0.5) / samples) / S;
          if (inSymbol(uu, vv)) symHits++;
        }
      }
      const cov = symHits / total;
      let R = gR, G = gG, B = gB, A = 0;
      if (transparent) {
        if (cov > 0) {
          R = G = B = 255;
          A = Math.round(255 * cov);
        }
      } else {
        if (!maskInside) {
          A = 0;
        } else {
          A = 255;
          if (cov > 0) {
            R = Math.round(gR * (1 - cov) + 255 * cov);
            G = Math.round(gG * (1 - cov) + 255 * cov);
            B = Math.round(gB * (1 - cov) + 255 * cov);
          }
        }
      }
      const i = (y * S + x) * 4;
      buf[i] = R;
      buf[i + 1] = G;
      buf[i + 2] = B;
      buf[i + 3] = A;
    }
  }
  return encodePNG(S, S, buf);
}

const res = 'android/app/src/main/res';
const legacy = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
const fg = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 };
for (const [d, s] of Object.entries(legacy)) {
  fs.writeFileSync(path.join(res, `mipmap-${d}`, 'ic_launcher.png'), render(s, { transparent: false, round: false }));
  fs.writeFileSync(path.join(res, `mipmap-${d}`, 'ic_launcher_round.png'), render(s, { transparent: false, round: true }));
}
for (const [d, s] of Object.entries(fg)) {
  fs.writeFileSync(path.join(res, `mipmap-${d}`, 'ic_launcher_foreground.png'), render(s, { transparent: true, round: false }));
}
fs.writeFileSync(
  path.join(res, 'values', 'ic_launcher_background.xml'),
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#2563EB</color>\n</resources>\n`,
);
fs.writeFileSync(path.join(process.cwd(), 'icon-512.png'), render(512, { transparent: false, round: false }));
console.log('icons generated');
