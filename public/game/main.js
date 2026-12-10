import { Camera, DEFAULT_ZOOM, bindCamera } from './camera.js';
import { drawLogo } from './art.js';
import { drawShopIcon, Meadow, Renderer } from './render.js';
import { EQUIPMENT, Game, priceFor, SIMULATION_STEP } from './simulation.js';
import { SAVE_KEY, restore, serialize } from './save.js';

const byId = id => document.getElementById(id);
const canvas = byId('field');
const status = byId('status');
const gameView = byId('game');
const intro = byId('intro');
const menu = byId('menu');
const meadowCanvas = byId('meadow');
const rotate = byId('rotate');
const play = byId('play');
const portrait = matchMedia('(orientation: portrait) and (pointer: coarse), (orientation: portrait) and (max-width: 900px)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let mode = 'intro';
let menuTime = 0;
let game = new Game();
let saveBlocked = false;

try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) game = restore(raw);
} catch {
  saveBlocked = true;
  status.textContent = 'Saved progress could not be loaded';
}

const starter = game.tools[0];
const camera = new Camera(starter.x, starter.y);
const renderer = new Renderer(canvas);
const meadow = new Meadow(meadowCanvas);
drawLogo(byId('logo'));
const money = byId('money');
const total = byId('total');
const zoom = byId('zoom');
const dialog = byId('preferences');
const number = new Intl.NumberFormat(undefined);
const currency = value => '$' + number.format(value);
let lastMoney;
let lastCount;
let lastZoom;

function save(announce = false) {
  if (saveBlocked || mode !== 'game') return;
  try {
    localStorage.setItem(SAVE_KEY, serialize(game));
    status.textContent = announce ? 'Progress saved' : 'Progress saves on this device';
  } catch {
    status.textContent = 'Saving unavailable on this device';
  }
}

const cards = EQUIPMENT.map((equipment, type) => {
  const card = document.createElement('article');
  card.className = 'card';
  card.innerHTML = '<canvas width="48" height="42" aria-hidden="true"></canvas><div><h3></h3><p></p></div><button type="button"></button>';
  card.querySelector('h3').textContent = equipment.name;
  drawShopIcon(card.querySelector('canvas'), type);
  const button = card.querySelector('button');
  button.addEventListener('click', () => {
    if (!game.buy(type, camera.x, camera.y)) return;
    updateHud();
    save();
  });
  byId('stock').append(card);
  return { button, stats: card.querySelector('p'), count: -1 };
});

function updateHud() {
  const moneyChanged = game.money !== lastMoney;
  const countChanged = game.tools.length !== lastCount;
  if (moneyChanged) {
    money.textContent = currency(game.money);
    lastMoney = game.money;
  }
  if (countChanged) {
    total.textContent = number.format(game.tools.length) + (game.tools.length === 1 ? ' tool' : ' tools');
    lastCount = game.tools.length;
  }
  if (moneyChanged || countChanged) {
    for (const [type, card] of cards.entries()) {
      const count = game.counts[type];
      const price = priceFor(type, count);
      if (card.count !== count) {
        const displayPrice = Number.isFinite(price) ? currency(price) : '∞';
        card.button.textContent = 'Buy ' + displayPrice;
        card.button.setAttribute('aria-label', 'Buy ' + EQUIPMENT[type].name + ' for ' + displayPrice);
        card.stats.textContent = count + ' owned · ' + EQUIPMENT[type].speed + ' tiles/s';
        card.count = count;
      }
      card.button.disabled = !Number.isFinite(price) || game.money < price;
    }
  }
  const zoomLabel = Math.round(camera.zoom / DEFAULT_ZOOM * 100) + '%';
  if (zoomLabel !== lastZoom) {
    zoom.textContent = zoomLabel;
    lastZoom = zoomLabel;
  }
}

function resize() {
  camera.resize(canvas.clientWidth, canvas.clientHeight);
  meadow.width = Math.max(1, meadowCanvas.clientWidth);
  meadow.height = Math.max(1, meadowCanvas.clientHeight);
}
const observer = new ResizeObserver(resize);
observer.observe(canvas);
observer.observe(meadowCanvas);
resize();

function syncOrientation() {
  const needsRotation = mode !== 'intro' && portrait.matches;
  rotate.hidden = !needsRotation;
  gameView.inert = needsRotation || mode !== 'game';
  menu.inert = needsRotation || mode !== 'menu';
  if (needsRotation) {
    if (dialog.open) dialog.close();
    save();
  }
}
portrait.addEventListener('change', syncOrientation);
reducedMotion.addEventListener('change', () => { camera.reduced = reducedMotion.matches; });
camera.reduced = reducedMotion.matches;

bindCamera(canvas, camera, game, () => save());
byId('out').addEventListener('click', () => camera.easeZoom(1 / 1.55));
byId('in').addEventListener('click', () => camera.easeZoom(1.55));
byId('home').addEventListener('click', () => camera.center(starter.x, starter.y));
byId('settings').addEventListener('click', () => dialog.showModal());
byId('save').addEventListener('click', () => {
  save(true);
  dialog.close();
});
byId('particles').checked = game.particles;
byId('particles').addEventListener('change', event => {
  game.particles = event.target.checked;
  save();
});

setTimeout(() => {
  intro.classList.add('leaving');
  mode = 'menu';
  syncOrientation();
  setTimeout(() => { intro.hidden = true; }, 360);
}, 1640);

play.addEventListener('click', () => {
  if (mode !== 'menu' || portrait.matches) return;
  mode = 'game';
  syncOrientation();
  menu.classList.add('leaving');
  setTimeout(() => { menu.hidden = true; }, 400);
});

let previous = performance.now();
let accumulated = 0;
const step = SIMULATION_STEP;
const onCut = (x, y, tool) => {
  if (game.particles && !reducedMotion.matches) renderer.burst(x, y, camera, tool);
};

function frame(now) {
  const dt = Math.max(0, Math.min((now - previous) / 1000, 0.1));
  previous = now;
  if (!document.hidden && !portrait.matches) {
    if (mode === 'game') {
      camera.update(dt);
      accumulated += dt;
      while (accumulated >= step) {
        game.step(step, onCut);
        accumulated -= step;
      }
      renderer.draw(game, camera, dt, accumulated / step, reducedMotion.matches);
      updateHud();
    } else {
      menuTime += dt;
      meadow.draw(menuTime, reducedMotion.matches);
    }
  } else {
    accumulated = 0;
  }
  requestAnimationFrame(frame);
}

updateHud();
requestAnimationFrame(frame);
setInterval(() => { if (!document.hidden && !portrait.matches) save(); }, 7000);
addEventListener('pagehide', () => save());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) save();
  previous = performance.now();
  accumulated = 0;
});
