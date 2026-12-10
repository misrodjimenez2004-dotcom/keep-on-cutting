import { FIELD_SIZE, CHUNK, CHUNKS, hash } from './field.js';
import { EQUIPMENT } from './simulation.js';

const GRASS_COLORS = ['#5b873f', '#628e41', '#669243', '#6b9748', '#719a47'];
const SOIL = ['#a77951', '#a2754e', '#af8156', '#ba895a', '#966b49'];
const PARTICLE_LIMIT = 180;

function rect(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

// Sprite coordinates are logical pixels, facing right.
export function sprite(ctx, type, phase) {
  const color = EQUIPMENT[type].color;
  const dark = '#263326';
  const silver = '#f1efc9';
  rect(ctx, '#21352365', -10, 6, 21, 4);
  if (type < 2) {
    const open = Math.floor((0.5 - 0.5 * Math.cos(phase * Math.PI * 2)) * 5);
    const length = type === 0 ? 9 : 13;
    for (let side = -1; side <= 1; side += 2) {
      const y = side * (3 + Math.floor(open / 2));
      rect(ctx, dark, -11, y - 3, 9, 7);
      rect(ctx, color, -10, y - 2, 7, 5);
      rect(ctx, dark, -8, y - 1, 3, 3);
      rect(ctx, dark, -3, side * 2 - 2, 7, 4);
      for (let i = 0; i < length; i++) {
        const offset = Math.round(side * open * (i / length));
        rect(ctx, dark, i, offset + side - 1, 1, 4);
        rect(ctx, silver, i, offset + side, 1, 2);
      }
    }
    rect(ctx, '#c29d61', -1, -1, 3, 3);
  } else if (type === 2) {
    rect(ctx, dark, -13, -5, 9, 10);
    rect(ctx, color, -12, -4, 7, 7);
    rect(ctx, dark, -6, -2, 15, 4);
    rect(ctx, silver, -5, -1, 13, 2);
    rect(ctx, dark, 6, -4, 8, 8);
    rect(ctx, color, 7, -3, 6, 6);
    if (phase < 0.5) rect(ctx, silver, 9, -6, 2, 12);
    else rect(ctx, silver, 4, -1, 12, 2);
  } else {
    const tire = phase < 0.5 ? '#485044' : '#353d32';
    rect(ctx, dark, -13, -4, 8, 8);
    rect(ctx, silver, -12, -3, 8, 2);
    rect(ctx, silver, -12, 2, 8, 2);
    rect(ctx, dark, -7, -8, 17, 16);
    for (const x of [-6, 5]) {
      for (const y of [-9, 6]) rect(ctx, tire, x, y, 5, 3);
    }
    rect(ctx, color, -6, -6, 15, 12);
    rect(ctx, '#ffb271', -4, -5, 11, 2);
    rect(ctx, dark, -3, -3, 8, 7);
    rect(ctx, '#757d65', -2, -2, 6, 2);
    rect(ctx, silver, 7, -3, 2, 6);
  }
}

function makeOverview() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = CHUNKS;
  const ctx = canvas.getContext('2d');
  const colors = ['#608b42', '#648d43', '#668f45', '#699147', '#6c9348'];
  for (let y = 0; y < CHUNKS; y++) {
    for (let x = 0; x < CHUNKS; x++) {
      const ridge = Math.sin(x * 0.21 + Math.sin(y * 0.16)) + Math.cos(y * 0.18 - x * 0.09);
      const shade = Math.round(2 + ridge * 0.8 + (hash(x, y) % 3 - 1) * 0.35);
      rect(ctx, colors[shade], x, y, 1, 1);
    }
  }
  return canvas;
}

function makeGrass(detail) {
  const canvas = document.createElement('canvas');
  const tiles = 64;
  canvas.width = canvas.height = tiles * detail;
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const n = hash(x, y);
      const patch = Math.sin(x * Math.PI / 16 + Math.cos(y * Math.PI / 16)) +
        Math.cos(y * Math.PI / 8 + x * Math.PI / 32) * 0.55;
      const shade = Math.min(4, Math.max(0, 2 + Math.round(patch) + (n % 3 - 1)));
      const px = x * detail;
      const py = y * detail;
      rect(ctx, GRASS_COLORS[shade], px, py, detail, detail);
      if (detail > 1 && n % 5 !== 0) {
        const dx = 1 + n % 3;
        const dy = 1 + (n >>> 6) % 3;
        rect(ctx, '#385f3a88', px + dx, py + dy + 1, 3, 1);
        rect(ctx, '#91b757ad', px + dx + 1, py + dy - 1, 1, 3);
        rect(ctx, '#a4c86682', px + dx + 2, py + dy, 1, 1);
      }
      if (detail > 1 && n % 309 === 0) {
        rect(ctx, '#e9d786', px + 4, py + 2, 2, 1);
        rect(ctx, '#fbebae', px + 5, py + 1, 1, 3);
      }
    }
  }
  return canvas;
}

export class Renderer {
  cache = new Map();
  particles = [];

  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.overview = makeOverview();
    this.grass = [1, 7].map(detail => {
      const pattern = this.ctx.createPattern(makeGrass(detail), 'repeat');
      if (detail !== 1 && typeof pattern.setTransform === 'function') {
        pattern.setTransform(new DOMMatrix().scale(1 / detail));
      }
      return pattern;
    });
  }

  burst(x, y, cam) {
    if (this.particles.length >= PARTICLE_LIMIT || cam.zoom < 4 ||
        Math.abs(x - cam.x) * cam.zoom > cam.width / 2 ||
        Math.abs(y - cam.y) * cam.zoom > cam.height / 2 || Math.random() > 0.65) return;
    this.particles.push({ x: x + 0.5, y: y + 0.5, vx: Math.random() * 4 - 2, vy: -Math.random() * 4, life: 0.38 });
  }

  chunkImage(id, chunk) {
    let entry = this.cache.get(id);
    if (!entry) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = CHUNK;
      entry = { canvas, ctx: canvas.getContext('2d'), count: -1 };
    }
    // Refresh insertion order for a bounded least-recently-used cache.
    this.cache.delete(id);
    this.cache.set(id, entry);
    if (entry.count === chunk.count) return entry.canvas;
    const image = entry.ctx.createImageData(CHUNK, CHUNK);
    const data = new Uint32Array(image.data.buffer);
    const cx = id % CHUNKS;
    const cy = Math.floor(id / CHUNKS);
    for (let i = 0; i < data.length; i++) {
      if (chunk.bits && !(chunk.bits[i >> 3] & (1 << (i & 7)))) continue;
      data[i] = soilPixels[hash(cx * CHUNK + i % CHUNK, cy * CHUNK + (i >> 5)) % SOIL.length];
    }
    entry.ctx.putImageData(image, 0, 0);
    entry.count = chunk.count;
    return entry.canvas;
  }

  draw(game, cam, dt) {
    const { canvas, ctx } = this;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(cam.width * dpr);
    const height = Math.round(cam.height * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    rect(ctx, '#252c1e', 0, 0, cam.width, cam.height);

    const z = cam.zoom;
    const left = cam.x - cam.width / (2 * z);
    const top = cam.y - cam.height / (2 * z);
    const right = left + cam.width / z;
    const bottom = top + cam.height / z;
    ctx.save();
    ctx.scale(z, z);
    ctx.translate(-left, -top);
    if (z < 0.8) {
      ctx.drawImage(this.overview, 0, 0, FIELD_SIZE, FIELD_SIZE);
    } else {
      ctx.fillStyle = this.grass[Number(z >= 5)];
      ctx.fillRect(0, 0, FIELD_SIZE, FIELD_SIZE);
    }

    const x0 = Math.max(0, Math.floor(left / CHUNK));
    const y0 = Math.max(0, Math.floor(top / CHUNK));
    const x1 = Math.min(CHUNKS - 1, Math.floor(right / CHUNK));
    const y1 = Math.min(CHUNKS - 1, Math.floor(bottom / CHUNK));
    const visibleChunks = (x1 - x0 + 1) * (y1 - y0 + 1);
    const summarize = visibleChunks > 320 && game.field.chunks.size > 320;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const id = y * CHUNKS + x;
        const chunk = game.field.chunks.get(id);
        if (!chunk) continue;
        if (z < 0.45 && chunk.count < CHUNK ** 2) {
          const size = Math.max(1.5 / z, CHUNK * Math.sqrt(chunk.count / (CHUNK ** 2)));
          ctx.globalAlpha = 0.7;
          rect(ctx, '#a77951', (x + 0.5) * CHUNK - size / 2, (y + 0.5) * CHUNK - size / 2, size, size);
          ctx.globalAlpha = 1;
        } else if (summarize || (z < 0.8 && chunk.count === CHUNK ** 2)) {
          ctx.globalAlpha = chunk.count / (CHUNK ** 2);
          rect(ctx, '#a77951', x * CHUNK, y * CHUNK, CHUNK, CHUNK);
          ctx.globalAlpha = 1;
        } else {
          ctx.drawImage(this.chunkImage(id, chunk), x * CHUNK, y * CHUNK);
        }
      }
    }
    while (this.cache.size > 320) this.cache.delete(this.cache.keys().next().value);
    ctx.strokeStyle = '#9fb477';
    ctx.lineWidth = Math.max(0.08, 1 / z);
    ctx.strokeRect(0, 0, FIELD_SIZE, FIELD_SIZE);

    for (const tool of game.tools) {
      if (tool.x < left - 4 || tool.x > right + 4 || tool.y < top - 4 || tool.y > bottom + 4) continue;
      if (z < 1.6) {
        const size = Math.max(2, 3 / z);
        rect(ctx, EQUIPMENT[tool.type].color, tool.x - size / 2, tool.y - size / 2, size, size);
        continue;
      }
      ctx.save();
      ctx.translate(tool.x, tool.y);
      if (tool === game.dragged) {
        ctx.strokeStyle = '#fbed9d';
        ctx.lineWidth = 1.5 / z;
        ctx.strokeRect(-1.7, -1.7, 3.4, 3.4);
      }
      ctx.rotate(tool.angle);
      ctx.scale(0.15, 0.15);
      sprite(ctx, tool.type, tool.phase);
      ctx.restore();
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles[i] = this.particles.at(-1);
        this.particles.pop();
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += dt * 10;
      if (z >= 4 && game.particles) {
        ctx.globalAlpha = Math.min(1, p.life * 5);
        rect(ctx, i % 2 ? '#c1d875' : '#365f38', p.x, p.y, 0.17, 0.24);
      }
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }
}

const soilPixels = SOIL.map(color => {
  const [r, g, b] = color.slice(1).match(/../g).map(value => parseInt(value, 16));
  return (255 << 24) | (b << 16) | (g << 8) | r;
});
