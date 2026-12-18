export function hashStr(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const G = [
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export class Perlin {
  private p = new Uint8Array(512);
  constructor(rng: () => number) {
    const perm = new Uint8Array(256);
    for (let i = 0; i < 256; i++) perm[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const t = perm[i];
      perm[i] = perm[j];
      perm[j] = t;
    }
    for (let i = 0; i < 512; i++) this.p[i] = perm[i & 255];
  }
  private grad(ix: number, iy: number, dx: number, dy: number) {
    const h = this.p[this.p[ix & 255] + (iy & 255)] & 7;
    return G[h][0] * dx + G[h][1] * dy;
  }
  /** roughly in [-1,1] */
  noise2(x: number, y: number): number {
    const X = Math.floor(x);
    const Y = Math.floor(y);
    const xf = x - X;
    const yf = y - Y;
    const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
    const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
    const a = this.grad(X, Y, xf, yf);
    const b = this.grad(X + 1, Y, xf - 1, yf);
    const c = this.grad(X, Y + 1, xf, yf - 1);
    const d = this.grad(X + 1, Y + 1, xf - 1, yf - 1);
    const l1 = a + (b - a) * u;
    const l2 = c + (d - c) * u;
    return (l1 + (l2 - l1) * v) * 1.35;
  }
}
