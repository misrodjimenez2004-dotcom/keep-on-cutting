import { clamp, FIELD_SIZE } from './field.js';

export const DEFAULT_ZOOM = 13;
const MAX_ZOOM = 31;

export class Camera {
  width = 1;
  height = 1;
  zoom = DEFAULT_ZOOM;

  constructor(x, y) {
    this.x = x;
    this.y = y;
  }

  get minZoom() {
    return Math.min(this.width, this.height) / (FIELD_SIZE * 1.06);
  }

  resize(width, height) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.zoom = clamp(this.zoom, this.minZoom, MAX_ZOOM);
    this.bound();
  }

  bound() {
    const halfWidth = Math.min(FIELD_SIZE / 2, this.width / (2 * this.zoom));
    const halfHeight = Math.min(FIELD_SIZE / 2, this.height / (2 * this.zoom));
    this.x = clamp(this.x, halfWidth, FIELD_SIZE - halfWidth);
    this.y = clamp(this.y, halfHeight, FIELD_SIZE - halfHeight);
  }

  world(x, y) {
    return { x: this.x + (x - this.width / 2) / this.zoom, y: this.y + (y - this.height / 2) / this.zoom };
  }

  zoomAt(factor, x = this.width / 2, y = this.height / 2, anchor = this.world(x, y)) {
    this.zoom = clamp(this.zoom * factor, this.minZoom, MAX_ZOOM);
    this.x = anchor.x - (x - this.width / 2) / this.zoom;
    this.y = anchor.y - (y - this.height / 2) / this.zoom;
    this.bound();
  }
}

function pinchData(points) {
  const [a, b] = points.values();
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, span: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
}

export function bindCamera(canvas, camera, game, onDrop) {
  const points = new Map();
  let offset = null;
  const local = event => {
    const bounds = canvas.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  };

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    const point = local(event);
    points.set(event.pointerId, point);
    canvas.setPointerCapture(event.pointerId);
    if (points.size === 1 && camera.zoom >= 1.6) {
      const world = camera.world(point.x, point.y);
      const limit = Math.max(1.8, (event.pointerType === 'touch' ? 21 : 12) / camera.zoom);
      let best = limit ** 2;
      for (const tool of game.tools) {
        const distance = (world.x - tool.x) ** 2 + (world.y - tool.y) ** 2;
        if (distance >= best) continue;
        best = distance;
        game.dragged = tool;
        offset = { x: tool.x - world.x, y: tool.y - world.y };
      }
    }
    if (points.size > 1 && game.dragged) {
      game.dragged = null;
      offset = null;
      onDrop();
    }
  });

  canvas.addEventListener('pointermove', event => {
    const previous = points.get(event.pointerId);
    if (!previous) return;
    const before = points.size > 1 ? pinchData(points) : null;
    const next = local(event);
    points.set(event.pointerId, next);
    if (before) {
      const after = pinchData(points);
      camera.zoomAt(after.span / before.span, after.x, after.y, camera.world(before.x, before.y));
    } else if (game.dragged) {
      const world = camera.world(next.x, next.y);
      game.reposition(game.dragged, world.x + offset.x, world.y + offset.y);
    } else {
      camera.x -= (next.x - previous.x) / camera.zoom;
      camera.y -= (next.y - previous.y) / camera.zoom;
      camera.bound();
    }
  });

  function end(event) {
    if (!points.delete(event.pointerId)) return;
    if (game.dragged) {
      game.dragged = null;
      offset = null;
      onDrop();
    }
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(event, end);
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    const point = local(event);
    const multiplier = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? camera.height : 1;
    camera.zoomAt(Math.exp(clamp(-event.deltaY * multiplier * 0.0016, -1, 1)), point.x, point.y);
  }, { passive: false });

  canvas.addEventListener('keydown', event => {
    const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const direction = directions[event.key];
    if (direction) {
      camera.x += direction[0] * 45 / camera.zoom;
      camera.y += direction[1] * 45 / camera.zoom;
      camera.bound();
    } else if (event.key === '+' || event.key === '=') camera.zoomAt(1.35);
    else if (event.key === '-') camera.zoomAt(1 / 1.35);
    else return;
    event.preventDefault();
  });
}
