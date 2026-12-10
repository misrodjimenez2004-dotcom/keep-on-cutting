import { Field, FIELD_SIZE, clamp } from './field.js';

export const SIMULATION_STEP = 1 / 30;

export const EQUIPMENT = [
  { name: 'Scissors', price: 12, scale: 1.11, speed: 1.55, radius: 0.8, interval: 0.60, turn: 5, stride: 5, color: '#e57b56' },
  { name: 'Garden Shears', price: 64, scale: 1.12, speed: 2.3, radius: 1.35, interval: 0.52, turn: 3, stride: 9, color: '#f2c66b' },
  { name: 'Weed Eater', price: 270, scale: 1.13, speed: 3.25, radius: 1.8, interval: 0.25, turn: 6, stride: 7, color: '#73c5d6' },
  { name: 'Push Lawn Mower', price: 950, scale: 1.14, speed: 5.3, radius: 2.05, interval: 0.16, turn: 2.3, stride: 24, color: '#ec7558' }
];
const TAU = Math.PI * 2;

export function priceFor(type, count) {
  return Math.floor(EQUIPMENT[type].price * EQUIPMENT[type].scale ** count);
}

export class Game {
  field = new Field();
  money = 0;
  tools = [];
  counts = EQUIPMENT.map(() => 0);
  particles = true;
  dragged = null;

  constructor() {
    this.spawn(0, FIELD_SIZE / 2 + 0.5, FIELD_SIZE / 2 + 0.5, 0);
  }

  spawn(type, x, y, angle = Math.random() * TAU) {
    const id = this.tools.length;
    const phase = Math.random();
    const tool = {
      type, x, y, angle, id, previousX: x, previousY: y, previousAngle: angle,
      clock: phase * EQUIPMENT[type].interval, phase, target: null, misses: 0, travel: 0
    };
    this.tools.push(tool);
    this.counts[type]++;
    return tool;
  }

  buy(type, x, y) {
    const price = priceFor(type, this.counts[type]);
    if (!Number.isFinite(price) || this.money < price) return false;
    this.money -= price;
    const offset = Math.random() * TAU;
    this.spawn(type, clamp(x + Math.cos(offset) * 5, 0.5, FIELD_SIZE - 0.5),
      clamp(y + Math.sin(offset) * 5, 0.5, FIELD_SIZE - 0.5));
    return true;
  }

  reposition(tool, x, y) {
    tool.x = clamp(x, 0.5, FIELD_SIZE - 0.5);
    tool.y = clamp(y, 0.5, FIELD_SIZE - 0.5);
    tool.previousX = tool.x;
    tool.previousY = tool.y;
    tool.target = null;
    tool.misses = 0;
    tool.travel = 0;
  }

  step(dt, onCut = () => {}) {
    if (this.field.cleared === FIELD_SIZE ** 2) return;
    for (const tool of this.tools) {
      if (tool === this.dragged) continue;
      const config = EQUIPMENT[tool.type];
      tool.previousX = tool.x;
      tool.previousY = tool.y;
      tool.previousAngle = tool.angle;
      tool.phase = ((tool.clock + dt) / config.interval) % 1;
      tool.travel -= dt * config.speed;
      const target = tool.target;
      const dx = target ? target.x - tool.x : 0;
      const dy = target ? target.y - tool.y : 0;
      if (!target || (tool.travel <= 0 && dx * dx + dy * dy < 2)) {
        this.steer(tool, config);
      }
      let alignment = 1;
      if (tool.target) {
        const desired = Math.atan2(tool.target.y - tool.y, tool.target.x - tool.x);
        const difference = Math.atan2(Math.sin(desired - tool.angle), Math.cos(desired - tool.angle));
        tool.angle += clamp(difference, -config.turn * dt, config.turn * dt);
        alignment = Math.max(0.18, Math.cos(difference));
      }
      const stride = tool.type === 0 ? 0.75 + 0.25 * Math.cos(tool.phase * TAU) : 1;
      tool.x = clamp(tool.x + Math.cos(tool.angle) * config.speed * stride * alignment * dt, 0.5, FIELD_SIZE - 0.5);
      tool.y = clamp(tool.y + Math.sin(tool.angle) * config.speed * stride * alignment * dt, 0.5, FIELD_SIZE - 0.5);
      tool.clock += dt;
      if (tool.clock >= config.interval) {
        tool.clock -= config.interval;
        if (this.cut(tool, config, onCut)) {
          tool.misses = 0;
        } else if (++tool.misses >= Math.ceil(2 / config.interval)) {
          tool.misses = 0;
          if (!tool.target || this.field.isCut(Math.floor(tool.target.x), Math.floor(tool.target.y))) {
            this.steer(tool, config, true);
          }
        }
      }
    }
  }

  steer(tool, config, seek = false) {
    if (!seek) {
      const arc = [1.8, 0.85, 2.2, 0.35][tool.type];
      for (let i = 0; i < 7; i++) {
        const angle = tool.angle + (Math.random() - 0.5) * arc * (i + 1);
        const distance = config.stride * (0.6 + Math.random() * 0.6);
        const x = clamp(tool.x + Math.cos(angle) * distance, 0.5, FIELD_SIZE - 0.5);
        const y = clamp(tool.y + Math.sin(angle) * distance, 0.5, FIELD_SIZE - 0.5);
        if (!this.field.isCut(Math.floor(x), Math.floor(y))) {
          tool.target = { x, y };
          tool.travel = distance * 0.55;
          return;
        }
      }
    }
    tool.target = this.field.remainingNear(tool.x, tool.y, tool.id + Math.floor(Math.random() * 65536));
    tool.travel = 0;
  }

  cut(tool, config, onCut) {
    const reach = [0.48, 0.65, 0.85, 0.7][tool.type];
    const fx = Math.cos(tool.angle);
    const fy = Math.sin(tool.angle);
    const x = tool.x + fx * reach;
    const y = tool.y + fy * reach;
    const radius = config.radius;
    let count = 0;
    for (let row = Math.floor(y - radius); row <= Math.floor(y + radius); row++) {
      for (let col = Math.floor(x - radius); col <= Math.floor(x + radius); col++) {
        const dx = col + 0.5 - x;
        const dy = row + 0.5 - y;
        const inside = tool.type === 3
          ? Math.abs(dx * fx + dy * fy) <= 0.94 && Math.abs(-dx * fy + dy * fx) <= 1.72
          : dx * dx + dy * dy <= radius * radius;
        if (inside && this.field.cut(col, row)) {
          count++;
          onCut(col, row, tool);
        }
      }
    }
    this.money += count;
    return count;
  }
}
