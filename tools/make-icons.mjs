// Draws the app icons (icon B: pen-sketch hatched bars on paper) as PNG files. Run: node tools/make-icons.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const NAVY = [0x1f, 0x3a, 0x68], PAPER = [0xf7, 0xf6, 0xf1];

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
};

function icon(S) {
  const px = Array.from({ length: S * S }, () => PAPER);
  const u = S / 100;
  const rect = (l, t, w, h, col) => {
    for (let y = Math.round(t * u); y < Math.round((t + h) * u); y++)
      for (let x = Math.round(l * u); x < Math.round((l + w) * u); x++) px[y * S + x] = col;
  };
  // icon B: pen sketch — three hatched day bars on paper with an axis, inside the 80 % safe zone (maskable)
  const STROKE = 2, PERIOD = 6, STRIPE = 2.6; // in 1/100 of the icon
  const bar = (l, t, w, h) => {
    for (let y = Math.round(t * u); y < Math.round((t + h) * u); y++)
      for (let x = Math.round(l * u); x < Math.round((l + w) * u); x++) {
        const ux = x / u, uy = y / u;
        const edge = ux < l + STROKE || ux >= l + w - STROKE || uy < t + STROKE || uy >= t + h - STROKE;
        const d = ((ux + uy) / Math.SQRT2) % PERIOD; // 45° hatching
        px[y * S + x] = edge || d < STRIPE ? NAVY : PAPER;
      }
  };
  bar(26, 30, 50, 10);
  bar(26, 46, 32, 10);
  bar(26, 62, 42, 10);
  rect(21, 24, 2.6, 54, NAVY); // axis
  const raw = Buffer.alloc(S * (S * 3 + 1));
  for (let y = 0; y < S; y++) {
    raw[y * (S * 3 + 1)] = 0;
    for (let x = 0; x < S; x++) px[y * S + x].forEach((v, i) => (raw[y * (S * 3 + 1) + 1 + x * 3 + i] = v));
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

mkdirSync('icons', { recursive: true });
for (const s of [192, 512]) writeFileSync(`icons/icon-${s}.png`, icon(s));
console.log('icons written');
