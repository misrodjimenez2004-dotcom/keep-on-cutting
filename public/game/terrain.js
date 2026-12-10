import { CHUNK, CHUNKS, FIELD_SIZE, hash } from './field.js';

export const TEXELS = 8;
export const WIND_FRAMES = 14;
const PERIOD = 512;
const WIND_TAU = Math.PI * 2;
const GRASS = ['#365f35', '#3e6b37', '#47773a', '#51813c', '#5a8d41', '#649546', '#6b9b48', '#76a64c', '#7cac4d'];
const BLADES = ['#619348', '#76a84b', '#81ae4d', '#8ab54e', '#96bf56', '#a1c660'];
const SOIL = ['#704c32', '#855d3e', '#926546', '#a2724b', '#b17f54', '#c28e5c', '#d1a470', '#dcc18b'];

export function surface(width, height = width) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function noise(x, y, size, seed) {
  const cx = Math.floor(x / size);
  const cy = Math.floor(y / size);
  const wrap = PERIOD / size;
  let u = x / size - cx;
  let v = y / size - cy;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  const sample = (col, row) => (hash((col % wrap) + seed, (row % wrap) + seed) & 255) / 255;
  const a = sample(cx, cy) * (1 - u) + sample(cx + 1, cy) * u;
  const b = sample(cx, cy + 1) * (1 - u) + sample(cx + 1, cy + 1) * u;
  return a * (1 - v) + b * v;
}

function colorsToPixels(colors) {
  return colors.map(color => {
    const n = Number.parseInt(color.slice(1), 16);
    return (255 << 24) | ((n & 255) << 16) | (n & 0xff00) | (n >> 16);
  });
}

function tuft(ctx, x, y, h, lean, color, seed) {
  ctx.fillStyle = '#2a532c';
  ctx.fillRect(x - 2, y, 5, 1);
  ctx.fillStyle = '#47743a';
  for (let i = 0; i < h - 1; i++) {
    ctx.fillRect(x - 1 - Math.floor(i * 0.48), y - i - 1, 1, 1);
  }
  ctx.fillStyle = color;
  for (let i = 0; i < h; i++) {
    const col = x + Math.round(lean * (i / h) ** 1.5);
    ctx.fillRect(col, y - i, i < 2 && h > 4 ? 2 : 1, 1);
  }
  if (seed % 4 !== 0) {
    ctx.fillStyle = BLADES[(seed >>> 8) % BLADES.length];
    ctx.fillRect(x + 2, y - 2, 1, 2);
    ctx.fillRect(x + 3, y - 3, 1, 1);
  }
}

function bloom(ctx, x, y, seed) {
  ctx.fillStyle = '#457035';
  ctx.fillRect(x, y - 3, 1, 5);
  ctx.fillRect(x - 2, y, 2, 1);
  if (seed % 2 === 0) {
    ctx.fillStyle = seed % 3 === 0 ? '#e9aa65' : '#f5edbd';
    ctx.fillRect(x - 1, y - 4, 3, 1);
    ctx.fillRect(x, y - 5, 1, 3);
    ctx.fillStyle = '#e3bf55';
    ctx.fillRect(x, y - 4, 1, 1);
  } else {
    ctx.fillStyle = '#a1c964';
    ctx.fillRect(x - 2, y - 3, 2, 2);
    ctx.fillRect(x + 1, y - 3, 2, 2);
    ctx.fillRect(x, y - 5, 1, 3);
  }
}

function terrainBase() {
  const canvas = surface(PERIOD);
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(PERIOD, PERIOD);
  const data = new Uint32Array(image.data.buffer);
  const palette = colorsToPixels(GRASS);
  for (let y = 0; y < PERIOD; y++) {
    for (let x = 0; x < PERIOD; x++) {
      const grain = (hash(x + 19, y) & 7) / 7;
      const light = noise(x, y, 128, 12) * 4.5 + noise(x, y, 32, 84) * 2.2 +
        noise(x, y, 16, 123) * 0.9 + grain * 0.9;
      data[y * PERIOD + x] = palette[Math.min(palette.length - 1, Math.round(light))];
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export function makeTerrain() {
  const base = terrainBase();
  const clumps = [];
  const flowers = [];
  // Jitter on a finer lattice than the destruction grid. Each clump spans
  // several texels and can straddle more than one underlying grass tile.
  for (let row = 0; row < 85; row++) {
    for (let col = 0; col < 85; col++) {
      const n = hash(col + 321, row + 41);
      if (n % 7 === 0) continue;
      const x = Math.floor(col * PERIOD / 85) + (n >>> 8) % 6;
      const y = Math.floor(row * PERIOD / 85) + (n >>> 15) % 6;
      const density = noise(x, y, 32, 84);
      const h = 2 + (n >>> 20) % 3 + Number(density > 0.46) + Number(n % 9 === 0);
      const shade = Math.min(5, Math.floor(density * 4) + (n >>> 13) % 3);
      clumps.push({ x, y, h, n, shade });
      if (n % 157 === 0) flowers.push({ x, y, n });
    }
  }
  const frames = [];
  for (let f = 0; f < WIND_FRAMES; f++) {
    const atlas = surface(PERIOD);
    const ctx = atlas.getContext('2d');
    ctx.drawImage(base, 0, 0);
    const time = f / WIND_FRAMES;
    for (const { x, y, h, n, shade } of clumps) {
      const wave = Math.sin(WIND_TAU * (x / PERIOD * 2 + y / PERIOD - time));
      const lean = (n >>> 24) % 3 - 1 + wave * (h / 3);
      const color = BLADES[shade + Number(wave > 0.57 && shade < 5)];
      tuft(ctx, x, y, h, lean, color, n);
      const wrapX = x < 4 ? PERIOD : x > PERIOD - 6 ? -PERIOD : 0;
      const wrapY = y < 7 ? PERIOD : y >= PERIOD - 1 ? -PERIOD : 0;
      if (wrapX) tuft(ctx, x + wrapX, y, h, lean, color, n);
      if (wrapY) tuft(ctx, x, y + wrapY, h, lean, color, n);
      if (wrapX && wrapY) tuft(ctx, x + wrapX, y + wrapY, h, lean, color, n);
    }
    for (const flower of flowers) bloom(ctx, flower.x, flower.y, flower.n);
    frames.push(atlas);
  }
  const medium = surface(PERIOD / TEXELS);
  const mediumCTX = medium.getContext('2d');
  mediumCTX.drawImage(base, 0, 0, medium.width, medium.height);
  const overview = surface(128);
  const ctx = overview.getContext('2d');
  for (let y = 0; y < overview.height; y++) {
    for (let x = 0; x < overview.width; x++) {
      const ridge = Math.sin(x * 0.10 + Math.sin(y * 0.13)) + Math.cos(y * 0.10 - x * 0.055);
      ctx.fillStyle = GRASS[Math.round(4.6 + ridge + ((hash(x, y) & 7) - 3.5) * 0.18)];
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return { frames, medium, overview };
}

const soilPixels = colorsToPixels(SOIL);
const PAD = CHUNK + 2;
const SIZE = CHUNK * TEXELS;
const DIRECTIONS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

function soilColor(x, y, edge) {
  const n = hash(x, y);
  if (edge) return soilPixels[n % 3];
  const grain = hash(x >> 2, y >> 2) % 3;
  if (n % 107 === 2) return soilPixels[7];
  if (n % 31 === 4) return soilPixels[1];
  return soilPixels[2 + grain + Number(n % 7 < 2)];
}

function paintTile(data, grid, col, row, originX, originY) {
  const index = (row + 1) * PAD + col + 1;
  const cut = grid[index];
  const px = col * TEXELS;
  const py = row * TEXELS;
  const n = hash(originX + col, originY + row);
  let open = 0;
  if (cut) {
    for (let side = 0; side < 4; side++) {
      const [dx, dy] = DIRECTIONS[side];
      if (!grid[index + dy * PAD + dx]) open |= 1 << side;
    }
  }
  for (let y = 0; y < TEXELS; y++) {
    for (let x = 0; x < TEXELS; x++) {
      const p = (py + y) * SIZE + px + x;
      if (!cut) {
        data[p] = 0;
        continue;
      }
      const top = open & 1 ? Number((n >>> (x + 4)) & 1) + Number(n % 9 === 0 && x < 3) : 0;
      const right = open & 2 ? Number((n >>> (y + 12)) & 1) : 0;
      const bottom = open & 4 ? Number((n >>> (x + 20)) & 1) : 0;
      const left = open & 8 ? Number((n >>> (y + 2)) & 1) : 0;
      const outside = y < top || x >= TEXELS - right || y >= TEXELS - bottom || x < left ||
        ((open & 9) === 9 && x + y < 3) ||
        ((open & 3) === 3 && TEXELS - 1 - x + y < 3) ||
        ((open & 6) === 6 && (TEXELS - 1) * 2 - x - y < 3) ||
        ((open & 12) === 12 && x + TEXELS - 1 - y < 3);
      const fringe = (open & 1) && (x === (n & 7)) && y <= 2 && n % 4 === 0;
      const shadow = (open & 1) && y === top;
      data[p] = outside || fringe ? 0 : soilColor((originX + col) * TEXELS + x, (originY + row) * TEXELS + y, shadow);
    }
  }
}

export class SoilLayer {
  constructor() {
    this.canvas = surface(SIZE);
    this.ctx = this.canvas.getContext('2d');
    this.image = this.ctx.createImageData(SIZE, SIZE);
    this.data = new Uint32Array(this.image.data.buffer);
    this.grid = new Uint8Array(PAD * PAD);
    this.dirty = new Uint8Array(CHUNK * CHUNK);
    this.revision = -1;
  }

  update(field, id) {
    const cx = id % CHUNKS;
    const cy = Math.floor(id / CHUNKS);
    const originX = cx * CHUNK;
    const originY = cy * CHUNK;
    const chunks = field.chunks;
    const revision = chunks.get(id).count +
      (cx > 0 ? chunks.get(id - 1)?.count || 0 : 0) +
      (cx + 1 < CHUNKS ? chunks.get(id + 1)?.count || 0 : 0) +
      (cy > 0 ? chunks.get(id - CHUNKS)?.count || 0 : 0) +
      (cy + 1 < CHUNKS ? chunks.get(id + CHUNKS)?.count || 0 : 0);
    if (this.revision === revision) return;
    this.revision = revision;
    const grid = this.grid;
    const dirty = this.dirty;
    for (let row = -1; row <= CHUNK; row++) {
      const y = originY + row;
      for (let col = -1; col <= CHUNK; col++) {
        if ((row === -1 || row === CHUNK) && (col === -1 || col === CHUNK)) continue;
        const x = originX + col;
        const i = (row + 1) * PAD + col + 1;
        const cut = Number(x >= 0 && y >= 0 && x < FIELD_SIZE && y < FIELD_SIZE && field.isCut(x, y));
        if (grid[i] === cut) continue;
        grid[i] = cut;
        if (row >= 0 && row < CHUNK) {
          if (col >= 0 && col < CHUNK) dirty[row * CHUNK + col] = 1;
          if (col > 0) dirty[row * CHUNK + col - 1] = 1;
          if (col + 1 < CHUNK) dirty[row * CHUNK + col + 1] = 1;
        }
        if (col >= 0 && col < CHUNK) {
          if (row > 0) dirty[(row - 1) * CHUNK + col] = 1;
          if (row + 1 < CHUNK) dirty[(row + 1) * CHUNK + col] = 1;
        }
      }
    }
    let minX = CHUNK;
    let minY = CHUNK;
    let maxX = -1;
    let maxY = -1;
    for (let i = 0; i < dirty.length; i++) {
      if (!dirty[i]) continue;
      dirty[i] = 0;
      const col = i % CHUNK;
      const row = i >> 5;
      paintTile(this.data, grid, col, row, originX, originY);
      minX = Math.min(minX, col);
      maxX = Math.max(maxX, col);
      minY = Math.min(minY, row);
      maxY = Math.max(maxY, row);
    }
    if (maxX >= 0) this.ctx.putImageData(this.image, 0, 0, minX * TEXELS, minY * TEXELS,
      (maxX - minX + 1) * TEXELS, (maxY - minY + 1) * TEXELS);
  }
}

export function coarseSoil(canvas, id, chunk) {
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(CHUNK, CHUNK);
  const data = new Uint32Array(image.data.buffer);
  for (let i = 0; i < data.length; i++) {
    if (!chunk.bits || (chunk.bits[i >> 3] & (1 << (i & 7)))) {
      data[i] = soilPixels[3 + hash(id, i) % 3];
    }
  }
  ctx.putImageData(image, 0, 0);
}
