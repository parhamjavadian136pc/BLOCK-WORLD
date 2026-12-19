import { B, H, SOLID, W, WATER_LEVEL } from "./data.ts";
import { Perlin, hashStr, mulberry32 } from "./noise.ts";

export class World {
  tiles = new Uint8Array(W * H);
  /** first y with a light-blocking (solid) tile in each column */
  top = new Int16Array(W);
  /** original terrain surface height per column */
  surf = new Int16Array(W);
  seed: number;
  seedText: string;
  spawnX = W / 2;
  spawnY = 30;
  waterActive = new Set<number>();

  constructor(seedText: string) {
    this.seedText = seedText;
    this.seed = hashStr(seedText);
    this.generate();
  }

  get(x: number, y: number): number {
    if (x < 0 || x >= W) return B.BEDROCK;
    if (y < 0) return B.AIR;
    if (y >= H) return B.BEDROCK;
    return this.tiles[y * W + x];
  }

  isSolid(x: number, y: number): boolean {
    return SOLID[this.get(x, y)] === 1;
  }

  set(x: number, y: number, id: number) {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    this.tiles[y * W + x] = id;
    this.recomputeTop(x);
  }

  recomputeTop(x: number) {
    let y = 0;
    while (y < H && SOLID[this.tiles[y * W + x]] !== 1) y++;
    this.top[x] = y;
  }

  wake(x: number, y: number) {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    if (this.tiles[y * W + x] === B.WATER) this.waterActive.add(y * W + x);
  }

  wakeAround(x: number, y: number) {
    this.wake(x, y);
    this.wake(x - 1, y);
    this.wake(x + 1, y);
    this.wake(x, y - 1);
    this.wake(x, y + 1);
  }

  /** Make water fall. Returns true if anything moved. */
  tickWater(): boolean {
    if (this.waterActive.size === 0) return false;
    const list = Array.from(this.waterActive).slice(0, 600);
    for (const i of list) this.waterActive.delete(i);
    let moved = false;
    for (const i of list) {
      if (this.tiles[i] !== B.WATER) continue;
      const x = i % W;
      const y = (i - x) / W;
      if (y + 1 < H && this.tiles[i + W] === B.AIR) {
        this.tiles[i] = B.AIR;
        this.tiles[i + W] = B.WATER;
        this.wake(x, y + 1);
        this.wake(x, y - 1);
        this.wake(x - 1, y);
        this.wake(x + 1, y);
        moved = true;
      }
    }
    return moved;
  }

  private generate() {
    const rng = mulberry32(this.seed);
    const pn = new Perlin(rng);
    const pn2 = new Perlin(rng);
    const t = this.tiles;

    // --- heights
    for (let x = 0; x < W; x++) {
      const mask = (pn.noise2(x * 0.005 + 50, 7.3) + 1) / 2; // 0..1 mountainousness
      let h =
        40 +
        pn.noise2(x * 0.011, 3.1) * (10 + mask * 14) +
        pn.noise2(x * 0.04 + 100, 9.7) * 4 +
        pn.noise2(x * 0.11 + 200, 1.3) * 1.2;
      h = Math.max(18, Math.min(80, h));
      this.surf[x] = Math.floor(h);
    }
    // soften the spawn area
    const mid = W >> 1;
    const midH = this.surf[mid];
    for (let x = mid - 14; x <= mid + 14; x++) {
      const k = 1 - Math.abs(x - mid) / 15;
      this.surf[x] = Math.round(this.surf[x] * (1 - k * 0.8) + Math.min(midH, WATER_LEVEL - 3) * k * 0.8);
    }

    // --- fill columns
    for (let x = 0; x < W; x++) {
      const s = this.surf[x];
      const beach = s >= WATER_LEVEL - 1;
      const dirtDepth = 4 + Math.floor((pn.noise2(x * 0.2, 55) + 1) * 1.5);
      for (let y = s; y < H; y++) {
        const d = y - s;
        let id: number = B.STONE;
        if (y >= H - 1) id = B.BEDROCK;
        else if (y >= H - 3 && rng() < 0.5) id = B.BEDROCK;
        else if (d === 0) id = beach ? B.SAND : B.GRASS;
        else if (d < dirtDepth) id = beach ? B.SAND : B.DIRT;
        t[y * W + x] = id;
      }
      for (let y = WATER_LEVEL; y < s; y++) t[y * W + x] = B.WATER;
    }

    // --- caves
    for (let x = 1; x < W - 1; x++) {
      const s = this.surf[x];
      const underLake = s > WATER_LEVEL - 2;
      for (let y = s + 3; y < H - 3; y++) {
        const d = y - s;
        if (underLake && d < 9) continue;
        const idx = y * W + x;
        const cur = t[idx];
        if (cur === B.WATER || cur === B.BEDROCK) continue;
        const n1 = pn2.noise2(x * 0.045, y * 0.07);
        const taper = Math.min(1, (d - 2) / 9);
        let carve = Math.abs(n1) < 0.055 * taper + 0.004;
        if (!carve && d > 14) {
          const n3 = pn2.noise2(x * 0.03 + 300, y * 0.045 + 300);
          const n4 = pn.noise2(x * 0.1 + 20, y * 0.1 + 20);
          if (n3 > 0.36 + n4 * 0.05) carve = true;
        }
        if (carve) t[idx] = B.AIR;
      }
    }

    // --- ores
    const vein = (id: number, count: number, minD: number, maxD: number, size: [number, number]) => {
      for (let k = 0; k < count; k++) {
        const x = 2 + Math.floor(rng() * (W - 4));
        const y = this.surf[x] + minD + Math.floor(rng() * (maxD - minD));
        if (y >= H - 3) continue;
        let cx = x;
        let cy = y;
        const n = size[0] + Math.floor(rng() * (size[1] - size[0]));
        for (let i = 0; i < n; i++) {
          if (cx > 0 && cx < W - 1 && cy > 0 && cy < H - 3 && t[cy * W + cx] === B.STONE) t[cy * W + cx] = id;
          const r = rng();
          if (r < 0.25) cx++;
          else if (r < 0.5) cx--;
          else if (r < 0.75) cy++;
          else cy--;
        }
      }
    };
    vein(B.COAL_ORE, 420, 3, 80, [5, 12]);
    vein(B.IRON_ORE, 260, 10, 80, [4, 9]);
    vein(B.GOLD_ORE, 90, 30, 90, [3, 6]);
    // Diamonds are scarce and only appear in the deepest stone layers.
    vein(B.DIAMOND_ORE, 36, 52, 84, [2, 4]);

    // --- trees
    let last = -10;
    for (let x = 6; x < W - 6; x++) {
      const s = this.surf[x];
      if (t[s * W + x] !== B.GRASS) continue;
      if (x - last < 4) continue;
      if (Math.abs(x - mid) < 3) continue;
      if (rng() > 0.16) continue;
      if (t[(s - 1) * W + x] !== B.AIR) continue;
      last = x;
      const hgt = 4 + Math.floor(rng() * 3);
      for (let i = 1; i <= hgt; i++) t[(s - i) * W + x] = B.WOOD;
      const cy = s - hgt;
      for (let dy = -2; dy <= 1; dy++) {
        const half = dy === -2 || dy === 1 ? 1 : 2;
        for (let dx = -half; dx <= half; dx++) {
          const idx = (cy + dy) * W + x + dx;
          if (t[idx] === B.AIR) {
            if (Math.abs(dx) === 2 && dy === 0 && rng() < 0.2) continue;
            t[idx] = B.LEAVES;
          }
        }
      }
    }

    for (let x = 0; x < W; x++) this.recomputeTop(x);

    // --- spawn
    let best = mid;
    for (let o = 0; o < 200; o++) {
      let found = false;
      for (const sx of [mid + o, mid - o]) {
        const s = this.surf[sx];
        if (s <= WATER_LEVEL - 2 && t[(s - 1) * W + sx] === B.AIR && t[s * W + sx] === B.GRASS) {
          best = sx;
          found = true;
          break;
        }
      }
      if (found) break;
    }
    this.spawnX = best + 0.5;
    this.spawnY = this.surf[best] - 2;
    // clear any leaves/wood at spawn
    for (let y = this.surf[best] - 4; y < this.surf[best]; y++) {
      for (let x = best - 1; x <= best + 1; x++) {
        const id = t[y * W + x];
        if (id === B.WOOD || id === B.LEAVES) t[y * W + x] = B.AIR;
      }
    }
    for (let x = 0; x < W; x++) this.recomputeTop(x);
  }

  // ---- serialization (RLE + base64)
  encode(): string {
    const out: number[] = [];
    const t = this.tiles;
    let i = 0;
    while (i < t.length) {
      const v = t[i];
      let n = 1;
      while (i + n < t.length && t[i + n] === v && n < 255) n++;
      out.push(v, n);
      i += n;
    }
    const bytes = Uint8Array.from(out);
    let s = "";
    for (let k = 0; k < bytes.length; k += 8192) {
      s += String.fromCharCode.apply(null, Array.from(bytes.subarray(k, k + 8192)));
    }
    return btoa(s);
  }

  decode(data: string): boolean {
    try {
      const s = atob(data);
      let p = 0;
      for (let i = 0; i < s.length; i += 2) {
        const v = s.charCodeAt(i);
        const n = s.charCodeAt(i + 1);
        for (let k = 0; k < n; k++) {
          if (p >= this.tiles.length) return false;
          this.tiles[p++] = v;
        }
      }
      if (p !== this.tiles.length) return false;
      for (let x = 0; x < W; x++) this.recomputeTop(x);
      this.waterActive.clear();
      return true;
    } catch {
      return false;
    }
  }
}
