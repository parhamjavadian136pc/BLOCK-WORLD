import { B, I, ITEMS, TILE } from "./data";
import { mulberry32 } from "./noise";

type RGB = [number, number, number];

function mk(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}
const cl = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
const col = (c: RGB, k = 1) => `rgb(${cl(c[0] * k)},${cl(c[1] * k)},${cl(c[2] * k)})`;

export const atlas = mk(TILE * 17, TILE);
export const blockColor: Record<number, string> = {};
export const crackFrames: HTMLCanvasElement[] = [];
const iconCache: Record<number, string> = {};
const iconCanvas: Record<number, HTMLCanvasElement> = {};

function noisyFill(ctx: CanvasRenderingContext2D, rng: () => number, base: RGB, v: number, ox = 0) {
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const k = 1 + (rng() - 0.5) * v;
      ctx.fillStyle = col(base, k);
      ctx.fillRect(ox + x, y, 1, 1);
    }
  }
}
function px(ctx: CanvasRenderingContext2D, x: number, y: number, c: string) {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, 1, 1);
}

function stoneBase(ctx: CanvasRenderingContext2D, rng: () => number, ox: number) {
  noisyFill(ctx, rng, [126, 126, 132], 0.2, ox);
  // cracks / speckle
  for (let i = 0; i < 14; i++) {
    const x = Math.floor(rng() * 16);
    const y = Math.floor(rng() * 16);
    px(ctx, ox + x, y, rng() < 0.5 ? "rgba(60,60,70,0.55)" : "rgba(200,200,210,0.3)");
  }
  for (let i = 0; i < 3; i++) {
    let x = Math.floor(rng() * 16);
    let y = Math.floor(rng() * 16);
    for (let k = 0; k < 4; k++) {
      px(ctx, ox + x, y, "rgba(70,70,80,0.6)");
      x += rng() < 0.5 ? 1 : 0;
      y += rng() < 0.5 ? 1 : 0;
      if (x > 15 || y > 15) break;
    }
  }
}

function oreSpots(ctx: CanvasRenderingContext2D, rng: () => number, ox: number, main: string, light: string, dark: string) {
  for (let i = 0; i < 5; i++) {
    const cx = 2 + Math.floor(rng() * 12);
    const cy = 2 + Math.floor(rng() * 12);
    const cells = [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
      [-1, 0],
      [0, -1],
    ];
    const n = 3 + Math.floor(rng() * 3);
    for (let k = 0; k < n; k++) {
      const [dx, dy] = cells[k];
      const x = cx + dx;
      const y = cy + dy;
      if (x < 0 || x > 15 || y < 0 || y > 15) continue;
      px(ctx, ox + x, y, k === 0 ? light : k % 2 ? main : dark);
    }
  }
}

function drawTiles() {
  const ctx = atlas.getContext("2d")!;
  const rng = mulberry32(1234);
  const O = (id: number) => id * TILE;

  // GRASS
  {
    const ox = O(B.GRASS);
    noisyFill(ctx, rng, [134, 92, 58], 0.28, ox);
    for (let i = 0; i < 10; i++) px(ctx, ox + Math.floor(rng() * 16), 5 + Math.floor(rng() * 11), "rgba(60,38,22,0.5)");
    for (let x = 0; x < 16; x++) {
      const hh = 3 + (rng() < 0.5 ? 1 : 0) + (rng() < 0.15 ? 1 : 0);
      for (let y = 0; y < hh; y++) {
        const k = 1 + (rng() - 0.5) * 0.25;
        const base: RGB = y === 0 ? [118, 200, 72] : [86, 160, 52];
        px(ctx, ox + x, y, col(base, k));
      }
      px(ctx, ox + x, hh, "rgba(50,100,30,0.6)");
    }
  }
  // DIRT
  {
    const ox = O(B.DIRT);
    noisyFill(ctx, rng, [134, 92, 58], 0.28, ox);
    for (let i = 0; i < 16; i++) px(ctx, ox + Math.floor(rng() * 16), Math.floor(rng() * 16), rng() < 0.5 ? "rgba(60,38,22,0.5)" : "rgba(190,140,95,0.45)");
  }
  // STONE
  stoneBase(ctx, rng, O(B.STONE));
  // ORES
  stoneBase(ctx, rng, O(B.COAL_ORE));
  oreSpots(ctx, rng, O(B.COAL_ORE), "#2a2a2e", "#55555c", "#15151a");
  stoneBase(ctx, rng, O(B.IRON_ORE));
  oreSpots(ctx, rng, O(B.IRON_ORE), "#d8a888", "#f2d4bd", "#a8704f");
  stoneBase(ctx, rng, O(B.GOLD_ORE));
  oreSpots(ctx, rng, O(B.GOLD_ORE), "#f4c430", "#fff3a0", "#c28a10");
  // DIAMOND ORE
  {
    const ox = O(B.DIAMOND_ORE);
    stoneBase(ctx, rng, ox);
    oreSpots(ctx, rng, ox, "#32d6d2", "#aafffa", "#168b9b");
  }
  // WOOD (log)
  {
    const ox = O(B.WOOD);
    for (let x = 0; x < 16; x++) {
      const stripe = x % 4 === 0 ? 0.78 : x % 4 === 2 ? 1.08 : 0.94;
      for (let y = 0; y < 16; y++) {
        const k = stripe * (1 + (rng() - 0.5) * 0.14);
        px(ctx, ox + x, y, col([112, 80, 46], k));
      }
    }
    for (let i = 0; i < 6; i++) px(ctx, ox + Math.floor(rng() * 16), Math.floor(rng() * 16), "rgba(40,25,10,0.5)");
    for (let y = 0; y < 16; y++) {
      px(ctx, ox, y, "rgba(30,18,8,0.5)");
      px(ctx, ox + 15, y, "rgba(30,18,8,0.5)");
    }
  }
  // LEAVES
  {
    const ox = O(B.LEAVES);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const r = rng();
        if (r < 0.1) continue;
        const k = 0.75 + rng() * 0.5;
        px(ctx, ox + x, y, col([60, 140, 50], k));
      }
    for (let i = 0; i < 22; i++) px(ctx, ox + Math.floor(rng() * 16), Math.floor(rng() * 16), rng() < 0.5 ? "#2f6b2a" : "#7ed05a");
  }
  // WATER
  {
    const ox = O(B.WATER);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const k = 1 + (rng() - 0.5) * 0.12;
        px(ctx, ox + x, y, `rgba(${cl(40 * k)},${cl(110 * k)},${cl(215 * k)},0.62)`);
      }
    for (let i = 0; i < 5; i++) {
      const x = Math.floor(rng() * 12);
      const y = Math.floor(rng() * 16);
      for (let k = 0; k < 3; k++) px(ctx, ox + x + k, y, "rgba(190,225,255,0.35)");
    }
  }
  // SAND
  {
    const ox = O(B.SAND);
    noisyFill(ctx, rng, [226, 208, 140], 0.16, ox);
    for (let i = 0; i < 18; i++) px(ctx, ox + Math.floor(rng() * 16), Math.floor(rng() * 16), rng() < 0.5 ? "rgba(170,140,80,0.5)" : "rgba(255,245,190,0.5)");
  }
  // PLANKS
  {
    const ox = O(B.PLANKS);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const k = 1 + (rng() - 0.5) * 0.1;
        px(ctx, ox + x, y, col([188, 144, 84], k));
      }
    for (const y of [0, 4, 8, 12]) for (let x = 0; x < 16; x++) px(ctx, ox + x, y + 3, "rgba(80,50,20,0.6)");
    for (const [x, y] of [
      [3, 1],
      [12, 5],
      [5, 9],
      [10, 13],
    ])
      px(ctx, ox + x, y, "rgba(90,60,30,0.7)");
    for (let i = 0; i < 10; i++) px(ctx, ox + Math.floor(rng() * 16), Math.floor(rng() * 16), "rgba(255,230,170,0.25)");
  }
  // BEDROCK
  {
    const ox = O(B.BEDROCK);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const v = 20 + Math.floor(rng() * 55);
        px(ctx, ox + x, y, `rgb(${v},${v},${v + 6})`);
      }
  }
  // TORCH
  {
    const ox = O(B.TORCH);
    for (let y = 6; y < 16; y++) {
      px(ctx, ox + 7, y, "#8a5a2b");
      px(ctx, ox + 8, y, "#6b4421");
    }
    px(ctx, ox + 7, 6, "#3a3a3a");
    px(ctx, ox + 8, 6, "#2a2a2a");
    const f = ["#ff8a1f", "#ffc83a", "#fff2a0"];
    px(ctx, ox + 7, 5, f[0]);
    px(ctx, ox + 8, 5, f[0]);
    px(ctx, ox + 7, 4, f[1]);
    px(ctx, ox + 8, 4, f[1]);
    px(ctx, ox + 7, 3, f[2]);
    px(ctx, ox + 8, 3, f[1]);
    px(ctx, ox + 7, 2, f[0]);
    px(ctx, ox + 6, 5, "rgba(255,140,30,0.6)");
    px(ctx, ox + 9, 5, "rgba(255,140,30,0.6)");
  }
  // BRICK
  {
    const ox = O(B.BRICK);
    noisyFill(ctx, rng, [150, 150, 156], 0.14, ox);
    ctx.fillStyle = "rgba(50,50,60,0.75)";
    for (const y of [0, 5, 10, 15]) ctx.fillRect(ox, y, 16, 1);
    for (const [y, off] of [
      [1, 4],
      [6, 10],
      [11, 4],
    ]) {
      ctx.fillRect(ox + off, y, 1, 4);
      if (off + 8 < 16) ctx.fillRect(ox + off + 8, y, 1, 4);
      if (off - 8 >= 0) ctx.fillRect(ox + off - 8, y, 1, 4);
    }
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    for (const y of [1, 6, 11]) ctx.fillRect(ox, y, 16, 1);
  }
  // BACKWALL (dark stone)
  {
    const ox = O(B.BACKWALL);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const k = 1 + (rng() - 0.5) * 0.2;
        px(ctx, ox + x, y, col([66, 58, 62], k));
      }
    for (let i = 0; i < 10; i++) px(ctx, ox + Math.floor(rng() * 16), Math.floor(rng() * 16), "rgba(20,15,20,0.45)");
    ctx.fillStyle = "rgba(20,15,20,0.3)";
    ctx.fillRect(ox, 7, 16, 1);
    ctx.fillRect(ox + 8, 0, 1, 7);
    ctx.fillRect(ox + 3, 8, 1, 8);
    ctx.fillRect(ox + 12, 8, 1, 8);
  }

  // average colours for particles
  for (let id = 1; id <= 16; id++) {
    const d = ctx.getImageData(id * TILE, 0, TILE, TILE).data;
    let r = 0,
      g = 0,
      b = 0,
      n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 128) continue;
      r += d[i];
      g += d[i + 1];
      b += d[i + 2];
      n++;
    }
    blockColor[id] = n ? `rgb(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)})` : "#888";
  }
}

function drawCracks() {
  const rng = mulberry32(777);
  const pts: [number, number][] = [];
  for (let a = 0; a < 5; a++) {
    let x = 8 + Math.floor(rng() * 3) - 1;
    let y = 8 + Math.floor(rng() * 3) - 1;
    const dx = Math.cos((a / 5) * Math.PI * 2 + rng());
    const dy = Math.sin((a / 5) * Math.PI * 2 + rng());
    for (let k = 0; k < 9; k++) {
      pts.push([Math.round(x), Math.round(y)]);
      x += dx + (rng() - 0.5) * 0.9;
      y += dy + (rng() - 0.5) * 0.9;
      if (x < 0 || x > 15 || y < 0 || y > 15) break;
    }
  }
  for (let f = 0; f < 5; f++) {
    const c = mk(16, 16);
    const ctx = c.getContext("2d")!;
    const n = Math.floor((pts.length * (f + 1)) / 5);
    for (let i = 0; i < n; i++) px(ctx, pts[i][0], pts[i][1], "rgba(15,10,10,0.75)");
    crackFrames.push(c);
  }
}

// ---------- item icons ----------
const PICK = [
  "................",
  "....hHHHHHH.....",
  "..hHHHhhhhHHH...",
  ".HHh....sS.hHH..",
  ".HH....sS....HH.",
  ".H....sS......H.",
  ".....sS.........",
  "....sS..........",
  "...sS...........",
  "..sS............",
  ".sS.............",
  "sS..............",
];
const AXE = [
  "................",
  ".....HHH........",
  "....hHHHH.......",
  "....HHHHHs......",
  "....HHHHsS......",
  ".....hHsS.......",
  "......sS........",
  ".....sS.........",
  "....sS..........",
  "...sS...........",
  "..sS............",
  ".sS.............",
  "sS..............",
];

function paintMap(ctx: CanvasRenderingContext2D, map: string[], pal: Record<string, string>) {
  map.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = pal[row[x]];
      if (c) px(ctx, x, y, c);
    }
  });
}

function line(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, c: string) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) {
    const t = n === 0 ? 0 : i / n;
    px(ctx, Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), c);
  }
}

function disc(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, f: (x: number, y: number) => string) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx;
      const dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) px(ctx, x, y, f(x, y));
    }
}

const TIER_COL: Record<number, [string, string]> = {
  1: ["#a67c45", "#c9a066"],
  2: ["#8a8a90", "#b8b8c0"],
  3: ["#d4d8e0", "#f4f6fa"],
};

function drawItemIcon(id: number): HTMLCanvasElement {
  const c = mk(16, 16);
  const ctx = c.getContext("2d")!;
  const info = ITEMS[id];
  if (info?.block !== undefined || (id >= 1 && id < 100)) {
    ctx.drawImage(atlas, id * TILE, 0, TILE, TILE, 0, 0, TILE, TILE);
    if (id === B.GRASS) return c;
    return c;
  }
  const pal = (tier: number) => ({ H: TIER_COL[tier][0], h: TIER_COL[tier][1], S: "#8a5a2b", s: "#5e3c1b" });
  switch (id) {
    case I.W_PICK:
      paintMap(ctx, PICK, pal(1));
      break;
    case I.S_PICK:
      paintMap(ctx, PICK, pal(2));
      break;
    case I.I_PICK:
      paintMap(ctx, PICK, pal(3));
      break;
    case I.W_AXE:
      paintMap(ctx, AXE, pal(1));
      break;
    case I.S_AXE:
      paintMap(ctx, AXE, pal(2));
      break;
    case I.W_SWORD:
    case I.S_SWORD:
    case I.I_SWORD: {
      const t = id === I.W_SWORD ? 1 : id === I.S_SWORD ? 2 : 3;
      line(ctx, 5, 11, 2, 14, "#5e3c1b");
      px(ctx, 2, 14, "#c9a02a");
      line(ctx, 4, 8, 8, 12, "#7a5230");
      line(ctx, 14, 1, 6, 9, TIER_COL[t][0]);
      line(ctx, 13, 1, 5, 9, TIER_COL[t][1]);
      line(ctx, 14, 2, 7, 9, TIER_COL[t][0]);
      px(ctx, 14, 0, TIER_COL[t][1]);
      break;
    }
    case I.STICK:
      line(ctx, 3, 13, 12, 4, "#8a5a2b");
      line(ctx, 4, 13, 12, 5, "#5e3c1b");
      break;
    case I.COAL:
      disc(ctx, 8, 9, 5, 4.5, (x, y) => ((x + y) % 3 === 0 ? "#44444c" : "#232328"));
      px(ctx, 6, 7, "#6a6a74");
      px(ctx, 7, 7, "#6a6a74");
      break;
    case I.DIAMOND:
      line(ctx, 8, 2, 13, 7, "#aafffa");
      line(ctx, 13, 7, 8, 14, "#168b9b");
      line(ctx, 8, 14, 3, 7, "#168b9b");
      line(ctx, 3, 7, 8, 2, "#aafffa");
      line(ctx, 3, 7, 13, 7, "#32d6d2");
      line(ctx, 5, 7, 8, 12, "#d5ffff");
      line(ctx, 11, 7, 8, 12, "#168b9b");
      break;
    case I.IRON_HELMET:
      ctx.fillStyle = "#bfc7d2"; ctx.fillRect(3, 4, 10, 7);
      ctx.fillStyle = "#eef3f8"; ctx.fillRect(4, 3, 8, 3);
      ctx.fillStyle = "#737d8c"; ctx.fillRect(3, 10, 10, 2);
      break;
    case I.IRON_CHESTPLATE:
      ctx.fillStyle = "#aeb8c6"; ctx.fillRect(3, 3, 10, 11);
      ctx.fillStyle = "#edf2f7"; ctx.fillRect(5, 4, 6, 7);
      ctx.fillStyle = "#657080"; ctx.fillRect(3, 12, 10, 2);
      break;
    case I.IRON_LEGGINGS:
      ctx.fillStyle = "#b8c2d0"; ctx.fillRect(3, 2, 10, 5);
      ctx.fillRect(4, 7, 3, 7); ctx.fillRect(9, 7, 3, 7);
      ctx.fillStyle = "#687486"; ctx.fillRect(4, 12, 3, 2); ctx.fillRect(9, 12, 3, 2);
      break;
    case I.IRON_BOOTS:
      ctx.fillStyle = "#b9c3d1"; ctx.fillRect(2, 6, 5, 7); ctx.fillRect(9, 6, 5, 7);
      ctx.fillStyle = "#687486"; ctx.fillRect(2, 12, 5, 2); ctx.fillRect(9, 12, 5, 2);
      break;
    case I.IRON:
    case I.GOLD: {
      const m = id === I.IRON ? ["#d9d9de", "#a9a9b2", "#76767f"] : ["#ffe066", "#f0b81a", "#b8860b"];
      ctx.fillStyle = m[1];
      ctx.fillRect(2, 6, 12, 6);
      ctx.fillStyle = m[0];
      ctx.fillRect(3, 6, 11, 2);
      ctx.fillRect(2, 6, 1, 5);
      ctx.fillStyle = m[2];
      ctx.fillRect(2, 11, 12, 1);
      ctx.fillRect(13, 7, 1, 5);
      px(ctx, 5, 9, m[0]);
      px(ctx, 9, 9, m[0]);
      break;
    }
    case I.APPLE:
    case I.GOLDEN_APPLE: {
      const g = id === I.GOLDEN_APPLE;
      disc(ctx, 8, 9.5, 5, 5, (x, y) => (x < 7 && y < 9 ? (g ? "#fff08a" : "#ff6a5c") : y > 11 ? (g ? "#d99a12" : "#a81818") : g ? "#f3c623" : "#d82a2a"));
      line(ctx, 8, 3, 8, 5, "#5e3c1b");
      px(ctx, 9, 3, "#4aa83a");
      px(ctx, 10, 3, "#4aa83a");
      px(ctx, 10, 2, "#6bd04a");
      if (g) {
        px(ctx, 3, 4, "#fff");
        px(ctx, 13, 12, "#fff");
      }
      break;
    }
    case I.MEAT: {
      disc(ctx, 7, 8, 5.5, 4.5, (_x, y) => (y < 7 ? "#e07a88" : y > 9 ? "#a8303e" : "#c9495a"));
      px(ctx, 5, 6, "#f7b6c0");
      px(ctx, 6, 6, "#f7b6c0");
      line(ctx, 11, 11, 14, 14, "#f2ead8");
      px(ctx, 13, 13, "#d8cfb8");
      px(ctx, 14, 12, "#f2ead8");
      px(ctx, 12, 14, "#f2ead8");
      break;
    }
    default: {
      ctx.fillStyle = "#f0f";
      ctx.fillRect(4, 4, 8, 8);
    }
  }
  return c;
}

export function getIconCanvas(id: number): HTMLCanvasElement {
  if (!iconCanvas[id]) iconCanvas[id] = drawItemIcon(id);
  return iconCanvas[id];
}

export function getIcon(id: number): string {
  if (!iconCache[id]) iconCache[id] = getIconCanvas(id).toDataURL();
  return iconCache[id];
}

let ready = false;
export function initSprites() {
  if (ready) return;
  ready = true;
  drawTiles();
  drawCracks();
}
