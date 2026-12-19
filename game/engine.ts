import { B, BLOCKS, COST, H, I, INV_SIZE, ITEMS, RECIPES, SOLID, TILE, W, WATER_LEVEL, dropFor, type ArmorSlot } from "./data";
import { canMineTier, getArmoredDamage, getSwimJumpVelocity, isDiamondOre, swapEquippedItem } from "./mechanics";
import { isValidAdminCode } from "./admin";
import { ANIMAL_KINDS, getAnimalBody, getAnimalFleeDirection, isAnimalKind } from "./animals";
import { World } from "./world";
import { atlas, blockColor, crackFrames, getIconCanvas, initSprites } from "./sprites";
import { sfx } from "./audio";
import { mulberry32 } from "./noise";

export interface Slot {
  id: number;
  n: number;
}
export interface Settings {
  volume: number;
  particles: boolean;
  showFps: boolean;
  zoom: "far" | "normal" | "close";
  shake: boolean;
}
export type Mode = "menu" | "play" | "paused" | "inventory" | "dead" | "won";

export interface Snapshot {
  mode: Mode;
  health: number;
  hunger: number;
  breath: number;
  underwater: boolean;
  sel: number;
  inv: (Slot | null)[];
  cursor: Slot | null;
  day: number;
  clock: string;
  altitude: number;
  fps: number;
  toast: string;
  toastKey: number;
  daylight: number;
  hurt: number;
  stats: { mined: number; kills: number; placed: number; crafted: number };
  armor: Record<ArmorSlot, Slot | null>;
  isAdmin: boolean;
  isWon: boolean;
  hasSave: boolean;
  seed: string;
}

interface Body {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  onGround: boolean;
  hitWall: boolean;
}
interface Player extends Body {
  facing: 1 | -1;
  health: number;
  hunger: number;
  breath: number;
  invuln: number;
  peakY: number;
  wasAir: boolean;
  walkT: number;
  swing: number;
  attackCd: number;
  regenT: number;
  hungerAcc: number;
  starveT: number;
  drownT: number;
  inWater: boolean;
  headWater: boolean;
  eatCd: number;
  placeCd: number;
  moving: boolean;
  stepT: number;
}
interface Mob extends Body {
  kind: "zombie" | "slime" | "cow" | "sheep" | "chicken";
  hp: number;
  maxHp: number;
  face: 1 | -1;
  cd: number;
  hurt: number;
  hopT: number;
  wander: number;
  wdir: number;
  groanT: number;
  burnT: number;
}
interface Drop extends Body {
  id: number;
  n: number;
  age: number;
  delay: number;
}
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  grav: number;
}
interface Cloud {
  x: number;
  y: number;
  sp: number;
  par: number;
  rows: [number, number][];
  s: number;
}

type RGB = [number, number, number];
const SAVE_KEY = "blockworld_save_v1";
const SET_KEY = "blockworld_settings_v1";
const DAY_LEN = 300;
const REACH = 5.5;

export const DEFAULT_SETTINGS: Settings = { volume: 0.6, particles: true, showFps: false, zoom: "normal", shake: true };

const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgb = (c: RGB, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function calcDaylight(u: number) {
  let d: number;
  if (u < 0.1) d = 0.4 + 0.6 * smooth(0, 0.1, u);
  else if (u < 0.48) d = 1;
  else if (u < 0.62) d = 1 - 0.88 * smooth(0.48, 0.62, u);
  else if (u < 0.92) d = 0.12;
  else d = 0.12 + 0.28 * smooth(0.92, 1, u);
  const bump = (x: number, c: number, w: number) => Math.max(0, 1 - Math.abs(x - c) / w);
  const dawn = Math.min(u, 1 - u);
  const orange = Math.max(bump(u, 0.56, 0.1), bump(dawn, 0, 0.07) * 0.8);
  return { d, orange };
}

export class Game {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  w = 800;
  h = 600;
  zoom = 2;
  ts = 32;
  settings: Settings = { ...DEFAULT_SETTINGS };

  world: World;
  mode: Mode = "menu";
  player!: Player;
  inv: (Slot | null)[] = new Array(INV_SIZE).fill(null);
  sel = 0;
  cursor: Slot | null = null;
  drops: Drop[] = [];
  mobs: Mob[] = [];
  parts: Particle[] = [];
  clouds: Cloud[] = [];
  stars: { x: number; y: number; p: number }[] = [];

  time = 0.15;
  day = 1;
  daylight = 1;
  orange = 0;
  t = 0;
  stats = { mined: 0, kills: 0, placed: 0, crafted: 0 };
  armor: Record<ArmorSlot, Slot | null> = { head: null, chest: null, legs: null, feet: null };
  isAdmin = false;
  cam = { x: W / 2, y: 40 };
  camPx = 0;
  camPy = 0;
  shake = 0;
  hurtFlash = 0;
  toastText = "";
  toastKey = 0;
  seen = new Set<string>();

  keys = new Set<string>();
  mouse = { x: 0, y: 0, left: false, right: false, inside: false };
  mining: { tx: number; ty: number; prog: number; chipT: number } | null = null;
  target = { tx: 0, ty: 0, ok: false };

  private last = 0;
  private fpsAcc = 0;
  private fpsN = 0;
  fps = 60;
  private waterT = 0;
  private spawnT = 3;
  private saveT = 0;
  private menuT = 0;
  private raf = 0;
  private lightCanvas = document.createElement("canvas");
  private glowCanvas = document.createElement("canvas");
  private lightBuf = { sky: new Uint8Array(0), blk: new Uint8Array(0), cost: new Uint8Array(0), q: new Int32Array(0) };
  private disposers: (() => void)[] = [];

  constructor(canvas: HTMLCanvasElement) {
    initSprites();
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false })!;
    this.loadSettings();
    this.world = new World("menu" + Math.floor(Math.random() * 1000));
    this.resetPlayer();
    this.time = 0.5;
    this.initScenery();
    this.resize();
    this.bind();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.disposers.forEach((f) => f());
  }

  // ------------------------------------------------------------ setup
  private initScenery() {
    const r = mulberry32(99);
    this.clouds = [];
    for (let i = 0; i < 12; i++) {
      const rows: [number, number][] = [];
      const wTop = 3 + Math.floor(r() * 4);
      const wMid = wTop + 3 + Math.floor(r() * 5);
      rows.push([Math.floor((wMid - wTop) / 2) + Math.floor(r() * 2), wTop]);
      rows.push([0, wMid]);
      rows.push([1 + Math.floor(r() * 2), wMid - 2 - Math.floor(r() * 2)]);
      this.clouds.push({ x: r() * 3000, y: 0.04 + r() * 0.34, sp: 8 + r() * 14, par: 0.05 + r() * 0.15, rows, s: 0.8 + r() * 0.6 });
    }
    this.stars = [];
    for (let i = 0; i < 110; i++) this.stars.push({ x: r(), y: r() * 0.7, p: r() * 6 });
  }

  private loadSettings() {
    try {
      const s = localStorage.getItem(SET_KEY);
      if (s) this.settings = { ...DEFAULT_SETTINGS, ...JSON.parse(s) };
    } catch {
      /* ignore */
    }
    sfx.setVolume(this.settings.volume);
  }

  applySettings(s: Settings) {
    this.settings = s;
    sfx.setVolume(s.volume);
    try {
      localStorage.setItem(SET_KEY, JSON.stringify(s));
    } catch {
      /* ignore */
    }
    this.resize();
  }

  resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = this.canvas.clientWidth || window.innerWidth;
    const ch = this.canvas.clientHeight || window.innerHeight;
    this.canvas.width = Math.max(320, Math.floor(cw * dpr));
    this.canvas.height = Math.max(240, Math.floor(ch * dpr));
    this.w = this.canvas.width;
    this.h = this.canvas.height;
    const div = this.settings.zoom === "far" ? 620 : this.settings.zoom === "close" ? 320 : 450;
    this.zoom = Math.max(1.35, Math.min(5.5, Math.min(this.h / div, this.w / (div * 1.3))));
    this.ts = TILE * this.zoom;
    this.ctx.imageSmoothingEnabled = false;
  };

  private bind() {
    const on = <K extends keyof WindowEventMap>(t: K, f: (e: WindowEventMap[K]) => void) => {
      window.addEventListener(t, f as EventListener);
      this.disposers.push(() => window.removeEventListener(t, f as EventListener));
    };
    on("resize", this.resize);
    on("keydown", (e) => {
      if (e.target instanceof HTMLInputElement) return;
      this.keys.add(e.code);
      if (this.mode === "play" || this.mode === "inventory") {
        if (e.code === "Space" || e.code.startsWith("Arrow") || e.code === "Tab") e.preventDefault();
        if (e.code.startsWith("Digit") && e.code !== "Digit0") {
          this.sel = parseInt(e.code.slice(5), 10) - 1;
          sfx.click();
        }
        if (e.code === "KeyQ" && this.mode === "play") this.dropSelected(e.shiftKey);
      }
    });
    on("keyup", (e) => this.keys.delete(e.code));
    on("blur", () => {
      this.keys.clear();
      this.mouse.left = this.mouse.right = false;
    });
    on("mousemove", (e) => {
      // Ignore movement over HUD buttons so they do not steal the selected touch aim point.
      if (e.target !== this.canvas) {
        this.mouse.inside = false;
        return;
      }
      const r = this.canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      this.mouse.x = ((e.clientX - r.left) / r.width) * this.w;
      this.mouse.y = ((e.clientY - r.top) / r.height) * this.h;
      this.mouse.inside = true;
    });
    on("mouseup", (e) => {
      if (e.button === 0) this.mouse.left = false;
      if (e.button === 2) this.mouse.right = false;
    });
    const c = this.canvas;
    const md = (e: MouseEvent) => {
      sfx.init();
      if (this.mode !== "play") return;
      const r = c.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * this.w;
      this.mouse.y = ((e.clientY - r.top) / r.height) * this.h;
      if (e.button === 0) this.mouse.left = true;
      if (e.button === 2) this.mouse.right = true;
      e.preventDefault();
    };
    const cm = (e: Event) => e.preventDefault();
    const wh = (e: WheelEvent) => {
      if (this.mode !== "play") return;
      this.sel = (this.sel + (e.deltaY > 0 ? 1 : 8)) % 9;
      e.preventDefault();
    };
    c.addEventListener("mousedown", md);
    c.addEventListener("contextmenu", cm);
    c.addEventListener("wheel", wh, { passive: false });
    this.disposers.push(() => {
      c.removeEventListener("mousedown", md);
      c.removeEventListener("contextmenu", cm);
      c.removeEventListener("wheel", wh);
    });
    on("beforeunload", () => this.save());
    on("pagehide", () => this.save());
  }

  // ------------------------------------------------------------ game flow
  hasSave() {
    try {
      return localStorage.getItem(SAVE_KEY) !== null;
    } catch {
      return false;
    }
  }

  private resetPlayer() {
    this.player = {
      x: this.world.spawnX - 0.3,
      y: this.world.spawnY - 0.2,
      w: 0.6,
      h: 1.8,
      vx: 0,
      vy: 0,
      onGround: false,
      hitWall: false,
      facing: 1,
      health: 20,
      hunger: 20,
      breath: 10,
      invuln: 0,
      peakY: this.world.spawnY,
      wasAir: false,
      walkT: 0,
      swing: 0,
      attackCd: 0,
      regenT: 0,
      hungerAcc: 0,
      starveT: 0,
      drownT: 0,
      inWater: false,
      headWater: false,
      eatCd: 0,
      placeCd: 0,
      moving: false,
      stepT: 0,
    };
    this.cam.x = this.player.x;
    this.cam.y = this.player.y;
  }

  private clearEntities() {
    this.drops = [];
    this.mobs = [];
    this.parts = [];
    this.mining = null;
    this.cursor = null;
  }

  newGame(seedText?: string) {
    sfx.init();
    const seed = seedText && seedText.trim() ? seedText.trim() : String(Math.floor(Math.random() * 900000 + 100000));
    this.world = new World(seed);
    this.inv = new Array(INV_SIZE).fill(null);
    this.sel = 0;
    this.time = 0.12;
    this.day = 1;
    this.stats = { mined: 0, kills: 0, placed: 0, crafted: 0 };
    this.armor = { head: null, chest: null, legs: null, feet: null };
    this.isAdmin = false;
    this.seen.clear();
    this.clearEntities();
    this.resetPlayer();
    this.mode = "play";
    this.mouse.left = this.mouse.right = false;
    this.toast("Tap a block to aim, then hold Break. Select a block and hold Place. Open your inventory to craft!");
    this.save();
  }

  continueGame(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const s = JSON.parse(raw);
      const world = new World(s.seed);
      if (!world.decode(s.tiles)) return false;
      this.world = world;
      this.clearEntities();
      this.resetPlayer();
      const p = this.player;
      p.x = s.px;
      p.y = s.py;
      p.health = s.health;
      p.hunger = s.hunger;
      p.peakY = p.y;
      this.inv = new Array(INV_SIZE).fill(null);
      (s.inv as (Slot | null)[]).forEach((sl, i) => {
        if (i < INV_SIZE && sl && ITEMS[sl.id]) this.inv[i] = { id: sl.id, n: sl.n };
      });
      this.sel = s.sel ?? 0;
      this.time = s.time ?? 0.2;
      this.day = s.day ?? 1;
      this.stats = s.stats ?? this.stats;
      this.armor = { head: null, chest: null, legs: null, feet: null, ...(s.armor ?? {}) };
      this.isAdmin = Boolean(s.isAdmin);
      this.seen = new Set(s.seen ?? []);
      for (let x = 0; x < W; x++)
        for (let y = 0; y < H; y++) if (world.tiles[y * W + x] === B.WATER) world.waterActive.add(y * W + x);
      this.cam.x = p.x;
      this.cam.y = p.y;
      this.mode = s.isWon ? "won" : "play";
      this.toast(s.isWon ? "Diamond found. Adventure complete!" : "Welcome back!");
      return true;
    } catch {
      return false;
    }
  }

  save() {
    if (this.mode === "menu" || this.mode === "dead") return;
    try {
      const p = this.player;
      const data = {
        v: 1,
        seed: this.world.seedText,
        tiles: this.world.encode(),
        px: p.x,
        py: p.y,
        health: p.health,
        hunger: p.hunger,
        inv: this.inv,
        sel: this.sel,
        time: this.time,
        day: this.day,
        stats: this.stats,
        armor: this.armor,
        isAdmin: this.isAdmin,
        isWon: this.mode === "won",
        seen: Array.from(this.seen),
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      /* storage full or unavailable */
    }
  }

  resetWorld() {
    try {
      localStorage.removeItem(SAVE_KEY);
    } catch {
      /* ignore */
    }
    if (this.mode !== "menu") this.newGame();
    else this.world = new World("menu" + Math.floor(Math.random() * 1000));
  }

  quitToMenu() {
    this.closeInventory();
    this.save();
    this.mode = "menu";
    this.mouse.left = this.mouse.right = false;
    this.clearEntities();
    this.world = new World("menu" + Math.floor(Math.random() * 1000));
    this.time = 0.5;
  }

  pause() {
    if (this.mode === "play") {
      this.mode = "paused";
      this.mouse.left = this.mouse.right = false;
      this.save();
    }
  }
  resume() {
    if (this.mode === "paused") this.mode = "play";
  }
  toggleInventory() {
    if (this.mode === "play") {
      this.mode = "inventory";
      this.mouse.left = this.mouse.right = false;
      this.mining = null;
      sfx.click();
    } else if (this.mode === "inventory") this.closeInventory();
  }
  closeInventory() {
    if (this.mode !== "inventory") return;
    if (this.cursor) {
      const left = this.addItem(this.cursor.id, this.cursor.n);
      if (left > 0) this.spawnDrop(this.player.x + 0.3, this.player.y + 0.5, this.cursor.id, left, 0.5);
      this.cursor = null;
    }
    this.mode = "play";
  }

  respawn() {
    this.clearEntities();
    this.resetPlayer();
    this.player.hunger = 16;
    this.mode = "play";
    this.mouse.left = this.mouse.right = false;
    this.save();
  }

  toast(msg: string) {
    this.toastText = msg;
    this.toastKey++;
  }
  private hint(key: string, msg: string) {
    if (this.seen.has(key)) return;
    this.seen.add(key);
    this.toast(msg);
  }

  // ------------------------------------------------------------ inventory
  equipArmorFromInventory(index: number): boolean {
    const item = this.inv[index];
    if (!item) return false;
    const slot = ITEMS[item.id]?.armorSlot;
    if (!slot) return false;
    const swap = swapEquippedItem(this.armor[slot], item);
    this.armor[slot] = swap.equipped;
    this.inv[index] = swap.returned;
    sfx.click();
    this.save();
    return true;
  }

  unequipArmor(slot: ArmorSlot): boolean {
    const item = this.armor[slot];
    if (!item) return false;
    const left = this.addItem(item.id, item.n);
    if (left > 0) this.spawnDrop(this.player.x + 0.3, this.player.y + 0.5, item.id, left, 0.2);
    this.armor[slot] = null;
    sfx.click();
    this.save();
    return true;
  }

  activateAdmin(code: string): boolean {
    if (!isValidAdminCode(code)) {
      this.toast("Invalid admin code.");
      return false;
    }
    this.isAdmin = true;
    this.player.health = 20;
    this.player.hunger = 20;
    this.toast("ADMIN MODE ENABLED · No damage · Free building");
    this.save();
    return true;
  }

  addItem(id: number, n: number): number {
    const max = ITEMS[id].stack;
    for (let i = 0; i < INV_SIZE && n > 0; i++) {
      const s = this.inv[i];
      if (s && s.id === id && s.n < max) {
        const m = Math.min(n, max - s.n);
        s.n += m;
        n -= m;
      }
    }
    for (let i = 0; i < INV_SIZE && n > 0; i++) {
      if (!this.inv[i]) {
        const m = Math.min(n, max);
        this.inv[i] = { id, n: m };
        n -= m;
      }
    }
    return n;
  }
  countItem(id: number) {
    let c = 0;
    for (const s of this.inv) if (s && s.id === id) c += s.n;
    return c;
  }
  removeItem(id: number, n: number) {
    for (let i = INV_SIZE - 1; i >= 0 && n > 0; i--) {
      const s = this.inv[i];
      if (s && s.id === id) {
        const m = Math.min(n, s.n);
        s.n -= m;
        n -= m;
        if (s.n <= 0) this.inv[i] = null;
      }
    }
  }
  canCraft(i: number) {
    return RECIPES[i].ins.every(([id, n]) => this.countItem(id) >= n);
  }
  craft(i: number) {
    const r = RECIPES[i];
    if (!this.canCraft(i)) return;
    r.ins.forEach(([id, n]) => this.removeItem(id, n));
    const left = this.addItem(r.out, r.n);
    if (left > 0) this.spawnDrop(this.player.x + 0.3, this.player.y + 0.5, r.out, left, 0);
    this.stats.crafted++;
    sfx.craft();
    if (r.out === I.W_PICK) this.hint("pick", "Wooden Pickaxe! Select it on the hotbar and mine stone & coal.");
  }
  clickSlot(i: number, right: boolean) {
    const s = this.inv[i];
    const c = this.cursor;
    sfx.click();
    if (!right) {
      if (!c) {
        if (s) {
          this.cursor = s;
          this.inv[i] = null;
        }
      } else if (!s) {
        this.inv[i] = c;
        this.cursor = null;
      } else if (s.id === c.id && ITEMS[s.id].stack > 1) {
        const m = Math.min(c.n, ITEMS[s.id].stack - s.n);
        s.n += m;
        c.n -= m;
        if (c.n <= 0) this.cursor = null;
      } else {
        this.inv[i] = c;
        this.cursor = s;
      }
    } else {
      if (!c) {
        if (s) {
          const half = Math.ceil(s.n / 2);
          this.cursor = { id: s.id, n: half };
          s.n -= half;
          if (s.n <= 0) this.inv[i] = null;
        }
      } else if (!s) {
        this.inv[i] = { id: c.id, n: 1 };
        c.n--;
        if (c.n <= 0) this.cursor = null;
      } else if (s.id === c.id && s.n < ITEMS[s.id].stack) {
        s.n++;
        c.n--;
        if (c.n <= 0) this.cursor = null;
      } else {
        this.inv[i] = c;
        this.cursor = s;
      }
    }
  }
  quickMove(i: number) {
    const s = this.inv[i];
    if (!s) return;
    this.inv[i] = null;
    const range = i < 9 ? [9, INV_SIZE] : [0, 9];
    const max = ITEMS[s.id].stack;
    for (let k = range[0]; k < range[1] && s.n > 0; k++) {
      const t = this.inv[k];
      if (t && t.id === s.id && t.n < max) {
        const m = Math.min(s.n, max - t.n);
        t.n += m;
        s.n -= m;
      }
    }
    for (let k = range[0]; k < range[1] && s.n > 0; k++) {
      if (!this.inv[k]) {
        this.inv[k] = { id: s.id, n: s.n };
        s.n = 0;
      }
    }
    if (s.n > 0) this.inv[i] = s;
    sfx.click();
  }
  private dropSelected(all: boolean) {
    const s = this.inv[this.sel];
    if (!s) return;
    const n = all ? s.n : 1;
    const p = this.player;
    this.spawnDrop(p.x + p.w / 2, p.y + 0.6, s.id, n, 1.2, p.facing);
    s.n -= n;
    if (s.n <= 0) this.inv[this.sel] = null;
  }
  get held(): Slot | null {
    return this.inv[this.sel];
  }

  snapshot(): Snapshot {
    const p = this.player;
    const hours = (6 + this.time * 24) % 24;
    const hh = Math.floor(hours);
    const mm = Math.floor((hours - hh) * 60);
    return {
      mode: this.mode,
      health: p.health,
      hunger: p.hunger,
      breath: p.breath,
      underwater: p.headWater,
      sel: this.sel,
      inv: this.inv.map((s) => (s ? { ...s } : null)),
      cursor: this.cursor ? { ...this.cursor } : null,
      day: this.day,
      clock: `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`,
      altitude: Math.round(WATER_LEVEL - (p.y + p.h)),
      fps: this.fps,
      toast: this.toastText,
      toastKey: this.toastKey,
      daylight: this.daylight,
      hurt: this.hurtFlash,
      stats: { ...this.stats },
      armor: { ...this.armor },
      isAdmin: this.isAdmin,
      isWon: this.mode === "won",
      hasSave: this.hasSave(),
      seed: this.world.seedText,
    };
  }

  // ------------------------------------------------------------ main loop
  private loop = (now: number) => {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.fpsAcc += dt;
    this.fpsN++;
    if (this.fpsAcc >= 0.5) {
      this.fps = Math.round(this.fpsN / this.fpsAcc);
      this.fpsAcc = 0;
      this.fpsN = 0;
    }
    try {
      this.update(dt);
      this.render();
    } catch (err) {
      console.error(err);
    }
    this.raf = requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    if (this.mode === "paused" || this.mode === "dead" || this.mode === "won") {
      if (this.mode === "dead" || this.mode === "won") this.updateParticles(dt);
      return;
    }
    this.t += dt;
    // day/night
    this.time += dt / DAY_LEN;
    if (this.time >= 1) {
      this.time -= 1;
      this.day++;
      if (this.mode !== "menu") this.toast(`Day ${this.day} begins`);
    }
    const dn = calcDaylight(this.time);
    this.daylight = dn.d;
    this.orange = dn.orange;

    if (this.mode === "menu") {
      this.menuT += dt;
      const mx = 140 + 120 * (0.5 + 0.5 * Math.sin(this.menuT * 0.05));
      const sy = this.world.surf[Math.floor(mx)] - 4;
      this.cam.x += (mx - this.cam.x) * Math.min(1, dt * 2);
      this.cam.y += (sy - this.cam.y) * Math.min(1, dt * 2);
      this.updateParticles(dt);
      return;
    }

    const p = this.player;
    this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.5);
    this.shake = Math.max(0, this.shake - dt * 2);

    this.updatePlayer(dt);
    if (this.mode === "play") this.updateActions(dt);
    this.updateMobs(dt);
    this.updateDrops(dt);
    this.updateParticles(dt);

    // water flow
    this.waterT += dt;
    if (this.waterT > 0.12) {
      this.waterT = 0;
      this.world.tickWater();
    }

    // camera
    const tx = p.x + p.w / 2 + p.facing * 1.2;
    const ty = p.y + p.h / 2 - 0.3;
    const k = 1 - Math.exp(-6 * dt);
    this.cam.x += (tx - this.cam.x) * k;
    this.cam.y += (ty - this.cam.y) * k;

    // autosave
    this.saveT += dt;
    if (this.saveT > 20) {
      this.saveT = 0;
      this.save();
    }

    if (this.daylight < 0.3 && this.time > 0.6 && this.time < 0.64) this.hint("night" + this.day, "Night falls... monsters appear in the dark. Build a shelter or fight!");
  }

  // ------------------------------------------------------------ physics
  private collide(b: Body): boolean {
    const x0 = Math.floor(b.x);
    const x1 = Math.floor(b.x + b.w - 1e-5);
    const y0 = Math.floor(b.y);
    const y1 = Math.floor(b.y + b.h - 1e-5);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (SOLID[this.world.get(x, y)]) return true;
    return false;
  }

  private move(b: Body, dt: number) {
    const steps = Math.max(1, Math.ceil((Math.max(Math.abs(b.vx), Math.abs(b.vy)) * dt) / 0.35));
    const sd = dt / steps;
    b.onGround = false;
    b.hitWall = false;
    for (let i = 0; i < steps; i++) {
      b.x += b.vx * sd;
      if (this.collide(b)) {
        if (b.vx > 0) b.x = Math.floor(b.x + b.w) - b.w - 1e-4;
        else if (b.vx < 0) b.x = Math.floor(b.x) + 1 + 1e-4;
        b.vx = 0;
        b.hitWall = true;
      }
      b.y += b.vy * sd;
      if (this.collide(b)) {
        if (b.vy > 0) {
          b.y = Math.floor(b.y + b.h) - b.h - 1e-4;
          b.onGround = true;
        } else if (b.vy < 0) b.y = Math.floor(b.y) + 1 + 1e-4;
        b.vy = 0;
      }
    }
    if (b.y > H + 10) b.y = 0;
  }

  private waterAt(x: number, y: number) {
    return this.world.get(Math.floor(x), Math.floor(y)) === B.WATER;
  }

  private updatePlayer(dt: number) {
    const p = this.player;
    const k = this.keys;
    const canMove = this.mode === "play";
    const left = canMove && (k.has("KeyA") || k.has("ArrowLeft"));
    const right = canMove && (k.has("KeyD") || k.has("ArrowRight"));
    const run = canMove && (k.has("ShiftLeft") || k.has("ShiftRight"));
    const jump = canMove && (k.has("Space") || k.has("KeyW") || k.has("ArrowUp"));
    const dir = (right ? 1 : 0) - (left ? 1 : 0);

    const wasInWater = p.inWater;
    p.inWater = this.waterAt(p.x + p.w / 2, p.y + p.h * 0.65);
    p.headWater = this.waterAt(p.x + p.w / 2, p.y + 0.35);
    if (p.inWater && !wasInWater && p.vy > 4) {
      sfx.splash();
      this.burst(p.x + p.w / 2, p.y + p.h * 0.7, "rgb(150,200,255)", 14, 4, 2, 0.6, 14);
      p.peakY = p.y;
    }

    const maxSpeed = (run && p.hunger > 0 ? 7.6 : 4.6) * (p.inWater ? 0.55 : 1);
    const target = dir * maxSpeed;
    const accel = p.onGround ? 16 : p.inWater ? 6 : 7;
    p.vx += (target - p.vx) * Math.min(1, accel * dt);
    if (dir !== 0) p.facing = dir > 0 ? 1 : -1;
    p.moving = dir !== 0;

    const swimming = p.inWater || p.headWater;
    if (jump && swimming) {
      p.vy = getSwimJumpVelocity(p.vy, dt, true, true);
      p.onGround = false;
    } else if (jump && p.onGround) {
      p.vy = -11.2;
      p.onGround = false;
      sfx.jump();
      this.burst(p.x + p.w / 2, p.y + p.h, this.groundColor(p), 4, 2, 2, 0.35, 8);
    }
    p.vy += (swimming ? 8 : 40) * dt;
    p.vy = Math.min(p.vy, swimming ? 2.5 : 30);

    this.move(p, dt);

    // fall damage
    if (!p.onGround) {
      if (!p.wasAir || p.y < p.peakY) p.peakY = p.y;
      p.wasAir = true;
      if (p.inWater) p.peakY = p.y;
    } else {
      if (p.wasAir) {
        const dist = p.y - p.peakY;
        if (dist > 4 && !p.inWater) {
          const dmg = Math.floor(dist - 3);
          this.hurtPlayer(dmg, 0, 0);
          this.burst(p.x + p.w / 2, p.y + p.h, this.groundColor(p), 10, 4, 3, 0.5, 14);
        } else if (dist > 1.5) {
          sfx.land();
        }
      }
      p.wasAir = false;
      p.peakY = p.y;
    }

    // animation
    if (p.moving && p.onGround) {
      p.walkT += dt * (run ? 14 : 10);
      p.stepT -= dt;
      if (p.stepT <= 0) {
        p.stepT = run ? 0.22 : 0.34;
        sfx.noise(0.03, 0.04, 500);
        if (run && this.settings.particles) this.burst(p.x + p.w / 2 - p.facing * 0.2, p.y + p.h, this.groundColor(p), 2, 1.5, 2, 0.4, 6);
      }
    } else if (!p.moving) p.walkT += (Math.round(p.walkT / Math.PI) * Math.PI - p.walkT) * Math.min(1, dt * 12);
    if (!p.onGround && !p.inWater) p.walkT += dt * 3;

    p.invuln = Math.max(0, p.invuln - dt);
    p.attackCd = Math.max(0, p.attackCd - dt);
    p.eatCd = Math.max(0, p.eatCd - dt);
    p.placeCd = Math.max(0, p.placeCd - dt);

    // breath
    if (p.headWater) {
      p.breath = Math.max(0, p.breath - dt);
      if (p.breath <= 0) {
        p.drownT -= dt;
        if (p.drownT <= 0) {
          p.drownT = 1;
          this.hurtPlayer(2, 0, 0);
        }
      }
    } else {
      p.breath = Math.min(10, p.breath + dt * 5);
      p.drownT = 0.5;
    }

    // hunger & regeneration
    const mining = this.mining !== null;
    if (!this.isAdmin) {
      p.hungerAcc += dt * (0.02 + (run && p.moving ? 0.05 : 0) + (mining ? 0.012 : 0));
      if (p.hungerAcc >= 1) {
        p.hungerAcc -= 1;
        p.hunger = Math.max(0, p.hunger - 1);
        if (p.hunger === 6) this.hint("hungry", "You're getting hungry! Eat apples (from leaves) or raw meat.");
      }
    }
    if (p.hunger >= 16 && p.health < 20) {
      p.regenT += dt;
      if (p.regenT > 3) {
        p.regenT = 0;
        p.health = Math.min(20, p.health + 1);
        p.hungerAcc += 0.25;
      }
    } else if (p.hunger <= 0 && !this.isAdmin) {
      p.starveT += dt;
      if (p.starveT > 4) {
        p.starveT = 0;
        if (p.health > 2) this.hurtPlayer(1, 0, 0, true);
      }
    } else p.regenT = 0;

    p.swing = Math.max(0, p.swing - dt * 4);
  }

  private groundColor(p: Body) {
    const id = this.world.get(Math.floor(p.x + p.w / 2), Math.floor(p.y + p.h + 0.1));
    return blockColor[id] || "#999";
  }

  hurtPlayer(dmg: number, kx: number, ky: number, silent = false) {
    const p = this.player;
    if (this.isAdmin || this.mode === "dead" || this.mode === "won" || dmg <= 0) return;
    const defense = Object.values(this.armor).reduce((sum, item) => sum + (item ? ITEMS[item.id]?.defense ?? 0 : 0), 0);
    dmg = getArmoredDamage(dmg, defense);
    if (!silent && p.invuln > 0) return;
    p.health -= dmg;
    p.invuln = silent ? p.invuln : 0.7;
    this.hurtFlash = 1;
    this.shake = this.settings.shake ? 0.35 : 0;
    p.vx += kx;
    if (ky) p.vy = ky;
    sfx.hurt();
    this.burst(p.x + p.w / 2, p.y + p.h / 2, "rgb(200,30,40)", 10, 4, 3, 0.6, 12);
    if (p.health <= 0) {
      p.health = 0;
      this.mode = "dead";
      this.mouse.left = this.mouse.right = false;
      this.mining = null;
      sfx.die();
    }
  }

  // ------------------------------------------------------------ player actions
  private mineTime(b: number) {
    const info = BLOCKS[b];
    const it = this.held ? ITEMS[this.held.id] : null;
    let speed = 1;
    if (it?.tool && it.tool.kind === info.tool) speed = it.tool.speed;
    return info.hardness / speed;
  }
  private canMine(b: number) {
    const info = BLOCKS[b];
    if (info.hardness === Infinity) return false;
    if (info.tool !== "pick" || info.tier === 0) return true;
    const it = this.held ? ITEMS[this.held.id] : null;
    const tier = it?.tool && it.tool.kind === "pick" ? it.tool.tier : 0;
    return canMineTier(info.tier, tier);
  }

  screenToTile(sx: number, sy: number) {
    const wx = (sx + this.camPx) / this.ts;
    const wy = (sy + this.camPy) / this.ts;
    return { wx, wy, tx: Math.floor(wx), ty: Math.floor(wy) };
  }

  private updateActions(dt: number) {
    const p = this.player;
    const m = this.mouse;
    const { wx, wy, tx, ty } = this.screenToTile(m.x, m.y);
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;
    const dist = Math.hypot(tx + 0.5 - pcx, ty + 0.5 - pcy);
    this.target = { tx, ty, ok: dist <= REACH };

    if (m.left || m.right) p.facing = wx >= pcx ? 1 : -1;

    // ---- left: attack or mine
    if (m.left) {
      const mob = this.mobAt(wx, wy);
      if (mob && Math.hypot(mob.x + mob.w / 2 - pcx, mob.y + mob.h / 2 - pcy) <= 4.6) {
        this.mining = null;
        if (p.attackCd <= 0) this.attackMob(mob);
      } else if (this.target.ok) {
        const b = this.world.get(tx, ty);
        if (b !== B.AIR && b !== B.WATER) {
          if (!this.canMine(b)) {
            if (!this.mining || this.mining.tx !== tx || this.mining.ty !== ty) {
              const need = BLOCKS[b].tier === 1 ? "a pickaxe" : BLOCKS[b].tier === 2 ? "a stone pickaxe" : "an iron pickaxe";
              this.toast(b === B.BEDROCK ? "Bedrock can't be broken." : `You need ${need} in your hand (craft one with E).`);
            }
            this.mining = { tx, ty, prog: 0, chipT: 0 };
            p.swing = Math.max(p.swing, 0.6);
          } else {
            if (!this.mining || this.mining.tx !== tx || this.mining.ty !== ty) this.mining = { tx, ty, prog: 0, chipT: 0 };
            const mi = this.mining;
            mi.prog += dt / Math.max(0.05, this.mineTime(b));
            mi.chipT -= dt;
            p.swing = 1;
            if (mi.chipT <= 0) {
              mi.chipT = 0.16;
              sfx.mine();
              this.burst(tx + 0.5, ty + 0.5, blockColor[b] || "#888", 3, 3, 2, 0.45, 14, 0.4);
            }
            if (mi.prog >= 1) {
              this.breakBlock(tx, ty, true);
              this.mining = null;
            }
          }
        } else this.mining = null;
      } else this.mining = null;
    } else this.mining = null;

    // ---- right: eat or place
    if (m.right && p.placeCd <= 0) {
      const slot = this.held;
      const it = slot ? ITEMS[slot.id] : null;
      if (it?.food !== undefined) {
        if (p.eatCd <= 0 && (p.hunger < 20 || (it.heal && p.health < 20))) {
          p.hunger = Math.min(20, p.hunger + it.food);
          if (it.heal) p.health = Math.min(20, p.health + it.heal);
          if (!this.isAdmin) {
            slot!.n--;
            if (slot!.n <= 0) this.inv[this.sel] = null;
          }
          p.eatCd = 0.6;
          p.placeCd = 0.6;
          p.swing = 1;
          sfx.eat();
          this.burst(pcx + p.facing * 0.3, p.y + 0.5, "rgb(230,80,60)", 6, 2, 2, 0.5, 8);
        } else if (p.eatCd <= 0) {
          this.toast("You're not hungry.");
          p.eatCd = 1;
        }
      } else if (it?.block !== undefined && this.target.ok) {
        if (this.tryPlace(tx, ty, it.block)) {
          if (!this.isAdmin) {
            slot!.n--;
            if (slot!.n <= 0) this.inv[this.sel] = null;
          }
          p.placeCd = 0.17;
          p.swing = 0.8;
          this.stats.placed++;
          sfx.place();
        }
      }
    }
  }

  private tryPlace(tx: number, ty: number, block: number): boolean {
    const w = this.world;
    const cur = w.get(tx, ty);
    if (tx < 0 || tx >= W || ty < 1 || ty >= H - 1) return false;
    if (cur !== B.AIR && cur !== B.WATER && cur !== B.LEAVES) return false;
    if (SOLID[block]) {
      const t: Body = { x: tx, y: ty, w: 1, h: 1, vx: 0, vy: 0, onGround: false, hitWall: false };
      if (this.overlap(this.player, t)) return false;
      for (const m of this.mobs) if (this.overlap(m, t)) return false;
    }
    const nb = [w.get(tx - 1, ty), w.get(tx + 1, ty), w.get(tx, ty - 1), w.get(tx, ty + 1)];
    const supported = nb.some((id) => id !== B.AIR && id !== B.WATER && id !== B.TORCH && id !== B.LEAVES);
    const backwall = tx >= 0 && tx < W && ty > w.surf[tx] + 1;
    if (block === B.TORCH) {
      const solidNb = SOLID[nb[0]] || SOLID[nb[1]] || SOLID[nb[3]];
      if (!solidNb && !backwall) return false;
    } else if (!supported && !backwall && !nb.some((id) => id === B.LEAVES)) return false;
    w.set(tx, ty, block);
    w.wakeAround(tx, ty);
    this.burst(tx + 0.5, ty + 0.5, blockColor[block] || "#999", 4, 2, 2, 0.3, 6);
    return true;
  }

  private overlap(a: Body, b: Body) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  breakBlock(tx: number, ty: number, drop: boolean) {
    const w = this.world;
    const id = w.get(tx, ty);
    if (id === B.AIR || id === B.BEDROCK) return;
    w.set(tx, ty, B.AIR);
    w.wakeAround(tx, ty);
    this.stats.mined++;
    sfx.breakBlock();
    this.burst(tx + 0.5, ty + 0.5, blockColor[id] || "#888", 14, 5, 3, 0.8, 16);
    if (drop) {
      const d = dropFor(id, Math.random);
      if (d) this.spawnDrop(tx + 0.5, ty + 0.5, d.id, d.n, 0);
    }
    if (isDiamondOre(id, B.DIAMOND_ORE)) {
      this.mode = "won";
      this.mouse.left = this.mouse.right = false;
      this.mining = null;
      this.toast("DIAMOND FOUND! This adventure is complete.");
      this.save();
    }
    if (id === B.WOOD) this.hint("wood", "Great! Press E, then craft Wooden Planks and Sticks.");
    if (id === B.STONE) this.hint("stone", "Stone! Craft a Stone Pickaxe to dig for iron. Coal + stick = torches.");
    // remove unsupported torches
    for (const [dx, dy] of [
      [0, -1],
      [-1, 0],
      [1, 0],
      [0, 1],
    ]) {
      const nx = tx + dx;
      const ny = ty + dy;
      if (w.get(nx, ny) === B.TORCH) {
        const sup = w.isSolid(nx - 1, ny) || w.isSolid(nx + 1, ny) || w.isSolid(nx, ny + 1) || ny > w.surf[nx] + 1;
        if (!sup) {
          w.set(nx, ny, B.AIR);
          this.spawnDrop(nx + 0.5, ny + 0.5, B.TORCH, 1, 0);
        }
      }
    }
  }

  private mobAt(wx: number, wy: number): Mob | null {
    for (const m of this.mobs) {
      if (wx >= m.x - 0.25 && wx <= m.x + m.w + 0.25 && wy >= m.y - 0.25 && wy <= m.y + m.h + 0.25) return m;
    }
    return null;
  }

  private attackMob(m: Mob) {
    const p = this.player;
    if (isAnimalKind(m.kind)) {
      const away = getAnimalFleeDirection(p.x + p.w / 2 - (m.x + m.w / 2), 99);
      m.face = away > 0 ? 1 : -1;
      m.wdir = away;
      m.wander = 2.2;
      m.vx = away * 4.8;
      if (m.onGround) m.vy = -4.8;
      p.attackCd = 0.25;
      p.swing = 0.35;
      this.toast("The animal got startled and ran away!");
      return;
    }
    const it = this.held ? ITEMS[this.held.id] : null;
    const dmg = it?.tool ? it.tool.dmg : 2;
    const dir = m.x + m.w / 2 > p.x + p.w / 2 ? 1 : -1;
    m.hp -= dmg;
    m.hurt = 0.35;
    m.vx = dir * 7;
    m.vy = -5;
    p.attackCd = 0.42;
    p.swing = 1;
    sfx.hit();
    this.burst(m.x + m.w / 2, m.y + m.h / 2, m.kind === "zombie" ? "rgb(110,170,90)" : "rgb(100,220,100)", 8, 4, 3, 0.5, 12);
    if (m.hp <= 0) this.killMob(m);
  }

  private killMob(m: Mob) {
    this.mobs = this.mobs.filter((o) => o !== m);
    this.stats.kills++;
    this.burst(m.x + m.w / 2, m.y + m.h / 2, m.kind === "zombie" ? "rgb(90,150,80)" : "rgb(90,210,90)", 22, 6, 3, 0.9, 14);
    if (m.kind === "zombie") {
      if (Math.random() < 0.6) this.spawnDrop(m.x + m.w / 2, m.y + 0.8, I.MEAT, 1, 0);
      if (Math.random() < 0.15) this.spawnDrop(m.x + m.w / 2, m.y + 0.8, I.IRON, 1, 0);
    } else if (Math.random() < 0.6) this.spawnDrop(m.x + m.w / 2, m.y + 0.4, I.COAL, 1 + Math.floor(Math.random() * 2), 0);
  }

  // ------------------------------------------------------------ mobs
  private updateMobs(dt: number) {
    const p = this.player;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;
    const night = this.daylight < 0.45;

    this.spawnT -= dt;
    if (this.spawnT <= 0 && this.mode === "play") {
      this.spawnT = night ? 2.2 : 4;
      this.trySpawn(night);
    }

    for (const m of this.mobs.slice()) {
      const mcx = m.x + m.w / 2;
      const mcy = m.y + m.h / 2;
      const dx = pcx - mcx;
      const dy = pcy - mcy;
      const near = Math.abs(dx) < 22 && Math.abs(dy) < 12;
      m.cd = Math.max(0, m.cd - dt);
      m.hurt = Math.max(0, m.hurt - dt);
      const inWater = this.waterAt(mcx, m.y + m.h * 0.6);

      if (m.kind === "zombie") {
        let dir = 0;
        if (near && this.mode !== "dead") dir = Math.sign(dx);
        else {
          m.wander -= dt;
          if (m.wander <= 0) {
            m.wander = 1.5 + Math.random() * 3;
            m.wdir = [-1, 0, 1][Math.floor(Math.random() * 3)];
          }
          dir = m.wdir;
        }
        if (Math.abs(dx) < 0.3 && near) dir = 0;
        if (m.hurt <= 0) m.vx += (dir * 2.3 - m.vx) * Math.min(1, 8 * dt);
        if (dir !== 0) m.face = dir > 0 ? 1 : -1;
        if ((m.hitWall || (inWater && near)) && m.onGround && dir !== 0) m.vy = -10.5;
        if (inWater) m.vy = Math.max(m.vy - 30 * dt, -3);
        m.groanT -= dt;
        if (near && m.groanT <= 0) {
          m.groanT = 6 + Math.random() * 6;
          if (Math.abs(dx) < 14) sfx.groan();
        }
      } else if (isAnimalKind(m.kind)) {
        // Peaceful animals wander around grass and quickly run away from the player.
        const fleeDir = getAnimalFleeDirection(dx);
        m.wander -= dt;
        if (fleeDir !== 0) {
          m.wdir = fleeDir;
          m.wander = Math.max(m.wander, 0.45);
        } else if (m.wander <= 0) {
          m.wander = 1.8 + Math.random() * 3.2;
          m.wdir = [-1, 0, 1][Math.floor(Math.random() * 3)];
        }
        const dir = fleeDir !== 0 ? fleeDir : m.wdir;
        const speed = fleeDir !== 0 ? 3.5 : 1.1;
        if (m.hurt <= 0) m.vx += (dir * speed - m.vx) * Math.min(1, 5.5 * dt);
        if (dir !== 0) m.face = dir > 0 ? 1 : -1;
        if (m.hitWall && m.onGround && dir !== 0) m.vy = m.kind === "chicken" ? -5.2 : -7;
        if (m.kind === "chicken") {
          m.hopT -= dt;
          if (m.onGround && (m.hopT <= 0 || fleeDir !== 0)) {
            m.hopT = 0.9 + Math.random() * 0.8;
            m.vy = fleeDir !== 0 ? -5.4 : -3.2;
          }
        }
        if (inWater) m.vy = Math.max(m.vy - 24 * dt, -2.5);
      } else {
        // slime
        m.hopT -= dt;
        if (m.onGround) {
          m.vx *= Math.max(0, 1 - 10 * dt);
          if (m.hopT <= 0) {
            m.hopT = 0.8 + Math.random() * 0.9;
            const dir = near ? Math.sign(dx) : Math.random() < 0.5 ? -1 : 1;
            m.vx = dir * (near ? 3.8 : 2);
            m.vy = -9 - Math.random() * 1.5;
            m.face = dir >= 0 ? 1 : -1;
          }
        }
        if (inWater) m.vy = Math.max(m.vy - 30 * dt, -3);
      }
      m.vy += 36 * dt;
      m.vy = Math.min(m.vy, 25);
      this.move(m, dt);

      // sunlight burn
      const cxTile = Math.floor(mcx);
      const exposed = this.world.top[clamp(cxTile, 0, W - 1)] > Math.floor(m.y) && !inWater;
      if (!isAnimalKind(m.kind) && this.daylight > 0.55 && exposed) {
        m.burnT += dt;
        if (m.burnT > 0.5) {
          m.burnT = 0;
          m.hp -= 2;
          m.hurt = 0.2;
          if (m.hp <= 0) {
            this.mobs = this.mobs.filter((o) => o !== m);
            this.burst(mcx, mcy, "rgb(255,140,40)", 18, 4, 3, 0.8, -2);
            continue;
          }
        }
        if (Math.random() < dt * 14) this.burst(mcx, m.y + 0.4, Math.random() < 0.5 ? "rgb(255,150,40)" : "rgb(80,80,80)", 1, 1, 3, 0.7, -4);
      }

      // contact damage
      const hb: Body = { ...m, x: m.x + 0.1, w: m.w - 0.2, y: m.y + 0.1, h: m.h - 0.2 };
      if (!isAnimalKind(m.kind) && m.cd <= 0 && this.overlap(p, hb) && p.invuln <= 0 && this.mode === "play") {
        m.cd = 1;
        const dir = pcx > mcx ? 1 : -1;
        this.hurtPlayer(m.kind === "zombie" ? 3 : 2, dir * 7, -6);
      }

      if (Math.abs(dx) > 70 || Math.abs(dy) > 60) this.mobs = this.mobs.filter((o) => o !== m);
    }
  }

  private trySpawn(night: boolean) {
    if (!night) {
      this.trySpawnAnimal();
      return;
    }
    const p = this.player;
    const w = this.world;
    const surfaceCap = night ? 7 : 0;
    const caveCap = 4;
    const nSurface = this.mobs.filter((m) => w.top[clamp(Math.floor(m.x), 0, W - 1)] > m.y).length;
    const nCave = this.mobs.length - nSurface;
    const underground = Math.random() < 0.5;
    if (underground) {
      if (nCave >= caveCap) return;
      for (let tries = 0; tries < 12; tries++) {
        const x = Math.floor(p.x + (Math.random() < 0.5 ? -1 : 1) * (10 + Math.random() * 18));
        const y = Math.floor(p.y + (Math.random() - 0.5) * 30);
        if (x < 2 || x >= W - 2 || y < 2 || y >= H - 4) continue;
        if (y < w.top[x] + 4) continue;
        if (w.get(x, y) !== B.AIR || w.get(x, y - 1) !== B.AIR || !w.isSolid(x, y + 1)) continue;
        if (Math.hypot(x - p.x, y - p.y) < 10) continue;
        this.spawnMob(Math.random() < 0.5 ? "zombie" : "slime", x + 0.5, y);
        return;
      }
    } else {
      if (nSurface >= surfaceCap) return;
      for (let tries = 0; tries < 8; tries++) {
        const x = Math.floor(p.x + (Math.random() < 0.5 ? -1 : 1) * (18 + Math.random() * 14));
        if (x < 2 || x >= W - 2) continue;
        const y = w.top[x] - 1;
        if (y < 2 || w.get(x, y) !== B.AIR || w.get(x, y - 1) !== B.AIR) continue;
        this.spawnMob(Math.random() < 0.7 ? "zombie" : "slime", x + 0.5, y - 1);
        return;
      }
    }
  }

  private trySpawnAnimal() {
    const w = this.world;
    const animalCount = this.mobs.filter((m) => isAnimalKind(m.kind)).length;
    if (animalCount >= 7 || Math.random() > 0.72) return;
    for (let tries = 0; tries < 10; tries++) {
      const x = Math.floor(this.player.x + (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 15));
      if (x < 2 || x >= W - 2) continue;
      const groundY = w.top[x];
      if (groundY < 2 || groundY >= H - 2) continue;
      if (w.get(x, groundY) !== B.GRASS) continue;
      if (w.get(x, groundY - 1) !== B.AIR || w.get(x, groundY - 2) !== B.AIR) continue;
      if (Math.abs(x - this.player.x) < 7) continue;
      const kind = ANIMAL_KINDS[Math.floor(Math.random() * ANIMAL_KINDS.length)];
      this.spawnMob(kind, x + 0.5, groundY - 1);
      return;
    }
  }

  private spawnMob(kind: "zombie" | "slime" | "cow" | "sheep" | "chicken", x: number, y: number) {
    const z = kind === "zombie";
    const animal = isAnimalKind(kind);
    const body = animal ? getAnimalBody(kind) : null;
    const hp = z ? 14 : animal ? 1 : 10;
    const w = z ? 0.6 : body?.w ?? 0.9;
    const h = z ? 1.8 : body?.h ?? 0.9;
    this.mobs.push({
      kind,
      x: x - w / 2,
      y: z ? y - 0.8 : y + (animal ? 1 - h : 0.1),
      w,
      h,
      vx: 0,
      vy: 0,
      onGround: false,
      hitWall: false,
      hp,
      maxHp: hp,
      face: Math.random() < 0.5 ? 1 : -1,
      cd: 0.5,
      hurt: 0,
      hopT: 1,
      wander: 0,
      wdir: 0,
      groanT: 3 + Math.random() * 5,
      burnT: 0,
    });
  }

  // ------------------------------------------------------------ drops & particles
  spawnDrop(x: number, y: number, id: number, n: number, delay: number, dir = 0) {
    this.drops.push({
      x: x - 0.15,
      y: y - 0.15,
      w: 0.3,
      h: 0.3,
      vx: dir ? dir * 5 : (Math.random() - 0.5) * 3,
      vy: dir ? -3 : -3 - Math.random() * 2,
      onGround: false,
      hitWall: false,
      id,
      n,
      age: 0,
      delay,
    });
  }

  private updateDrops(dt: number) {
    const p = this.player;
    const pcx = p.x + p.w / 2;
    const pcy = p.y + p.h / 2;
    for (const d of this.drops.slice()) {
      d.age += dt;
      const dx = pcx - (d.x + d.w / 2);
      const dy = pcy - (d.y + d.h / 2);
      const dist = Math.hypot(dx, dy);
      if (d.age > d.delay + 0.35 && dist < 2.8 && this.mode !== "dead" && this.canHold(d.id)) {
        const s = 11 / Math.max(0.3, dist);
        d.vx += (dx * s - d.vx) * Math.min(1, dt * 10);
        d.vy += (dy * s - d.vy) * Math.min(1, dt * 10);
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        if (dist < 0.55) {
          const left = this.addItem(d.id, d.n);
          if (left < d.n) {
            sfx.pickup();
            this.pickHint(d.id);
          }
          if (left <= 0) {
            this.drops = this.drops.filter((o) => o !== d);
            continue;
          }
          d.n = left;
        }
        continue;
      }
      const inWater = this.waterAt(d.x + 0.15, d.y + 0.15);
      d.vy += (inWater ? 4 : 28) * dt;
      d.vy = Math.min(d.vy, inWater ? 2 : 20);
      this.move(d, dt);
      if (d.onGround) d.vx *= Math.max(0, 1 - 8 * dt);
      if (d.age > 300 || d.y > H) this.drops = this.drops.filter((o) => o !== d);
    }
    if (this.drops.length > 200) this.drops.splice(0, this.drops.length - 200);
  }

  private pickHint(id: number) {
    if (id === I.COAL) this.hint("coal", "Coal! Combine it with a stick to craft torches.");
    if (id === I.IRON) this.hint("iron", "Iron! Craft an Iron Pickaxe to mine gold.");
  }

  private canHold(id: number) {
    const max = ITEMS[id].stack;
    for (const s of this.inv) if (!s || (s.id === id && s.n < max)) return true;
    return false;
  }

  burst(x: number, y: number, color: string, n: number, speed: number, size: number, life: number, grav: number, spread = 1) {
    if (!this.settings.particles && this.mode !== "menu") n = Math.ceil(n / 4);
    for (let i = 0; i < n; i++) {
      if (this.parts.length > 500) this.parts.shift();
      const a = Math.random() * Math.PI * 2;
      const s = Math.random() * speed;
      this.parts.push({
        x: x + (Math.random() - 0.5) * spread,
        y: y + (Math.random() - 0.5) * spread,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - speed * 0.4,
        life: life * (0.6 + Math.random() * 0.6),
        max: life,
        size: size * (0.6 + Math.random() * 0.8),
        color,
        grav,
      });
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const q = this.parts[i];
      q.life -= dt;
      if (q.life <= 0) {
        this.parts.splice(i, 1);
        continue;
      }
      q.vy += q.grav * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      if (q.grav > 0 && SOLID[this.world.get(Math.floor(q.x), Math.floor(q.y))]) {
        q.vy *= -0.3;
        q.vx *= 0.5;
        q.y -= 0.05;
      }
    }
  }

  // ------------------------------------------------------------ rendering
  private render() {
    const { ctx, w, h, ts } = this;
    ctx.imageSmoothingEnabled = false;
    let sx = 0;
    let sy = 0;
    if (this.shake > 0) {
      sx = (Math.random() - 0.5) * this.shake * ts * 0.4;
      sy = (Math.random() - 0.5) * this.shake * ts * 0.4;
    }
    const cx = Math.round(this.cam.x * ts - w / 2 + sx);
    const cy = Math.round(this.cam.y * ts - h / 2 + sy);
    this.camPx = cx;
    this.camPy = cy;

    this.drawSky(cx, cy);
    this.drawTiles(cx, cy);
    if (this.mode !== "menu") this.drawEntities(cx, cy);
    this.drawWater(cx, cy);
    this.drawParticles(cx, cy);
    this.drawLighting(cx, cy);

    // sunset tint
    if (this.orange > 0.01) {
      ctx.fillStyle = `rgba(255,120,40,${0.13 * this.orange})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (this.mode !== "menu" && this.player.headWater) {
      ctx.fillStyle = "rgba(20,70,170,0.28)";
      ctx.fillRect(0, 0, w, h);
    }
    // target highlight
    if (this.mode === "play" && this.mouse.inside) {
      const { tx, ty, ok } = this.target;
      const b = this.world.get(tx, ty);
      ctx.lineWidth = Math.max(2, this.zoom);
      ctx.strokeStyle = ok ? (b !== B.AIR ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.3)") : "rgba(255,70,70,0.45)";
      ctx.strokeRect(tx * ts - cx + ctx.lineWidth / 2, ty * ts - cy + ctx.lineWidth / 2, ts - ctx.lineWidth, ts - ctx.lineWidth);
    }
    if (this.hurtFlash > 0) {
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75);
      g.addColorStop(0, "rgba(200,0,0,0)");
      g.addColorStop(1, `rgba(200,0,0,${0.6 * this.hurtFlash})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
    if (this.mode === "play" && this.player.health <= 6) {
      const pulse = 0.12 + 0.08 * Math.sin(this.t * 5);
      const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.4, w / 2, h / 2, Math.max(w, h) * 0.8);
      g.addColorStop(0, "rgba(160,0,0,0)");
      g.addColorStop(1, `rgba(160,0,0,${pulse * 2})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  }

  private drawSky(cx: number, cy: number) {
    const { ctx, w, h, ts, zoom } = this;
    const d = this.daylight;
    const dn = clamp((d - 0.12) / 0.88, 0, 1);
    const o = this.orange;
    const DAY_T: RGB = [78, 160, 240];
    const DAY_B: RGB = [178, 224, 252];
    const DUSK_T: RGB = [72, 62, 140];
    const DUSK_B: RGB = [255, 152, 78];
    const NIGHT_T: RGB = [6, 8, 30];
    const NIGHT_B: RGB = [22, 28, 66];
    let top = mix(NIGHT_T, DAY_T, dn);
    let bot = mix(NIGHT_B, DAY_B, dn);
    top = mix(top, DUSK_T, o * 0.85);
    bot = mix(bot, DUSK_B, o * 0.9);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgb(top));
    g.addColorStop(1, rgb(bot));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    const centerY = cy + h / 2;
    // stars
    if (dn < 0.55) {
      const a = (0.55 - dn) / 0.55;
      for (const s of this.stars) {
        const tw = 0.6 + 0.4 * Math.sin(this.t * 2 + s.p);
        ctx.fillStyle = `rgba(255,255,240,${a * tw})`;
        const sz = s.p > 5 ? zoom * 1.5 : zoom;
        ctx.fillRect(Math.round(s.x * w), Math.round(s.y * h), sz, sz);
      }
    }
    // sun / moon
    const farBase = h / 2 + (40 * ts - centerY) * 0.22;
    const u = this.time;
    const sunUp = u < 0.6;
    const th = sunUp ? (u / 0.6) * Math.PI : ((u - 0.6) / 0.4) * Math.PI;
    const bx = w * (0.07 + 0.86 * (th / Math.PI));
    const by = farBase - Math.sin(th) * h * 0.55;
    if (sunUp) {
      const sz = 9 * zoom;
      const glow = ctx.createRadialGradient(bx, by, sz * 0.3, bx, by, sz * 4);
      glow.addColorStop(0, `rgba(255,${200 - o * 60},120,${0.45})`);
      glow.addColorStop(1, "rgba(255,200,120,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(bx - sz * 4, by - sz * 4, sz * 8, sz * 8);
      ctx.fillStyle = o > 0.3 ? "#ff9a3c" : "#ffe14a";
      ctx.fillRect(Math.round(bx - sz / 2), Math.round(by - sz / 2), sz, sz);
      ctx.fillStyle = o > 0.3 ? "#ffc070" : "#fff6a8";
      ctx.fillRect(Math.round(bx - sz / 2 + zoom), Math.round(by - sz / 2 + zoom), sz - zoom * 2, sz - zoom * 2);
    } else {
      const sz = 8 * zoom;
      const glow = ctx.createRadialGradient(bx, by, sz * 0.3, bx, by, sz * 3.5);
      glow.addColorStop(0, "rgba(190,210,255,0.3)");
      glow.addColorStop(1, "rgba(190,210,255,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(bx - sz * 4, by - sz * 4, sz * 8, sz * 8);
      ctx.fillStyle = "#e8eefc";
      ctx.fillRect(Math.round(bx - sz / 2), Math.round(by - sz / 2), sz, sz);
      ctx.fillStyle = "#b9c4e0";
      ctx.fillRect(Math.round(bx - sz / 2 + zoom * 2), Math.round(by - sz / 2 + zoom * 2), zoom * 2, zoom * 2);
      ctx.fillRect(Math.round(bx - sz / 2 + zoom * 5), Math.round(by - sz / 2 + zoom * 4), zoom * 2, zoom);
      ctx.fillRect(Math.round(bx - sz / 2 + zoom * 3), Math.round(by - sz / 2 + zoom * 6), zoom, zoom);
    }
    // clouds
    const cloudBase: RGB = mix([70, 78, 110], [255, 255, 255], dn);
    const cloudCol = mix(cloudBase, [255, 190, 150], o * 0.5);
    ctx.fillStyle = rgb(cloudCol, 0.92);
    const span = w + 700;
    for (const c of this.clouds) {
      const unit = zoom * 3 * c.s;
      let x = (c.x + this.t * c.sp * zoom * 0.3 - cx * c.par) % span;
      if (x < 0) x += span;
      x -= 350;
      const y = c.y * h - (centerY - 40 * ts) * 0.12;
      c.rows.forEach(([ox, len], i) => {
        ctx.fillRect(Math.round(x + ox * unit), Math.round(y + i * unit), Math.round(len * unit), Math.ceil(unit));
      });
    }
    // parallax hills
    const layers = [
      { par: 0.28, py: 0.3, amp: 7, f1: 0.011, f2: 0.027, day: [128, 172, 210] as RGB, night: [20, 26, 56] as RGB, base: 41 },
      { par: 0.45, py: 0.45, amp: 5, f1: 0.017, f2: 0.041, day: [92, 154, 122] as RGB, night: [14, 22, 40] as RGB, base: 41 },
      { par: 0.65, py: 0.65, amp: 3.2, f1: 0.026, f2: 0.063, day: [64, 126, 78] as RGB, night: [10, 17, 28] as RGB, base: 41 },
    ];
    const step = Math.max(6, zoom * 3);
    layers.forEach((L, li) => {
      let c = mix(L.night, L.day, dn);
      c = mix(c, [190, 100, 80], o * 0.3);
      ctx.fillStyle = rgb(c);
      const base = h / 2 + (L.base * ts - centerY) * L.py;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + step; x += step) {
        const wx = (x + cx * L.par) / ts + li * 31;
        const v = 0.5 + 0.32 * Math.sin(wx * L.f1 * 20 + li * 2) + 0.2 * Math.sin(wx * L.f2 * 20 + li * 5.3) + 0.08 * Math.sin(wx * 0.9);
        ctx.lineTo(x, Math.round(base - v * L.amp * ts));
      }
      ctx.lineTo(w + step, h);
      ctx.closePath();
      ctx.fill();
    });
  }

  private drawTiles(cx: number, cy: number) {
    const { ctx, w, h, ts, zoom } = this;
    const world = this.world;
    const x0 = Math.floor(cx / ts);
    const x1 = Math.floor((cx + w) / ts);
    const y0 = Math.floor(cy / ts);
    const y1 = Math.floor((cy + h) / ts);
    const mi = this.mining;
    for (let ty = Math.max(0, y0); ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const id = world.get(tx, ty);
        const sx = tx * ts - cx;
        const sy = ty * ts - cy;
        const inW = tx >= 0 && tx < W;
        if (inW && ty > world.surf[tx] + 1 && (id === B.AIR || id === B.TORCH || id === B.LEAVES || id === B.WATER)) {
          ctx.drawImage(atlas, B.BACKWALL * TILE, 0, TILE, TILE, sx, sy, ts, ts);
        }
        if (id === B.AIR || id === B.WATER) continue;
        if (id === B.LEAVES) {
          const sway = Math.sin(this.t * 1.6 + tx * 0.9 + ty * 0.35) * 0.9 + Math.sin(this.t * 0.7 + tx * 0.3) * 0.5;
          ctx.drawImage(atlas, id * TILE, 0, TILE, TILE, sx + Math.round(sway * zoom), sy, ts, ts);
        } else {
          ctx.drawImage(atlas, id * TILE, 0, TILE, TILE, sx, sy, ts, ts);
        }
        if (mi && mi.prog > 0 && mi.tx === tx && mi.ty === ty) {
          ctx.drawImage(crackFrames[Math.min(4, Math.floor(mi.prog * 5))], 0, 0, 16, 16, sx, sy, ts, ts);
        }
      }
    }
  }

  private drawWater(cx: number, cy: number) {
    const { ctx, w, h, ts, zoom } = this;
    const world = this.world;
    const x0 = Math.floor(cx / ts);
    const x1 = Math.floor((cx + w) / ts);
    const y0 = Math.floor(cy / ts);
    const y1 = Math.floor((cy + h) / ts);
    for (let ty = Math.max(0, y0); ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (world.get(tx, ty) !== B.WATER) continue;
        const sx = tx * ts - cx;
        const sy = ty * ts - cy;
        if (world.get(tx, ty - 1) !== B.WATER) {
          const off = 3 * zoom;
          ctx.drawImage(atlas, B.WATER * TILE, 3, TILE, 13, sx, sy + off, ts, ts - off);
          for (let k = 0; k < 4; k++) {
            const a = 0.28 + 0.22 * Math.sin(this.t * 2.4 + tx * 2.1 + k * 1.7);
            ctx.fillStyle = `rgba(230,245,255,${a})`;
            ctx.fillRect(sx + (k * ts) / 4, sy + off, ts / 4, zoom);
          }
        } else ctx.drawImage(atlas, B.WATER * TILE, 0, TILE, TILE, sx, sy, ts, ts);
      }
    }
  }

  private drawParticles(cx: number, cy: number) {
    const { ctx, ts, zoom } = this;
    for (const q of this.parts) {
      const a = Math.min(1, (q.life / q.max) * 1.5);
      ctx.globalAlpha = a;
      ctx.fillStyle = q.color;
      const s = Math.max(1, Math.round(q.size * zoom));
      ctx.fillRect(Math.round(q.x * ts - cx), Math.round(q.y * ts - cy), s, s);
    }
    ctx.globalAlpha = 1;
  }

  private drawEntities(cx: number, cy: number) {
    const { ctx, ts, zoom } = this;
    // drops
    for (const d of this.drops) {
      const bob = Math.sin(this.t * 4 + d.x * 3) * 0.06 * ts;
      const size = ts * 0.5;
      const sx = Math.round((d.x + d.w / 2) * ts - cx - size / 2);
      const sy = Math.round((d.y + d.h) * ts - cy - size + bob - 2);
      ctx.fillStyle = "rgba(0,0,0,0.25)";
      ctx.fillRect(sx + size * 0.15, sy + size + 2 - bob, size * 0.7, zoom);
      ctx.drawImage(getIconCanvas(d.id), 0, 0, 16, 16, sx, sy, size, size);
    }
    // mobs
    for (const m of this.mobs) {
      const sxc = (m.x + m.w / 2) * ts - cx;
      const bottom = (m.y + m.h) * ts - cy;
      ctx.globalAlpha = m.hurt > 0 && Math.floor(m.hurt * 30) % 2 === 0 ? 0.45 : 1;
      if (m.kind === "zombie") {
        const u = zoom;
        this.humanoid(sxc, bottom - 29 * u, u, {
          face: m.face,
          walk: this.t * 8 * (Math.abs(m.vx) > 0.3 ? 1 : 0.1),
          armF: -1.45 + Math.sin(this.t * 3 + m.x) * 0.12,
          armB: -1.35 + Math.sin(this.t * 3 + 1 + m.x) * 0.12,
          skin: "#5f9a4e",
          hair: "#3d6a33",
          shirt: "#2f6d8f",
          pants: "#3a3f8c",
          shoe: "#23233a",
          eye: "#d02020",
        });
      } else if (isAnimalKind(m.kind)) {
        this.drawAnimal(m, sxc, bottom, zoom);
      } else {
        const sq = clamp(-m.vy * 0.025, -0.25, 0.25);
        const bw = m.w * ts * (1 + sq);
        const bh = m.h * ts * (1 - sq);
        const bx = Math.round(sxc - bw / 2);
        const by = Math.round(bottom - bh);
        ctx.fillStyle = "rgba(40,140,50,0.9)";
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = "rgba(110,230,110,0.85)";
        ctx.fillRect(bx + zoom, by + zoom, bw - zoom * 2, bh - zoom * 2);
        ctx.fillStyle = "rgba(180,255,170,0.7)";
        ctx.fillRect(bx + zoom * 2, by + zoom * 2, zoom * 3, zoom * 2);
        ctx.fillStyle = "rgba(30,110,40,0.8)";
        ctx.fillRect(bx + bw * 0.3, by + bh * 0.5, bw * 0.4, bh * 0.3);
        ctx.fillStyle = "#143018";
        const ex = m.face > 0 ? 0.52 : 0.18;
        ctx.fillRect(bx + bw * ex, by + bh * 0.3, zoom * 2, zoom * 3);
        ctx.fillRect(bx + bw * (ex + 0.22), by + bh * 0.3, zoom * 2, zoom * 3);
      }
      ctx.globalAlpha = 1;
      if (m.hp < m.maxHp) {
        const bw = ts * 0.9;
        const bx = Math.round(sxc - bw / 2);
        const by = Math.round((m.y * ts - cy) - zoom * 5);
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(bx - 1, by - 1, bw + 2, zoom * 2 + 2);
        ctx.fillStyle = "#d33";
        ctx.fillRect(bx, by, (bw * Math.max(0, m.hp)) / m.maxHp, zoom * 2);
      }
    }
    // player
    if (this.mode !== "dead") this.drawPlayer(cx, cy);
  }

  private drawAnimal(m: Mob, centerX: number, bottom: number, zoom: number) {
    const c = this.ctx;
    const unit = Math.max(1, Math.round(zoom));
    const width = m.w * this.ts;
    const height = m.h * this.ts;
    const left = Math.round(centerX - width / 2);
    const top = Math.round(bottom - height);
    const rect = (x: number, y: number, w: number, h: number, color: string) => {
      c.fillStyle = color;
      c.fillRect(Math.round(x), Math.round(y), Math.max(unit, Math.round(w)), Math.max(unit, Math.round(h)));
    };
    const right = m.face > 0;
    const headX = right ? left + width * 0.68 : left + width * 0.08;
    const legY = top + height * 0.72;

    if (m.kind === "cow") {
      rect(left + width * 0.12, top + height * 0.28, width * 0.68, height * 0.43, "#eee9d9");
      rect(left + width * 0.22, top + height * 0.31, width * 0.2, height * 0.17, "#34343a");
      rect(left + width * 0.59, top + height * 0.48, width * 0.16, height * 0.2, "#34343a");
      for (const legX of [0.2, 0.43, 0.67]) rect(left + width * legX, legY, width * 0.11, height * 0.27, "#514238");
      rect(headX, top + height * 0.14, width * 0.25, height * 0.34, "#e5dfce");
      rect(headX + (right ? width * 0.15 : width * 0.02), top + height * 0.36, width * 0.13, height * 0.12, "#d58f86");
      rect(headX + (right ? width * 0.04 : width * 0.2), top + height * 0.08, width * 0.07, height * 0.1, "#f4f0e2");
      rect(headX + (right ? width * 0.2 : width * 0.02), top + height * 0.08, width * 0.07, height * 0.1, "#f4f0e2");
      rect(headX + (right ? width * 0.18 : width * 0.04), top + height * 0.25, unit, unit * 1.4, "#25252a");
    } else if (m.kind === "sheep") {
      rect(left + width * 0.12, top + height * 0.25, width * 0.7, height * 0.48, "#f4f0df");
      for (let i = 0; i < 5; i++) rect(left + width * (0.16 + i * 0.13), top + height * (i % 2 ? 0.19 : 0.15), width * 0.14, height * 0.16, "#fffbed");
      for (const legX of [0.2, 0.43, 0.68]) rect(left + width * legX, legY, width * 0.1, height * 0.26, "#80664e");
      rect(headX, top + height * 0.2, width * 0.24, height * 0.32, "#9a8271");
      rect(headX + (right ? width * 0.16 : width * 0.03), top + height * 0.43, width * 0.12, height * 0.09, "#d9a9a0");
      rect(headX + (right ? width * 0.18 : width * 0.04), top + height * 0.29, unit, unit, "#202027");
    } else {
      // Small chicken with a red comb, white body, orange beak and yellow feet.
      rect(left + width * 0.18, top + height * 0.34, width * 0.62, height * 0.46, "#f5f3ed");
      rect(left + width * 0.26, top + height * 0.46, width * 0.25, height * 0.19, "#d7d7d1");
      rect(headX + (right ? width * 0.03 : width * 0.12), top + height * 0.15, width * 0.3, height * 0.3, "#fffdf6");
      rect(headX + (right ? width * 0.18 : width * 0.02), top + height * 0.06, width * 0.1, height * 0.11, "#d94c43");
      rect(headX + (right ? width * 0.27 : -width * 0.02), top + height * 0.3, width * 0.13, height * 0.08, "#e99b2d");
      rect(headX + (right ? width * 0.22 : width * 0.08), top + height * 0.25, unit, unit, "#202027");
      rect(left + width * 0.34, top + height * 0.79, unit, height * 0.15, "#e8ac36");
      rect(left + width * 0.62, top + height * 0.79, unit, height * 0.15, "#e8ac36");
    }
  }

  private drawPlayer(cx: number, cy: number) {
    const p = this.player;
    const { ts, zoom } = this;
    const u = zoom;
    const sxc = (p.x + p.w / 2) * ts - cx;
    const bottom = (p.y + p.h) * ts - cy;
    const blink = p.invuln > 0 && Math.floor(p.invuln * 20) % 2 === 0;
    this.ctx.globalAlpha = blink ? 0.5 : 1;
    const swingAng = p.swing > 0 ? -1.2 + Math.sin(this.t * 18) * 0.7 * Math.min(1, p.swing * 2) : 0;
    const walk = Math.sin(p.walkT);
    const armF = p.swing > 0.05 ? swingAng : walk * 0.7 * (p.moving ? 1 : 0.1);
    this.humanoid(sxc, bottom - 29 * u, u, {
      face: p.facing,
      walk: p.walkT,
      armF,
      armB: -walk * 0.7 * (p.moving ? 1 : 0.1),
      skin: "#e8b48a",
      hair: "#4a2f1a",
      shirt: "#2e9fc4",
      pants: "#3b4a9e",
      shoe: "#2a2a3a",
      eye: "#2a3a6a",
      held: this.held?.id,
      armor: this.armor,
    });
    this.ctx.globalAlpha = 1;
  }

  private humanoid(
    sx: number,
    sy: number,
    u: number,
    o: { face: number; walk: number; armF: number; armB: number; skin: string; hair: string; shirt: string; pants: string; shoe: string; eye: string; held?: number; armor?: Record<ArmorSlot, Slot | null> }
  ) {
    const c = this.ctx;
    c.save();
    c.translate(Math.round(sx), Math.round(sy));
    c.scale(o.face, 1);
    const limb = (px: number, py: number, lw: number, lh: number, ang: number, color: string, tip: string, tipH: number) => {
      c.save();
      c.translate(px * u, py * u);
      c.rotate(ang);
      c.fillStyle = color;
      c.fillRect((-lw / 2) * u, 0, lw * u, (lh - tipH) * u);
      c.fillStyle = tip;
      c.fillRect((-lw / 2) * u, (lh - tipH) * u, lw * u, tipH * u);
      c.restore();
    };
    const ls = Math.sin(o.walk) * 0.75;
    // back arm & leg
    limb(0, 9.5, 3, 10, o.armB, this.shade(o.shirt, 0.7), this.shade(o.skin, 0.8), 3);
    limb(0, 19, 3, 10, -ls, this.shade(o.pants, 0.75), this.shade(o.shoe, 0.9), 2);
    // torso
    c.fillStyle = o.shirt;
    c.fillRect(-3 * u, 8 * u, 6 * u, 11 * u);
    c.fillStyle = this.shade(o.shirt, 0.8);
    c.fillRect(-3 * u, 16 * u, 6 * u, 3 * u);
    c.fillStyle = this.shade(o.shirt, 1.15);
    c.fillRect(-3 * u, 8 * u, 6 * u, 1 * u);
    // front leg
    limb(0, 19, 3, 10, ls, o.pants, o.shoe, 2);
    // Armor overlays are drawn in the same pixel-art style as the base outfit.
    const iron = "#bfc9d7";
    const ironLight = "#eef3fa";
    const ironDark = "#667386";
    if (o.armor?.chest) {
      c.fillStyle = ironDark; c.fillRect(-3.5 * u, 8 * u, 7 * u, 11 * u);
      c.fillStyle = iron; c.fillRect(-3 * u, 8 * u, 6 * u, 9 * u);
      c.fillStyle = ironLight; c.fillRect(-2 * u, 9 * u, 2 * u, 6 * u);
    }
    if (o.armor?.legs) {
      c.fillStyle = iron; c.fillRect(-3.4 * u, 19 * u, 6.8 * u, 6 * u);
      c.fillStyle = ironDark; c.fillRect(-3.4 * u, 24 * u, 2.8 * u, 2 * u); c.fillRect(0.6 * u, 24 * u, 2.8 * u, 2 * u);
    }
    if (o.armor?.feet) {
      c.fillStyle = ironDark; c.fillRect(-3.4 * u, 27 * u, 3.2 * u, 2.5 * u); c.fillRect(0.2 * u, 27 * u, 3.2 * u, 2.5 * u);
      c.fillStyle = ironLight; c.fillRect(-3 * u, 27 * u, 2.2 * u, 1 * u); c.fillRect(0.6 * u, 27 * u, 2.2 * u, 1 * u);
    }
    // head
    c.fillStyle = o.skin;
    c.fillRect(-4 * u, 0, 8 * u, 8 * u);
    c.fillStyle = o.hair;
    c.fillRect(-4 * u, 0, 8 * u, 2.5 * u);
    c.fillRect(-4 * u, 2.5 * u, 3 * u, 3 * u);
    c.fillStyle = "#ffffff";
    c.fillRect(1 * u, 3.5 * u, 2.5 * u, 2 * u);
    c.fillStyle = o.eye;
    c.fillRect(2.5 * u, 3.5 * u, 1.2 * u, 2 * u);
    c.fillStyle = this.shade(o.skin, 0.75);
    c.fillRect(1.5 * u, 6.3 * u, 2.5 * u, 0.8 * u);
    if (o.armor?.head) {
      c.fillStyle = ironDark; c.fillRect(-4.5 * u, -0.5 * u, 9 * u, 4.5 * u);
      c.fillStyle = iron; c.fillRect(-4 * u, -0.5 * u, 8 * u, 3 * u);
      c.fillStyle = ironLight; c.fillRect(-2 * u, 0, 4 * u, 1 * u);
    }
    // front arm
    limb(0, 9.5, 3, 10, o.armF, o.shirt, o.skin, 3);
    if (o.held !== undefined) {
      const hx = -10 * Math.sin(o.armF);
      const hy = 9.5 + 10 * Math.cos(o.armF);
      const icon = getIconCanvas(o.held);
      const isBlock = o.held < 100;
      c.save();
      c.translate(hx * u, hy * u);
      c.rotate(o.armF * 0.35);
      c.imageSmoothingEnabled = false;
      if (isBlock) c.drawImage(icon, 0, 0, 16, 16, -1 * u, -5 * u, 7 * u, 7 * u);
      else c.drawImage(icon, 0, 0, 16, 16, -2 * u, -13 * u, 15 * u, 15 * u);
      c.restore();
    }
    c.restore();
  }

  private shadeCache = new Map<string, string>();
  private shade(hex: string, k: number): string {
    const key = hex + k;
    let r = this.shadeCache.get(key);
    if (r) return r;
    const n = parseInt(hex.slice(1), 16);
    const R = clamp(Math.round(((n >> 16) & 255) * k), 0, 255);
    const G = clamp(Math.round(((n >> 8) & 255) * k), 0, 255);
    const Bl = clamp(Math.round((n & 255) * k), 0, 255);
    r = `rgb(${R},${G},${Bl})`;
    this.shadeCache.set(key, r);
    return r;
  }

  // ------------------------------------------------------------ lighting
  private drawLighting(cx: number, cy: number) {
    const { ctx, w, h, ts } = this;
    const world = this.world;
    const PAD = 12;
    const ix0 = Math.floor(cx / ts) - 1;
    const iy0 = Math.floor(cy / ts) - 1;
    const iw = Math.ceil(w / ts) + 3;
    const ih = Math.ceil(h / ts) + 3;
    const rx0 = ix0 - PAD;
    const ry0 = iy0 - PAD;
    const rw = iw + PAD * 2;
    const rh = ih + PAD * 2;
    const n = rw * rh;
    const lb = this.lightBuf;
    if (lb.sky.length < n) {
      lb.sky = new Uint8Array(n);
      lb.blk = new Uint8Array(n);
      lb.cost = new Uint8Array(n);
      lb.q = new Int32Array(n * 8);
    }
    const { sky, blk, cost, q } = lb;
    sky.fill(0, 0, n);
    blk.fill(0, 0, n);
    const torches: number[] = [];
    for (let j = 0; j < rh; j++) {
      const y = ry0 + j;
      for (let i = 0; i < rw; i++) {
        const id = world.get(rx0 + i, y);
        cost[j * rw + i] = COST[id];
        if (id === B.TORCH) torches.push(j * rw + i);
      }
    }
    let qh = 0;
    let qt = 0;
    const qmax = q.length - 8;
    // sky seeds
    for (let i = 0; i < rw; i++) {
      const x = rx0 + i;
      const inW = x >= 0 && x < W;
      const t = inW ? world.top[x] : 0;
      const tl = x - 1 >= 0 && x - 1 < W ? world.top[x - 1] : 0;
      const tr = x + 1 >= 0 && x + 1 < W ? world.top[x + 1] : 0;
      const lim = Math.min(t - 1, tl, tr);
      for (let j = 0; j < rh; j++) {
        const y = ry0 + j;
        if (y < t) {
          sky[j * rw + i] = 15;
          if (y >= lim) q[qt++] = j * rw + i;
        }
      }
    }
    const run = (arr: Uint8Array) => {
      while (qh < qt && qt < qmax) {
        const idx = q[qh++];
        const v = arr[idx];
        if (v <= 1) continue;
        const i = idx % rw;
        const j = (idx - i) / rw;
        if (i > 0) {
          const k = idx - 1;
          const nv = v - cost[k];
          if (nv > arr[k]) {
            arr[k] = nv;
            q[qt++] = k;
          }
        }
        if (i < rw - 1) {
          const k = idx + 1;
          const nv = v - cost[k];
          if (nv > arr[k]) {
            arr[k] = nv;
            q[qt++] = k;
          }
        }
        if (j > 0) {
          const k = idx - rw;
          const nv = v - cost[k];
          if (nv > arr[k]) {
            arr[k] = nv;
            q[qt++] = k;
          }
        }
        if (j < rh - 1) {
          const k = idx + rw;
          const nv = v - cost[k];
          if (nv > arr[k]) {
            arr[k] = nv;
            q[qt++] = k;
          }
        }
      }
    };
    run(sky);
    qh = qt = 0;
    for (const k of torches) {
      blk[k] = 13;
      q[qt++] = k;
    }
    // faint glow around the player
    if (this.mode !== "menu" && this.mode !== "dead") {
      const p = this.player;
      const pi = Math.floor(p.x + p.w / 2) - rx0;
      const pj = Math.floor(p.y + 0.5) - ry0;
      if (pi >= 0 && pi < rw && pj >= 0 && pj < rh) {
        const k = pj * rw + pi;
        if (blk[k] < 5) {
          blk[k] = 5;
          q[qt++] = k;
        }
      }
    }
    run(blk);

    if (this.lightCanvas.width !== iw || this.lightCanvas.height !== ih) {
      this.lightCanvas.width = iw;
      this.lightCanvas.height = ih;
      this.glowCanvas.width = iw;
      this.glowCanvas.height = ih;
    }
    const lctx = this.lightCanvas.getContext("2d")!;
    const gctx = this.glowCanvas.getContext("2d")!;
    const img = lctx.createImageData(iw, ih);
    const gimg = gctx.createImageData(iw, ih);
    const dl = 0.13 + 0.87 * this.daylight;
    const dd = img.data;
    const gd = gimg.data;
    for (let j = 0; j < ih; j++) {
      for (let i = 0; i < iw; i++) {
        const idx = (j + PAD) * rw + (i + PAD);
        const s = sky[idx];
        const sv = Math.pow(s / 15, 1.15) * dl;
        const bv = Math.pow(blk[idx] / 13, 1.25);
        const b = Math.max(sv, bv, 0.035);
        let a = (1 - Math.min(1, b)) * 0.96;
        if (s === 15) a = Math.min(a, 0.5);
        const o = (j * iw + i) * 4;
        if (s >= 6 && sv >= bv) {
          dd[o] = 4;
          dd[o + 1] = 8;
          dd[o + 2] = 28;
        } else {
          dd[o] = 0;
          dd[o + 1] = 0;
          dd[o + 2] = 4;
        }
        dd[o + 3] = Math.round(a * 255);
        if (blk[idx] > 0) {
          gd[o] = 255;
          gd[o + 1] = 150;
          gd[o + 2] = 50;
          gd[o + 3] = Math.round(Math.min(1, bv * bv) * 0.3 * (1 - Math.min(1, sv)) * 255);
        }
      }
    }
    lctx.putImageData(img, 0, 0);
    gctx.putImageData(gimg, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "low";
    const dx = ix0 * ts - cx;
    const dy = iy0 * ts - cy;
    ctx.drawImage(this.lightCanvas, dx, dy, iw * ts, ih * ts);
    ctx.globalAlpha = 0.85 + 0.15 * Math.sin(this.t * 11) * Math.sin(this.t * 7.3);
    ctx.drawImage(this.glowCanvas, dx, dy, iw * ts, ih * ts);
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false;
  }
}
