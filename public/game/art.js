import { hash } from './field.js';
import { surface } from './terrain.js';

export const SPRITE_W = 42;
export const SPRITE_H = 34;
export const SPRITE_FRAMES = 20;

const INK = '#202c23';
const DARK_METAL = '#65706c';
const METAL = '#aebbb1';
const LIGHT_METAL = '#e7e7cf';

function px(ctx, color, x, y, width = 1, height = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, height);
}

function blade(ctx, length, angle, width, side) {
  const tipX = Math.round(Math.cos(angle) * length);
  const tipY = Math.round(Math.sin(angle) * length);
  for (let x = -3; x <= tipX; x++) {
    const t = (x + 3) / (tipX + 3);
    const y = Math.round(tipY * t);
    const thick = Math.max(1, Math.round(width * (1 - t * t)));
    px(ctx, INK, x, y - Math.floor(thick / 2) - 1, 1, thick + 2);
    if (x < tipX) {
      px(ctx, DARK_METAL, x, y - Math.floor(thick / 2), 1, thick);
      if (thick > 1) px(ctx, METAL, x, y - Math.floor(thick / 2), 1, thick - 1);
      px(ctx, LIGHT_METAL, x, y + (side < 0 ? 0 : -Math.floor(thick / 2)));
    }
  }
}

function grip(ctx, x, y, width, height, dark, color, glint) {
  px(ctx, INK, x + 1, y, width - 2, height);
  px(ctx, INK, x, y + 1, width, height - 2);
  px(ctx, dark, x + 1, y + 1, width - 2, height - 2);
  px(ctx, color, x + 1, y + 1, width - 2, height - 3);
  px(ctx, glint, x + 2, y + 1, width - 4);
  if (height > 5) px(ctx, INK, x + 3, y + 3, width - 6, height - 5);
}

function shears(ctx, type, phase) {
  const garden = type === 1;
  const open = Math.sin(Math.PI * phase) ** (garden ? 1.55 : 0.78);
  const length = garden ? 16 : 12;
  const gap = garden ? 4 + Math.round(open * 6) : 4 + Math.round(open * 4);
  for (const side of [1, -1]) {
    blade(ctx, length, side * (0.065 + open * (garden ? 0.44 : 0.50)), garden ? 4 : 3, side);
    for (let x = -13; x < -1; x++) {
      const y = Math.round(-side * gap * (-x - 1) / 12);
      px(ctx, INK, x, y - 2, 1, 5);
      px(ctx, DARK_METAL, x, y - 1, 1, 3);
      px(ctx, METAL, x, y - 1);
    }
    const y = -side * gap - (garden ? 2 : 4);
    if (garden) {
      grip(ctx, -18, y, 11, 5, '#865737', '#c48b4d', '#efd17a');
      px(ctx, '#654831', -15, y + 2, 1, 2);
      px(ctx, '#966344', -12, y + 2, 1, 2);
    } else grip(ctx, -15, y, 9, 8, '#914a3d', '#e37957', '#ffc081');
  }
  px(ctx, INK, -2, -2, 5, 5);
  px(ctx, '#a48453', -1, -1, 3, 3);
  px(ctx, '#f0d083', -1, -1, 2);
  px(ctx, '#624939', 0, 0);
}

function trimmer(ctx, phase) {
  px(ctx, INK, -8, -2, 21, 5);
  px(ctx, DARK_METAL, -7, -1, 19, 3);
  px(ctx, LIGHT_METAL, -6, -1, 17);
  px(ctx, INK, -6, -7, 4, 9);
  px(ctx, '#4c7771', -5, -6, 2, 6);
  px(ctx, INK, -18, -4, 12, 9);
  px(ctx, INK, -16, -6, 7, 13);
  px(ctx, '#376b64', -17, -3, 10, 8);
  px(ctx, '#5d9c83', -16, -5, 7, 8);
  px(ctx, '#9ec395', -15, -4, 5, 2);
  for (const x of [-15, -13, -11]) px(ctx, '#2d5957', x, 0, 1, 3);
  px(ctx, '#a4ae99', -17, 3, 4, 2);
  px(ctx, INK, 8, -4, 6, 9);
  px(ctx, '#567c71', 9, -3, 4, 7);
  const spinning = Math.PI * 4 * phase;
  for (const direction of [-1, 1]) {
    for (let l = 3; l <= 7; l++) {
      px(ctx, l > 5 ? '#c5df9b' : '#e2e8c5',
        13 + Math.round(Math.cos(spinning) * l * direction),
        Math.round(Math.sin(spinning) * l * direction));
    }
  }
  px(ctx, INK, 11, -2, 5, 5);
  px(ctx, '#8ba59a', 12, -1, 3, 3);
  px(ctx, LIGHT_METAL, 13, 0);
}

function mower(ctx, phase) {
  const shake = phase >= 0.48 && phase < 0.82 ? 1 : 0;
  px(ctx, INK, -19, -5, 14, 3);
  px(ctx, INK, -19, 3, 14, 3);
  px(ctx, INK, -20, -5, 3, 11);
  px(ctx, METAL, -18, -4, 13);
  px(ctx, METAL, -18, 4, 13);
  px(ctx, '#78837a', -19, -4, 2, 9);
  px(ctx, '#bd8a4a', -20, -2, 3, 5);
  for (const x of [-9, 7]) {
    for (const y of [-10, 6]) {
      px(ctx, INK, x, y, 6, 5);
      px(ctx, '#424b3e', x + 1, y + 1, 4, 3);
      px(ctx, '#77816a', x + (phase < 0.5 ? 2 : 3), y + 1, 1, 3);
    }
  }
  px(ctx, INK, -10, -6, 25, 13);
  px(ctx, INK, -8, -8, 21, 17);
  px(ctx, '#803f34', -9, -5, 23, 11);
  px(ctx, '#b8563e', -8, -7, 20, 14);
  px(ctx, '#da774a', -7, -6, 19, 11);
  px(ctx, '#f6ac66', -6, -6, 17, 2);
  px(ctx, '#bc5841', 10, -3, 3, 8);
  px(ctx, INK, -4, -4 + shake, 11, 9);
  px(ctx, '#63705a', -3, -3 + shake, 9, 7);
  px(ctx, '#919979', -2, -3 + shake, 7, 2);
  for (const x of [-2, 0, 2, 4]) px(ctx, '#353f35', x, shake, 1, 3);
  px(ctx, '#c3b57e', 5, -3 + shake, 2, 2);
  px(ctx, '#f4bc72', 10, 4, 3, 2);
}

export function drawTool(ctx, type, phase) {
  if (type < 2) shears(ctx, type, phase);
  else if (type === 2) trimmer(ctx, phase);
  else mower(ctx, phase);
}

export function makeSprites() {
  return Array.from({ length: 4 }, (_, type) => Array.from({ length: SPRITE_FRAMES }, (_, index) => {
    const art = surface(SPRITE_W, SPRITE_H);
    const ctx = art.getContext('2d');
    ctx.translate(SPRITE_W / 2, SPRITE_H / 2);
    drawTool(ctx, type, index / SPRITE_FRAMES);
    return art;
  }));
}

const GLYPHS = {
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  N: ['10001', '11001', '11001', '10101', '10011', '10011', '10001'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111']
};

function titleLine(ctx, words, y, scale, top, bottom) {
  const cells = [];
  const start = Math.round((ctx.canvas.width - (words.length * 6 - 1) * scale) / 2);
  [...words].forEach((letter, index) => GLYPHS[letter]?.forEach((row, cy) => {
    [...row].forEach((cell, cx) => {
      if (cell === '1') cells.push([start + (index * 6 + cx) * scale, y + cy * scale, cy]);
    });
  }));
  for (const [x, row] of cells) px(ctx, '#213c20', x - 2, row, scale + 4, scale + 5);
  for (const [x, row] of cells) px(ctx, '#3b5d2a', x, row + 2, scale, scale + 2);
  for (const [x, row, cy] of cells) {
    px(ctx, cy <= 3 ? top : bottom, x, row, scale, scale);
  }
}

export function drawLogo(canvas) {
  const ctx = canvas.getContext('2d');
  titleLine(ctx, 'KEEP ON', 11, 2, '#fff1c8', '#e8dc9d');
  titleLine(ctx, 'CUTTING', 31, 3, '#d9ef82', '#afcf55');
  for (let x = 17; x <= 146; x++) {
    const n = hash(x, 42);
    if (n % 4) continue;
    const length = 2 + n % 5;
    for (let y = 0; y < length; y++) {
      px(ctx, y === 0 ? '#3b5d2a' : '#789f40', x + Math.round(y * (n % 2 ? 0.5 : -0.5)), 55 - y);
    }
  }
  for (const x of [23, 141]) {
    px(ctx, '#426431', x, 48, 1, 8);
    px(ctx, '#f4e6ab', x - 2, 48, 5);
    px(ctx, '#f4e6ab', x, 46, 1, 5);
    px(ctx, '#efae5c', x, 48);
  }
  ctx.save();
  ctx.translate(135, 19);
  ctx.rotate(-0.18);
  ctx.scale(0.63, 0.63);
  drawTool(ctx, 0, 0.48);
  ctx.restore();
  const clean = ctx.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 3; i < clean.data.length; i += 4) clean.data[i] = clean.data[i] < 100 ? 0 : 255;
  ctx.putImageData(clean, 0, 0);
}
