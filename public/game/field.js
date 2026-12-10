export const FIELD_SIZE = 2048;
export const CHUNK = 32;
export const CHUNKS = FIELD_SIZE / CHUNK;
const AREA = CHUNK * CHUNK;

export const GRASS = {
  short: { health: 1 },
  regular: { health: 1 },
  tall: { health: 2 },
  dense: { health: 4 }
};

export function hash(x, y) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return (n ^ (n >>> 16)) >>> 0;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export class Field {
  chunks = new Map();
  cleared = 0;

  get grassType() { return GRASS.regular; }

  isCut(x, y) {
    const chunk = this.chunks.get((y >> 5) * CHUNKS + (x >> 5));
    const tile = (y & 31) * CHUNK + (x & 31);
    return !!chunk && (chunk.count === AREA || !!(chunk.bits[tile >> 3] & (1 << (tile & 7))));
  }

  cut(x, y) {
    if (x < 0 || y < 0 || x >= FIELD_SIZE || y >= FIELD_SIZE) return false;
    const id = (y >> 5) * CHUNKS + (x >> 5);
    let chunk = this.chunks.get(id);
    if (!chunk) {
      chunk = { bits: new Uint8Array(AREA / 8), count: 0 };
      this.chunks.set(id, chunk);
    }
    if (chunk.count === AREA) return false;
    const tile = (y & 31) * CHUNK + (x & 31);
    const mask = 1 << (tile & 7);
    if (chunk.bits[tile >> 3] & mask) return false;
    chunk.bits[tile >> 3] |= mask;
    chunk.count++;
    this.cleared++;
    if (chunk.count === AREA) chunk.bits = null;
    return true;
  }

  remainingNear(x, y, seed, maxRing = CHUNKS - 1) {
    if (this.cleared === FIELD_SIZE ** 2) return null;
    const cx = Math.floor(x / CHUNK);
    const cy = Math.floor(y / CHUNK);
    for (let ring = 0; ring <= maxRing; ring++) {
      for (let row = Math.max(0, cy - ring); row <= Math.min(CHUNKS - 1, cy + ring); row++) {
        const edgeRow = Math.abs(row - cy) === ring;
        const left = edgeRow ? Math.max(0, cx - ring) : cx - ring;
        const right = edgeRow ? Math.min(CHUNKS - 1, cx + ring) : cx + ring;
        const stride = edgeRow ? 1 : ring * 2;
        for (let col = left; col <= right; col += stride) {
          if (col < 0 || col >= CHUNKS) continue;
          const chunk = this.chunks.get(row * CHUNKS + col);
          if (chunk?.count === AREA) continue;
          const start = hash(seed + col, row) % AREA;
          for (let i = 0; i < AREA; i++) {
            const tile = (start + i) % AREA;
            const tx = col * CHUNK + tile % CHUNK;
            const ty = row * CHUNK + (tile >> 5);
            if (!this.isCut(tx, ty)) return { x: tx + 0.5, y: ty + 0.5 };
          }
        }
      }
    }
    return null;
  }

  encode() {
    return Array.from(this.chunks, ([id, chunk]) => [
      id, chunk.bits ? btoa(String.fromCharCode(...chunk.bits)) : null
    ]);
  }

  static decode(entries) {
    const field = new Field();
    for (const [id, data] of entries) {
      if (!Number.isInteger(id) || id < 0 || id >= CHUNKS ** 2 || field.chunks.has(id)) throw new Error('Invalid chunk');
      const bits = data === null ? null : Uint8Array.from(atob(data), char => char.charCodeAt(0));
      if (bits && bits.length !== AREA / 8) throw new Error('Invalid chunk length');
      let count = bits ? 0 : AREA;
      if (bits) {
        for (let byte of bits) {
          while (byte) {
            byte &= byte - 1;
            count++;
          }
        }
      }
      if (count) field.chunks.set(id, { count, bits: count === AREA ? null : bits });
      field.cleared += count;
    }
    return field;
  }
}
