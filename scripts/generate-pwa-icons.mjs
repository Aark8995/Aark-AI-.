import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const crcVal = crc32(Buffer.concat([typeBuf, data]));
  crcBuf.writeUInt32BE(crcVal, 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function renderAarkIconPng(size, maskable = false) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  const bg = [20, 39, 43, 255];      // #14272b
  const yellowL = [245, 193, 32, 255]; // #f5c120
  const yellowR = [234, 179, 8, 255];  // #eab308
  const eyeL = [216, 243, 255, 255];   // #d8f3ff
  const eyeR = [186, 230, 253, 255];   // #bae6fd
  const mouth = [20, 39, 43, 255];

  const pad = maskable ? 0.16 : 0.04;
  const scale = 1 - pad * 2;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter none
    const ny = (y / size - pad) / scale;

    for (let x = 0; x < size; x++) {
      const nx = (x / size - pad) / scale;
      let color = bg;

      // Trapezoid head: top y=0.26 x=[0.30..0.70], bottom y=0.72 x=[0.20..0.80]
      if (ny >= 0.26 && ny <= 0.72) {
        const t = (ny - 0.26) / (0.72 - 0.26);
        const left = 0.30 - 0.10 * t;
        const right = 0.70 + 0.10 * t;
        if (nx >= left && nx <= right) {
          color = nx < 0.5 ? yellowL : yellowR;
          // Eyes
          if (ny >= 0.45 && ny <= 0.53) {
            if (nx >= 0.33 && nx <= 0.45) color = eyeL;
            if (nx >= 0.55 && nx <= 0.67) color = eyeR;
          }
          // Mouth
          if (ny >= 0.60 && ny <= 0.635 && nx >= 0.435 && nx <= 0.565) {
            color = mouth;
          }
        }
      }

      const px = rowStart + 1 + x * 4;
      raw[px] = color[0];
      raw[px + 1] = color[1];
      raw[px + 2] = color[2];
      raw[px + 3] = color[3];
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = zlib.deflateSync(raw, { level: 9 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), renderAarkIconPng(180, false));
fs.writeFileSync(path.join(outDir, 'pwa-192x192.png'), renderAarkIconPng(192, false));
fs.writeFileSync(path.join(outDir, 'pwa-512x512.png'), renderAarkIconPng(512, false));
fs.writeFileSync(path.join(outDir, 'pwa-maskable-512x512.png'), renderAarkIconPng(512, true));
console.log('Generated AARK AI PWA PNG icons in public/');
