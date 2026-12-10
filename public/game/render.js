import { FIELD_SIZE, CHUNK, CHUNKS, hash } from './field.js';
import { EQUIPMENT, SIMULATION_STEP } from './simulation.js';
import { drawTool, makeSprites, SPRITE_FRAMES, SPRITE_W, SPRITE_H } from './art.js';
import { coarseSoil, makeTerrain, SoilLayer, surface, TEXELS, WIND_FRAMES } from './terrain.js';

const PARTICLE_LIMIT = 192;
const CLIPPINGS = ['#c0d877', '#95bd55', '#619342', '#365f31'];
const WIND_PERIOD = 2.4;
const DETAIL_CACHE_LIMIT = 56;
const COARSE_CACHE_LIMIT = 320;
const TOOL_SCALE = 0.126;
const shadows = [];

let terrain;
let sprites;

function rect(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function ellipsePixels(ctx, x, y, halfWidth, height) {
  for (let i = 0; i < height; i++) {
    const inset = Math.abs(i - (height - 1) / 2) * 1.7;
    ctx.fillRect(x - halfWidth + inset, y + i, 2 * (halfWidth - inset), 1);
  }
}

class View {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    terrain ||= makeTerrain();
    this.patterns = terrain.frames.map(art => {
      const pattern = this.ctx.createPattern(art, 'repeat');
      pattern.setTransform(new DOMMatrix().scale(1 / TEXELS));
      return pattern;
    });
    this.medium = this.ctx.createPattern(terrain.medium, 'repeat');
  }

  begin(width, height) {
    const scale = Math.min(window.devicePixelRatio || 1, 1.5, 1650 / width, 1000 / height);
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.ctx.setTransform(w / width, 0, 0, h / height, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  grass(x, y, w, h, zoom, time) {
    const ctx = this.ctx;
    if (zoom < 0.65) {
      ctx.drawImage(terrain.overview, 0, 0, FIELD_SIZE, FIELD_SIZE);
      return;
    }
    ctx.fillStyle = zoom < 4 ? this.medium : this.patterns[Math.floor(time / WIND_PERIOD * WIND_FRAMES) % WIND_FRAMES];
    ctx.fillRect(x, y, w, h);
  }
}

export class Meadow extends View {
  width = 1;
  height = 1;

  draw(time, reduced) {
    const { ctx, width, height } = this;
    this.begin(width, height);
    const scale = Math.max(8, Math.min(14, width / 86));
    const t = reduced ? 0 : time;
    const x = 48 + t * 0.68;
    const y = 21 + Math.sin(t * 0.15) * 2 + t * 0.18;
    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(-x, -y);
    this.grass(x, y, width / scale + 1, height / scale + 1, scale, t);
    ctx.restore();
    if (reduced) return;
    for (let i = 0; i < 8; i++) {
      const seed = hash(i, 197);
      const cycle = (t * (0.43 + seed % 7 * 0.06) + i * 1.91) % 13;
      if (cycle > 10) continue;
      const x = (cycle / 10 * 1.22 - 0.11) * width;
      const y = height * (0.1 + (seed % 71) / 100) + Math.sin(t * 1.17 + i) * 16 + cycle * 3.4;
      const drift = Math.floor(t * 7 + i) % 4;
      ctx.globalAlpha = Math.min(1, cycle, 10 - cycle) * 0.78;
      rect(ctx, '#34643a', x + 3, y + 7, 6, 2);
      rect(ctx, '#a6c861', x, y, 7, 3);
      rect(ctx, '#d2df86', x + 2, y - drift, 4, 2);
      rect(ctx, '#799e47', x - 2, y + 2, 3, 2);
    }
    ctx.globalAlpha = 1;
  }
}

export class Renderer extends View {
  detail = new Map();
  coarse = new Map();
  particles = Array.from({ length: PARTICLE_LIMIT }, () => ({}));
  activeParticles = 0;
  time = 0;

  constructor(canvas) {
    super(canvas);
    sprites ||= makeSprites();
    if (!shadows.length) {
      for (const size of [13, 16]) {
        const canvas = surface(SPRITE_W, SPRITE_H);
        const ctx = canvas.getContext('2d');
        ctx.translate(SPRITE_W / 2, SPRITE_H / 2);
        ctx.fillStyle = '#152f2450';
        ellipsePixels(ctx, 1, 4, size, 6);
        ctx.fillStyle = '#152f2470';
        ellipsePixels(ctx, 0, 3, size - 5, 4);
        shadows.push(canvas);
      }
    }
  }

  bustCache(cache, limit) {
    while (cache.size > limit) cache.delete(cache.keys().next().value);
  }

  soil(field, id, detailed) {
    const cache = detailed ? this.detail : this.coarse;
    const state = field.chunks.get(id);
    const existing = cache.get(id);
    const entry = existing || (detailed ? new SoilLayer() : { canvas: surface(CHUNK), count: -1 });
    if (existing) cache.delete(id);
    cache.set(id, entry);
    if (detailed) {
      entry.update(field, id);
    } else if (entry.count !== state.count) {
      coarseSoil(entry.canvas, id, state);
      entry.count = state.count;
    }
    return entry.canvas;
  }

  burst(x, y, cam, tool) {
    if (cam.zoom < 5 || this.activeParticles >= PARTICLE_LIMIT ||
        Math.abs(x - cam.x) * cam.zoom > cam.width / 2 ||
        Math.abs(y - cam.y) * cam.zoom > cam.height / 2) return;
    const power = (tool?.type ?? 0) >= 2;
    if (Math.random() >= (power ? 0.82 : 0.59)) return;
    const p = this.particles[this.activeParticles++];
    const angle = (tool?.angle ?? 0) + (0.8 + Math.random() * 1.75) * (Math.random() < 0.5 ? 1 : -1);
    const speed = (power ? 2.6 : 1.6) + Math.random() * 4.2;
    p.x = x + 0.5;
    p.y = y + 0.5;
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed;
    p.lift = 0.15;
    p.up = 2.2 + Math.random() * 3.2;
    p.life = 0.3 + Math.random() * 0.32;
    p.color = this.activeParticles % CLIPPINGS.length;
    p.tilt = Math.random() < 0.5;
  }

  draw(game, cam, dt, blend = 1, reduced = false) {
    this.begin(cam.width, cam.height);
    this.time += dt;
    const { ctx } = this;
    rect(ctx, '#203420', 0, 0, cam.width, cam.height);
    const z = cam.zoom;
    const left = cam.x - cam.width / (2 * z);
    const top = cam.y - cam.height / (2 * z);
    const right = left + cam.width / z;
    const bottom = top + cam.height / z;
    const x0 = Math.max(0, Math.floor(left / CHUNK));
    const y0 = Math.max(0, Math.floor(top / CHUNK));
    const x1 = Math.min(CHUNKS - 1, Math.floor(right / CHUNK));
    const y1 = Math.min(CHUNKS - 1, Math.floor(bottom / CHUNK));
    const wide = (x1 - x0 + 1) * (y1 - y0 + 1) > COARSE_CACHE_LIMIT;
    ctx.save();
    ctx.scale(z, z);
    ctx.translate(-left, -top);
    const grassLeft = Math.max(0, left);
    const grassTop = Math.max(0, top);
    this.grass(grassLeft, grassTop, Math.min(FIELD_SIZE, right) - grassLeft,
      Math.min(FIELD_SIZE, bottom) - grassTop, z, reduced ? 0 : this.time);
    for (let row = y0; row <= y1; row++) {
      for (let col = x0; col <= x1; col++) {
        const id = row * CHUNKS + col;
        const chunk = game.field.chunks.get(id);
        if (!chunk) continue;
        const fraction = chunk.count / (CHUNK * CHUNK);
        if ((wide && game.field.chunks.size > COARSE_CACHE_LIMIT) || (z < 0.45 && fraction === 1)) {
          ctx.globalAlpha = Math.min(1, 0.18 + fraction * 0.85);
          rect(ctx, '#ab7a50', col * CHUNK, row * CHUNK, CHUNK, CHUNK);
          ctx.globalAlpha = 1;
        } else {
          if (z < 0.45) {
            const mark = Math.max(1.4 / z, CHUNK * Math.sqrt(fraction) * 0.68);
            ctx.globalAlpha = 0.62;
            rect(ctx, '#a6774c', (col + 0.5) * CHUNK - mark / 2, (row + 0.5) * CHUNK - mark / 2, mark, mark);
            ctx.globalAlpha = 1;
          }
          ctx.drawImage(this.soil(game.field, id, z >= 5), col * CHUNK, row * CHUNK, CHUNK, CHUNK);
        }
      }
    }
    this.bustCache(this.detail, DETAIL_CACHE_LIMIT);
    this.bustCache(this.coarse, COARSE_CACHE_LIMIT);
    ctx.strokeStyle = '#8ca95e';
    ctx.lineWidth = Math.max(0.075, 1 / z);
    ctx.strokeRect(0, 0, FIELD_SIZE, FIELD_SIZE);

    for (const tool of game.tools) {
      if (tool.x < left - 4 || tool.x > right + 4 || tool.y < top - 4 || tool.y > bottom + 4) continue;
      this.drawEquipment(tool, tool === game.dragged, z, blend);
    }
    this.drawClippings(dt, z, game.particles && !reduced);
    ctx.restore();
  }

  drawEquipment(tool, dragged, zoom, blend) {
    const { ctx } = this;
    const x = dragged ? tool.x : tool.previousX + (tool.x - tool.previousX) * blend;
    const y = dragged ? tool.y : tool.previousY + (tool.y - tool.previousY) * blend;
    if (zoom < 1.65) {
      const size = Math.max(2.1, 2.5 / zoom);
      rect(ctx, '#203528', x - size / 2, y - size / 2, size + 0.6 / zoom, size + 0.6 / zoom);
      rect(ctx, EQUIPMENT[tool.type].color, x - size / 2, y - size / 2, size, size);
      return;
    }
    const angle = tool.previousAngle + (tool.angle - tool.previousAngle) * blend;
    let phase = tool.phase;
    if (zoom < 4) phase = 0.35;
    else if (!dragged) phase = Math.min(0.999, phase + blend * SIMULATION_STEP / EQUIPMENT[tool.type].interval);
    const frame = Math.min(SPRITE_FRAMES - 1, Math.floor(phase * SPRITE_FRAMES));
    const art = sprites[tool.type][frame];
    ctx.save();
    ctx.translate(x, y);
    if (dragged) {
      ctx.strokeStyle = '#f8e49c';
      ctx.lineWidth = 1.4 / zoom;
      ctx.strokeRect(-2.3, -1.8, 4.6, 3.6);
    }
    ctx.rotate(angle);
    ctx.scale(TOOL_SCALE, TOOL_SCALE);
    const originX = -SPRITE_W / 2;
    const originY = -SPRITE_H / 2;
    ctx.drawImage(shadows[Number(tool.type >= 2)], originX, originY);
    ctx.drawImage(art, originX, originY);
    ctx.restore();
  }

  drawClippings(dt, zoom, enabled) {
    const { ctx } = this;
    for (let i = this.activeParticles - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.activeParticles--;
        this.particles[i] = this.particles[this.activeParticles];
        this.particles[this.activeParticles] = p;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.up -= dt * 13;
      p.lift = Math.max(0, p.lift + p.up * dt);
      if (!enabled || zoom < 5) continue;
      const size = Math.max(1 / zoom, 0.13);
      ctx.globalAlpha = Math.min(1, p.life * 5);
      rect(ctx, CLIPPINGS[p.color], p.x, p.y - p.lift, size * 2, size);
      if (p.tilt) rect(ctx, CLIPPINGS[p.color], p.x + size, p.y - p.lift - size, size, size);
    }
    ctx.globalAlpha = 1;
  }
}

export function drawShopIcon(canvas, type) {
  const ctx = canvas.getContext('2d');
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(type < 2 ? -0.24 : 0);
  drawTool(ctx, type, type === 0 ? 0.38 : 0.45);
}
