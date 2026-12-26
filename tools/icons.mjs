// Minimalist precision clock-dial & 5-field cron tick icon (zero external deps).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function lerp(a, b, t) {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function blend(bg, fg, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  return [
    Math.round(lerp(bg[0], fg[0], a)),
    Math.round(lerp(bg[1], fg[1], a)),
    Math.round(lerp(bg[2], fg[2], a))
  ];
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const lenSq = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

const BG = [0x34, 0x57, 0x47];      // Deep forest green
const INK = [0xf5, 0xf3, 0xec];     // Warm paper
const SOFT = [0x8c, 0xb3, 0x9c];    // Muted sage tick accent

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const cx = n * 0.5;
  const cy = n * 0.43;
  const r = n * 0.27;
  const ringW = n * 0.042;
  const aa = Math.max(0.9, n * 0.008);

  // Five-dot cron cadence bar below the dial
  const barY = n * 0.80;
  const barGap = n * 0.115;
  const dotR = n * 0.036;

  for (let y = 0; y < n; y++) {
    const rowOff = y * (n * 3 + 1);
    data[rowOff] = 0;
    for (let x = 0; x < n; x++) {
      const px = x + 0.5, py = y + 0.5;
      let col = BG;

      // Clock dial outer ring
      const dRing = Math.abs(Math.hypot(px - cx, py - cy) - r) - ringW * 0.5;
      if (dRing < aa) col = blend(col, INK, 1 - (dRing + aa) / (2 * aa));

      // Clock hands (pointing cleanly to 9:00 / 12:00 precision angle)
      const dHour = distToSegment(px, py, cx, cy, cx - r * 0.48, cy) - ringW * 0.46;
      if (dHour < aa) col = blend(col, INK, 1 - (dHour + aa) / (2 * aa));

      const dMin = distToSegment(px, py, cx, cy, cx, cy - r * 0.66) - ringW * 0.46;
      if (dMin < aa) col = blend(col, INK, 1 - (dMin + aa) / (2 * aa));

      // Center pivot dot
      const dPivot = Math.hypot(px - cx, py - cy) - n * 0.034;
      if (dPivot < aa) col = blend(col, INK, 1 - (dPivot + aa) / (2 * aa));

      // 5 field indicator dots (min, hr, dom, mo, dow) with active sage accents
      for (let i = 0; i < 5; i++) {
        const dx = cx + (i - 2) * barGap;
        const dDot = Math.hypot(px - dx, py - barY) - dotR;
        if (dDot < aa) {
          const dotColor = (i === 0 || i === 1 || i === 4) ? INK : SOFT;
          col = blend(col, dotColor, 1 - (dDot + aa) / (2 * aa));
        }
      }

      const off = rowOff + 1 + x * 3;
      data[off] = col[0];
      data[off + 1] = col[1];
      data[off + 2] = col[2];
    }
  }

  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated icons: 180, 192, 512');
