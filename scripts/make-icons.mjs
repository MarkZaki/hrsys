import fs from 'node:fs';
import path from 'node:path';
import { deflateSync } from 'node:zlib';

const out = path.resolve(import.meta.dirname, '../apps/desktop/build');
fs.mkdirSync(out, { recursive: true });
const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const name = Buffer.from(type); const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([name, data]))); return Buffer.concat([len, name, data, crc]); };
function png(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const scale = size / 256;
  const distance = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - ax - t * dx, y - ay - t * dy); };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let bg = 0, fg = 0;
    for (let sy = 0; sy < 3; sy++) for (let sx = 0; sx < 3; sx++) {
      const px = (x + (sx + .5) / 3) / scale, py = (y + (sy + .5) / 3) / scale;
      const cx = Math.max(62, Math.min(194, px)), cy = Math.max(62, Math.min(194, py));
      if ((px - cx) ** 2 + (py - cy) ** 2 <= 54 ** 2) bg++;
      if (distance(px, py, 61, 132, 105, 175) <= 11 || distance(px, py, 105, 175, 196, 79) <= 11) fg++;
    }
    const alpha = Math.round(bg / 9 * 255), check = Math.round(fg / 9 * 255), i = y * (size * 4 + 1) + 1 + x * 4;
    raw[i] = check ? 255 : 55; raw[i + 1] = check ? 255 : 48; raw[i + 2] = check ? 255 : 163; raw[i + 3] = check || alpha ? Math.max(check, alpha) : 0;
  }
  const header = Buffer.alloc(13); header.writeUInt32BE(size, 0); header.writeUInt32BE(size, 4); header[8] = 8; header[9] = 6;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const sizes = [16, 24, 32, 48, 64, 128, 256];
const images = sizes.map((size) => png(size));
fs.writeFileSync(path.join(out, 'tickin.png'), images.at(-1));
const directory = Buffer.alloc(6 + sizes.length * 16); directory.writeUInt16LE(1, 2); directory.writeUInt16LE(sizes.length, 4);
let offset = directory.length;
images.forEach((image, i) => { const at = 6 + i * 16; directory[at] = sizes[i] === 256 ? 0 : sizes[i]; directory[at + 1] = directory[at]; directory.writeUInt16LE(1, at + 4); directory.writeUInt16LE(32, at + 6); directory.writeUInt32LE(image.length, at + 8); directory.writeUInt32LE(offset, at + 12); offset += image.length; });
fs.writeFileSync(path.join(out, 'tickin.ico'), Buffer.concat([directory, ...images]));
const icnsKeys = new Map([[16, 'icp4'], [32, 'icp5'], [64, 'icp6'], [128, 'ic07'], [256, 'ic08']]);
const icnsChunks = sizes.filter((size) => icnsKeys.has(size)).map((size) => { const data = images[sizes.indexOf(size)]; const header = Buffer.alloc(8); header.write(icnsKeys.get(size)); header.writeUInt32BE(data.length + 8, 4); return Buffer.concat([header, data]); });
const icnsHead = Buffer.alloc(8); icnsHead.write('icns'); icnsHead.writeUInt32BE(8 + icnsChunks.reduce((sum, part) => sum + part.length, 0), 4);
fs.writeFileSync(path.join(out, 'tickin.icns'), Buffer.concat([icnsHead, ...icnsChunks]));
