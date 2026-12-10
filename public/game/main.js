import { Camera, DEFAULT_ZOOM, bindCamera } from './camera.js';
import { Renderer, sprite } from './render.js';
import { EQUIPMENT, Game, priceFor } from './simulation.js';
import { SAVE_KEY, restore, serialize } from './save.js';

const byId = id => document.getElementById(id);
const canvas = byId('field');
const status = byId('status');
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
  if (saveBlocked) return;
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
  card.innerHTML = '<canvas width="32" height="32" aria-hidden="true"></canvas><div><h3></h3><p></p></div><button type="button"></button>';
  card.querySelector('h3').textContent = equipment.name;
  const icon = card.querySelector('canvas').getContext('2d');
  icon.translate(16, 16);
  sprite(icon, type, 0.5);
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
  if (camera.zoom !== lastZoom) {
    zoom.textContent = Math.round(camera.zoom / DEFAULT_ZOOM * 100) + '%';
    lastZoom = camera.zoom;
  }
}

const resize = () => camera.resize(canvas.clientWidth, canvas.clientHeight);
new ResizeObserver(resize).observe(canvas);
resize();
bindCamera(canvas, camera, game, save);
byId('out').addEventListener('click', () => camera.zoomAt(1 / 1.55));
byId('in').addEventListener('click', () => camera.zoomAt(1.55));
byId('home').addEventListener('click', () => {
  camera.x = starter.x;
  camera.y = starter.y;
  camera.zoom = DEFAULT_ZOOM;
  camera.bound();
});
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

let previous = performance.now();
let accumulated = 0;
const step = 1 / 30;
const onCut = (x, y) => {
  if (game.particles) renderer.burst(x, y, camera);
};
function frame(now) {
  const dt = Math.min((now - previous) / 1000, 0.1);
  previous = now;
  if (!document.hidden) {
    accumulated += dt;
    while (accumulated >= step) {
      game.step(step, onCut);
      accumulated -= step;
    }
    renderer.draw(game, camera, dt);
    updateHud();
  }
  requestAnimationFrame(frame);
}
updateHud();
requestAnimationFrame(frame);
setInterval(() => { if (!document.hidden) save(); }, 7000);
addEventListener('pagehide', () => save());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) save();
  previous = performance.now();
  accumulated = 0;
});
