import test from 'node:test';
import assert from 'node:assert/strict';
import { CHUNK, FIELD_SIZE, Field } from '../public/game/field.js';
import { Camera } from '../public/game/camera.js';
import { EQUIPMENT, Game, priceFor } from '../public/game/simulation.js';
import { restore, serialize } from '../public/game/save.js';

test('field tracks exact first cuts and encodes full and partial chunks', () => {
  const field = new Field();
  assert.equal(field.isCut(20, 20), false);
  for (let y = 0; y < CHUNK; y++) {
    for (let x = 0; x < CHUNK; x++) assert.equal(field.cut(x, y), true);
  }
  assert.equal(field.cut(20, 20), false);
  assert.equal(field.cut(FIELD_SIZE, 0), false);
  assert.equal(field.cut(33, 1), true);
  const encoded = field.encode();
  assert.deepEqual(encoded[0], [0, null]);
  const restored = Field.decode(encoded);
  assert.equal(restored.cleared, CHUNK ** 2 + 1);
  assert.equal(restored.isCut(33, 1), true);
  assert.equal(restored.isCut(32, 1), false);
  const target = restored.remainingNear(10, 10, 42);
  assert.equal(restored.isCut(Math.floor(target.x), Math.floor(target.y)), false);
});

test('all equipment types move, cut and earn exactly once per tile', () => {
  for (const [type, config] of EQUIPMENT.entries()) {
    const game = new Game();
    game.dragged = game.tools[0];
    game.money = 10000;
    assert.equal(game.buy(type, 300, 300), true);
    const tool = game.tools.at(-1);
    const x = tool.x;
    const y = tool.y;
    const before = game.money;
    for (let i = 0; i < 600; i++) game.step(1 / 30);
    assert.ok(Math.hypot(tool.x - x, tool.y - y) > 0, config.name);
    assert.ok(game.field.cleared > 0, config.name);
    assert.equal(game.money - before, game.field.cleared);
  }
});

test('starter earns enough to buy additional scissors and buying raises prices', () => {
  const game = new Game();
  const price = priceFor(0, game.counts[0]);
  assert.equal(game.buy(0, 100, 100), false);
  for (let i = 0; i < 900; i++) game.step(1 / 30);
  const before = game.money;
  assert.equal(game.buy(0, 100, 100), true);
  assert.equal(game.money, before - price);
  assert.equal(game.counts[0], 2);
  assert.ok(priceFor(0, 2) > price);
});

test('dragged equipment pauses and round trips at its dropped position', () => {
  const game = new Game();
  const tool = game.tools[0];
  game.dragged = tool;
  game.reposition(tool, 110, 111);
  game.step(1);
  assert.equal(game.field.cleared, 0);
  game.dragged = null;
  game.field.cut(42, 173);
  game.money = 9;
  game.particles = false;
  const snapshot = restore(serialize(game));
  assert.equal(snapshot.money, 9);
  assert.deepEqual(snapshot.counts, [1, 0, 0, 0]);
  assert.equal(snapshot.tools[0].x, 110);
  assert.equal(snapshot.tools[0].y, 111);
  assert.equal(snapshot.field.isCut(42, 173), true);
  assert.equal(snapshot.particles, false);
  assert.throws(() => restore('{"v":0}'), /Unsupported/);
});

test('camera preserves a zoom anchor and fits the entire field at minimum zoom', () => {
  const camera = new Camera(1024, 1024);
  camera.resize(390, 530);
  const anchor = camera.world(120, 130);
  camera.zoomAt(2, 120, 130);
  const next = camera.world(120, 130);
  assert.ok(Math.abs(next.x - anchor.x) < 1e-10);
  assert.ok(Math.abs(next.y - anchor.y) < 1e-10);
  camera.zoomAt(0.0001);
  const corner = camera.world(0, 0);
  const opposite = camera.world(390, 530);
  assert.ok(corner.x <= 0 && corner.y <= 0);
  assert.ok(opposite.x >= FIELD_SIZE && opposite.y >= FIELD_SIZE);
});

test('a cutting cycle reports its tool at the animation close and records the previous pose', () => {
  const game = new Game();
  const tool = game.tools[0];
  const x = tool.x;
  const angle = tool.angle;
  tool.clock = EQUIPMENT[0].interval - 0.016;
  const cuts = [];
  game.step(1 / 30, (col, row, source) => cuts.push({ col, row, source, phase: source.phase }));
  assert.ok(cuts.length > 0);
  for (const cut of cuts) {
    assert.equal(cut.source, tool);
    assert.ok(cut.phase < 0.1);
  }
  assert.equal(tool.previousX, x);
  assert.equal(tool.previousAngle, angle);
});

test('eased zoom combines rapid input and keeps the pointer anchored', () => {
  const camera = new Camera(1024, 1024);
  camera.resize(640, 400);
  const anchor = camera.world(120, 130);
  camera.easeZoom(0.8, 120, 130);
  camera.easeZoom(0.8, 120, 130);
  camera.update(0.05);
  assert.ok(camera.zoom < 13 && camera.zoom > 13 * 0.64);
  camera.update(0.2);
  const final = camera.world(120, 130);
  assert.ok(Math.abs(camera.zoom - 13 * 0.64) < 1e-10);
  assert.ok(Math.abs(final.x - anchor.x) < 1e-10);
  assert.ok(Math.abs(final.y - anchor.y) < 1e-10);
});
