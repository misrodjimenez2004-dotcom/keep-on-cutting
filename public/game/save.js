import { Field, FIELD_SIZE } from './field.js';
import { EQUIPMENT, Game } from './simulation.js';

export const SAVE_KEY = 'keep-on-cutting.save';
export const SAVE_VERSION = 1;

export function serialize(game) {
  return JSON.stringify({
    v: SAVE_VERSION,
    money: game.money,
    tools: game.tools.map(tool => [tool.type, tool.x, tool.y, tool.angle]),
    chunks: game.field.encode(),
    particles: game.particles
  });
}

export function restore(raw) {
  const data = JSON.parse(raw);
  if (data.v !== SAVE_VERSION) throw new Error('Unsupported save version');
  if (!Number.isFinite(data.money) || data.money < 0 || !Array.isArray(data.tools) ||
      data.tools.length < 1 || !Array.isArray(data.chunks)) throw new Error('Invalid save');
  const game = new Game();
  game.field = Field.decode(data.chunks);
  game.money = data.money;
  game.tools.length = 0;
  game.counts.fill(0);
  for (const [type, x, y, angle] of data.tools) {
    if (!Number.isInteger(type) || !EQUIPMENT[type] || ![x, y, angle].every(Number.isFinite) ||
        x < 0 || y < 0 || x >= FIELD_SIZE || y >= FIELD_SIZE) throw new Error('Invalid equipment');
    game.spawn(type, x, y, angle);
  }
  game.particles = data.particles !== false;
  return game;
}
