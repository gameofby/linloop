const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const SIZE = 1024;

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const header = Buffer.from(type);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([header, data])));
  return Buffer.concat([len, header, data, crc]);
}

function inRoundRect(x, y, s, r) {
  const ix = Math.min(Math.max(x, r), s - 1 - r);
  const iy = Math.min(Math.max(y, r), s - 1 - r);
  if (x >= r && x < s - r) return y >= 0 && y < s;
  if (y >= r && y < s - r) return x >= 0 && x < s;
  const dx = x - ix;
  const dy = y - iy;
  return dx * dx + dy * dy <= r * r;
}

function inLetter(x, y, s) {
  const left = s * 0.32;
  const right = s * 0.7;
  const top = s * 0.26;
  const bottom = s * 0.74;
  const thick = s * 0.11;
  const inStem = x >= left && x <= left + thick && y >= top && y <= bottom;
  const inBase = x >= left && x <= right && y >= bottom - thick && y <= bottom;
  return inStem || inBase;
}

function writeIcon(filename, inset = 0) {
  // macOS Dock artwork occupies about 80% of its canvas. Keep the inset in
  // the asset so macOS scales the tile and its padding together at every size.
  const artworkSize = SIZE - inset * 2;
  const radius = artworkSize * (220 / SIZE);
  const raw = Buffer.alloc((SIZE * 4 + 1) * SIZE);
  for (let y = 0; y < SIZE; y++) {
    const row = y * (SIZE * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < SIZE; x++) {
      const i = row + 1 + x * 4;
      const artworkX = x - inset;
      const artworkY = y - inset;
      if (!inRoundRect(artworkX, artworkY, artworkSize, radius)) continue;
      if (inLetter(artworkX, artworkY, artworkSize)) {
        raw[i] = 245;
        raw[i + 1] = 245;
        raw[i + 2] = 247;
        raw[i + 3] = 255;
      } else {
        raw[i] = 28;
        raw[i + 1] = 28;
        raw[i + 2] = 30;
        raw[i + 3] = 255;
      }
    }
  }

  writePng(path.join(__dirname, "../build", filename), SIZE, raw);
}

function writePng(out, size, raw) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);

  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, png);
  console.log("wrote", out);
}

function writeMenuIcon(scale) {
  const size = 16 * scale;
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  const samples = 8;
  const grid = size * samples;
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const inStem = column >= 5 * scale && column < 7 * scale;
      const inBase = row >= 10 * scale && column < 12 * scale && column >= 5 * scale;
      if (row >= 4 * scale && row < 12 * scale && (inStem || inBase)) continue;
      let coverage = 0;
      for (let sampleY = row * samples; sampleY < (row + 1) * samples; sampleY++) {
        for (let sampleX = column * samples; sampleX < (column + 1) * samples; sampleX++) {
          if (inRoundRect(sampleX, sampleY, grid, grid / 4)) coverage++;
        }
      }
      raw[row * stride + column * 4 + 4] = Math.round(255 * coverage / (samples * samples));
    }
  }
  const filename = scale === 1 ? "LinloopTemplate.png" : "LinloopTemplate@2x.png";
  writePng(path.join(__dirname, "../compiled/src/main", filename), size, raw);
}

if (process.argv.includes("--menu-bar")) {
  writeMenuIcon(1);
  writeMenuIcon(2);
} else {
  writeIcon("icon.png");
  writeIcon("icon-mac.png", 100);
}
