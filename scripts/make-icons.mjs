// Draws the Specter ghost toolbar icons (16, 32, 48, 96, 128 px) into apps/extension/public/icon/.
// No dependencies: the shape is rasterized with 4x4 supersampling and written as PNG with node:zlib.
// Run: node scripts/make-icons.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../apps/extension/public/icon');
const SIZES = [16, 32, 48, 96, 128];

// Design tokens (packages/core/src/tokens.ts): --surface tile, --ghost body, --bg eyes.
const TILE = [0x19, 0x1c, 0x2b];
const GHOST = [0xc7, 0xa7, 0xff];
const EYES = [0x0d, 0x10, 0x1b];

/** Rounded-square tile, in unit coordinates. */
function inTile(x, y) {
  const r = 0.22;
  const cx = Math.min(Math.max(x, r), 1 - r);
  const cy = Math.min(Math.max(y, r), 1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

// Ghost: round head, straight sides, a hem of three soft scallops.
const LEFT = 0.24;
const RIGHT = 0.76;
const HEAD_Y = 0.43;
const HEAD_R = (RIGHT - LEFT) / 2;
const HEM = 0.79;
const SCALLOP = 0.07;

function hemAt(x) {
  const t = ((x - LEFT) / (RIGHT - LEFT)) * 3;
  const local = t - Math.floor(t);
  return HEM + SCALLOP * Math.sin(Math.PI * local);
}

function inGhost(x, y) {
  if ((x - 0.5) ** 2 + (y - HEAD_Y) ** 2 <= HEAD_R * HEAD_R && y <= HEAD_Y) return true;
  return x >= LEFT && x <= RIGHT && y >= HEAD_Y && y <= hemAt(x);
}

function inEye(x, y, size) {
  // Eyes grow a little at small sizes so they survive at 16 px.
  const r = size <= 16 ? 0.065 : 0.05;
  return (x - 0.41) ** 2 + (y - 0.46) ** 2 <= r * r || (x - 0.59) ** 2 + (y - 0.46) ** 2 <= r * r;
}

function render(size) {
  const px = Buffer.alloc(size * size * 4);
  const S = 4;
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < S; sy++) {
        for (let sx = 0; sx < S; sx++) {
          const x = (i + (sx + 0.5) / S) / size;
          const y = (j + (sy + 0.5) / S) / size;
          if (!inTile(x, y)) continue;
          const c = inGhost(x, y) ? (inEye(x, y, size) ? EYES : GHOST) : TILE;
          r += c[0];
          g += c[1];
          b += c[2];
          a += 1;
        }
      }
      const o = (j * size + i) * 4;
      if (a > 0) {
        px[o] = Math.round(r / a);
        px[o + 1] = Math.round(g / a);
        px[o + 2] = Math.round(b / a);
      }
      px[o + 3] = Math.round((a / (S * S)) * 255);
    }
  }
  return px;
}

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function png(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const rows = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) rgba.copy(rows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync(OUT, { recursive: true });
for (const size of SIZES) {
  writeFileSync(resolve(OUT, `${size}.png`), png(size, render(size)));
  console.log(`icon/${size}.png`);
}
