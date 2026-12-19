// Static game data: blocks, items, recipes.

export const W = 512;
export const H = 128;
export const TILE = 16;
export const WATER_LEVEL = 44;
export const INV_SIZE = 36;

export const B = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  WOOD: 4,
  LEAVES: 5,
  COAL_ORE: 6,
  IRON_ORE: 7,
  GOLD_ORE: 8,
  WATER: 9,
  SAND: 10,
  PLANKS: 11,
  BEDROCK: 12,
  TORCH: 13,
  BRICK: 14,
  BACKWALL: 15,
  DIAMOND_ORE: 16,
} as const;

export const I = {
  STICK: 100,
  COAL: 101,
  IRON: 102,
  GOLD: 103,
  APPLE: 104,
  MEAT: 105,
  GOLDEN_APPLE: 106,
  DIAMOND: 107,
  W_PICK: 110,
  S_PICK: 111,
  I_PICK: 112,
  W_AXE: 113,
  S_AXE: 114,
  W_SWORD: 120,
  S_SWORD: 121,
  I_SWORD: 122,
  IRON_HELMET: 130,
  IRON_CHESTPLATE: 131,
  IRON_LEGGINGS: 132,
  IRON_BOOTS: 133,
} as const;

export type ToolKind = "pick" | "axe" | "sword";
export type ArmorSlot = "head" | "chest" | "legs" | "feet";

export interface BlockInfo {
  name: string;
  solid: boolean;
  hardness: number; // seconds by hand
  tool: "pick" | "axe" | "hand";
  tier: number; // minimum pickaxe tier
  cost: number; // light absorption
}

export const BLOCKS: Record<number, BlockInfo> = {
  [B.AIR]: { name: "Air", solid: false, hardness: 0, tool: "hand", tier: 0, cost: 1 },
  [B.GRASS]: { name: "Grass", solid: true, hardness: 0.6, tool: "hand", tier: 0, cost: 2 },
  [B.DIRT]: { name: "Dirt", solid: true, hardness: 0.5, tool: "hand", tier: 0, cost: 2 },
  [B.STONE]: { name: "Stone", solid: true, hardness: 3, tool: "pick", tier: 1, cost: 2 },
  [B.WOOD]: { name: "Wood", solid: true, hardness: 1.6, tool: "axe", tier: 0, cost: 2 },
  [B.LEAVES]: { name: "Leaves", solid: false, hardness: 0.2, tool: "axe", tier: 0, cost: 2 },
  [B.COAL_ORE]: { name: "Coal Ore", solid: true, hardness: 3.5, tool: "pick", tier: 1, cost: 2 },
  [B.IRON_ORE]: { name: "Iron Ore", solid: true, hardness: 4.5, tool: "pick", tier: 2, cost: 2 },
  [B.GOLD_ORE]: { name: "Gold Ore", solid: true, hardness: 5, tool: "pick", tier: 3, cost: 2 },
  [B.WATER]: { name: "Water", solid: false, hardness: 999, tool: "hand", tier: 0, cost: 1 },
  [B.SAND]: { name: "Sand", solid: true, hardness: 0.45, tool: "hand", tier: 0, cost: 2 },
  [B.PLANKS]: { name: "Planks", solid: true, hardness: 1.2, tool: "axe", tier: 0, cost: 2 },
  [B.BEDROCK]: { name: "Bedrock", solid: true, hardness: Infinity, tool: "hand", tier: 99, cost: 2 },
  [B.TORCH]: { name: "Torch", solid: false, hardness: 0.05, tool: "hand", tier: 0, cost: 1 },
  [B.BRICK]: { name: "Stone Bricks", solid: true, hardness: 3.5, tool: "pick", tier: 1, cost: 2 },
  [B.BACKWALL]: { name: "Wall", solid: false, hardness: 999, tool: "hand", tier: 0, cost: 1 },
  [B.DIAMOND_ORE]: { name: "Diamond Ore", solid: true, hardness: 7, tool: "pick", tier: 3, cost: 2 },
};

export const SOLID = new Uint8Array(256);
export const COST = new Uint8Array(256).fill(1);
for (const k of Object.keys(BLOCKS)) {
  const id = +k;
  SOLID[id] = BLOCKS[id].solid ? 1 : 0;
  COST[id] = BLOCKS[id].cost;
}

export interface ToolInfo {
  kind: ToolKind;
  tier: number;
  speed: number;
  dmg: number;
}

export interface ItemInfo {
  id: number;
  name: string;
  stack: number;
  block?: number;
  tool?: ToolInfo;
  food?: number;
  heal?: number;
  armorSlot?: ArmorSlot;
  defense?: number;
  desc: string;
}

export const ITEMS: Record<number, ItemInfo> = {};

function def(i: Partial<ItemInfo> & { id: number; name: string; desc?: string }) {
  ITEMS[i.id] = { stack: 64, desc: "", ...i } as ItemInfo;
}

def({ id: B.DIRT, name: "Dirt", block: B.DIRT, desc: "A basic building block." });
def({ id: B.STONE, name: "Stone", block: B.STONE, desc: "Sturdy building block." });
def({ id: B.WOOD, name: "Wood", block: B.WOOD, desc: "Craft into planks." });
def({ id: B.LEAVES, name: "Leaves", block: B.LEAVES, desc: "Decorative foliage." });
def({ id: B.SAND, name: "Sand", block: B.SAND, desc: "Soft beach sand." });
def({ id: B.PLANKS, name: "Wooden Planks", block: B.PLANKS, desc: "Basic building material." });
def({ id: B.TORCH, name: "Torch", block: B.TORCH, desc: "Lights up the dark." });
def({ id: B.BRICK, name: "Stone Bricks", block: B.BRICK, desc: "Polished building block." });
def({ id: B.GRASS, name: "Grass Block", block: B.GRASS, desc: "" });
def({ id: B.COAL_ORE, name: "Coal Ore", block: B.COAL_ORE, desc: "" });
def({ id: B.DIAMOND_ORE, name: "Diamond Ore", block: B.DIAMOND_ORE, desc: "A rare ore found deep underground." });

def({ id: I.STICK, name: "Stick", desc: "Handle for tools." });
def({ id: I.COAL, name: "Coal", desc: "Fuel for torches." });
def({ id: I.IRON, name: "Iron", desc: "Used for iron tools." });
def({ id: I.GOLD, name: "Gold", desc: "Shiny and valuable." });
def({ id: I.APPLE, name: "Apple", food: 4, desc: "Right-click to eat. +4 hunger." });
def({ id: I.MEAT, name: "Raw Meat", food: 5, desc: "Right-click to eat. +5 hunger." });
def({ id: I.GOLDEN_APPLE, name: "Golden Apple", food: 8, heal: 10, desc: "Restores hunger and health." });
def({ id: I.DIAMOND, name: "Diamond", desc: "A rare gem. Finding one completes the adventure." });

def({ id: I.IRON_HELMET, name: "Iron Helmet", stack: 1, armorSlot: "head", defense: 1, desc: "Iron head protection." });
def({ id: I.IRON_CHESTPLATE, name: "Iron Chestplate", stack: 1, armorSlot: "chest", defense: 2, desc: "Strong iron body armor." });
def({ id: I.IRON_LEGGINGS, name: "Iron Leggings", stack: 1, armorSlot: "legs", defense: 2, desc: "Iron leg protection." });
def({ id: I.IRON_BOOTS, name: "Iron Boots", stack: 1, armorSlot: "feet", defense: 1, desc: "Iron boots for safer journeys." });

def({ id: I.W_PICK, name: "Wooden Pickaxe", stack: 1, tool: { kind: "pick", tier: 1, speed: 2.5, dmg: 3 }, desc: "Mines stone and coal." });
def({ id: I.S_PICK, name: "Stone Pickaxe", stack: 1, tool: { kind: "pick", tier: 2, speed: 4, dmg: 4 }, desc: "Mines iron." });
def({ id: I.I_PICK, name: "Iron Pickaxe", stack: 1, tool: { kind: "pick", tier: 3, speed: 6, dmg: 5 }, desc: "Mines gold." });
def({ id: I.W_AXE, name: "Wooden Axe", stack: 1, tool: { kind: "axe", tier: 0, speed: 3, dmg: 4 }, desc: "Chops wood quickly." });
def({ id: I.S_AXE, name: "Stone Axe", stack: 1, tool: { kind: "axe", tier: 0, speed: 5, dmg: 5 }, desc: "Chops wood very quickly." });
def({ id: I.W_SWORD, name: "Wooden Sword", stack: 1, tool: { kind: "sword", tier: 0, speed: 1, dmg: 5 }, desc: "Better against monsters." });
def({ id: I.S_SWORD, name: "Stone Sword", stack: 1, tool: { kind: "sword", tier: 0, speed: 1, dmg: 7 }, desc: "A solid weapon." });
def({ id: I.I_SWORD, name: "Iron Sword", stack: 1, tool: { kind: "sword", tier: 0, speed: 1, dmg: 10 }, desc: "A fine weapon." });

export interface Recipe {
  out: number;
  n: number;
  ins: [number, number][];
  pattern: (number | null)[];
}

export const RECIPES: Recipe[] = [
  { out: B.PLANKS, n: 4, ins: [[B.WOOD, 1]], pattern: [null, null, null, null, B.WOOD, null, null, null, null] },
  { out: I.STICK, n: 4, ins: [[B.PLANKS, 2]], pattern: [null, B.PLANKS, null, null, B.PLANKS, null, null, null, null] },
  { out: B.TORCH, n: 4, ins: [[I.COAL, 1], [I.STICK, 1]], pattern: [null, I.COAL, null, null, I.STICK, null, null, null, null] },
  { out: I.W_PICK, n: 1, ins: [[B.PLANKS, 3], [I.STICK, 2]], pattern: [B.PLANKS, B.PLANKS, B.PLANKS, null, I.STICK, null, null, I.STICK, null] },
  { out: I.W_AXE, n: 1, ins: [[B.PLANKS, 3], [I.STICK, 2]], pattern: [B.PLANKS, B.PLANKS, null, B.PLANKS, I.STICK, null, null, I.STICK, null] },
  { out: I.W_SWORD, n: 1, ins: [[B.PLANKS, 2], [I.STICK, 1]], pattern: [null, B.PLANKS, null, null, B.PLANKS, null, null, I.STICK, null] },
  { out: I.S_PICK, n: 1, ins: [[B.STONE, 3], [I.STICK, 2]], pattern: [B.STONE, B.STONE, B.STONE, null, I.STICK, null, null, I.STICK, null] },
  { out: I.S_AXE, n: 1, ins: [[B.STONE, 3], [I.STICK, 2]], pattern: [B.STONE, B.STONE, null, B.STONE, I.STICK, null, null, I.STICK, null] },
  { out: I.S_SWORD, n: 1, ins: [[B.STONE, 2], [I.STICK, 1]], pattern: [null, B.STONE, null, null, B.STONE, null, null, I.STICK, null] },
  { out: I.I_PICK, n: 1, ins: [[I.IRON, 3], [I.STICK, 2]], pattern: [I.IRON, I.IRON, I.IRON, null, I.STICK, null, null, I.STICK, null] },
  { out: I.I_SWORD, n: 1, ins: [[I.IRON, 2], [I.STICK, 1]], pattern: [null, I.IRON, null, null, I.IRON, null, null, I.STICK, null] },
  { out: B.BRICK, n: 4, ins: [[B.STONE, 4]], pattern: [B.STONE, B.STONE, null, B.STONE, B.STONE, null, null, null, null] },
  { out: I.GOLDEN_APPLE, n: 1, ins: [[I.APPLE, 1], [I.GOLD, 8]], pattern: [I.GOLD, I.GOLD, I.GOLD, I.GOLD, I.APPLE, I.GOLD, I.GOLD, I.GOLD, I.GOLD] },
  { out: I.IRON_HELMET, n: 1, ins: [[I.IRON, 5]], pattern: [I.IRON, I.IRON, I.IRON, I.IRON, null, I.IRON, null, null, null] },
  { out: I.IRON_CHESTPLATE, n: 1, ins: [[I.IRON, 8]], pattern: [I.IRON, null, I.IRON, I.IRON, I.IRON, I.IRON, I.IRON, I.IRON, I.IRON] },
  { out: I.IRON_LEGGINGS, n: 1, ins: [[I.IRON, 7]], pattern: [I.IRON, I.IRON, I.IRON, I.IRON, null, I.IRON, I.IRON, null, I.IRON] },
  { out: I.IRON_BOOTS, n: 1, ins: [[I.IRON, 4]], pattern: [null, null, null, I.IRON, null, I.IRON, I.IRON, null, I.IRON] },
];

export function dropFor(block: number, rnd: () => number): { id: number; n: number } | null {
  switch (block) {
    case B.GRASS:
      return { id: B.DIRT, n: 1 };
    case B.STONE:
      return { id: B.STONE, n: 1 };
    case B.COAL_ORE:
      return { id: I.COAL, n: 1 };
    case B.IRON_ORE:
      return { id: I.IRON, n: 1 };
    case B.GOLD_ORE:
      return { id: I.GOLD, n: 1 };
    case B.DIAMOND_ORE:
      return { id: I.DIAMOND, n: 1 };
    case B.LEAVES: {
      const r = rnd();
      if (r < 0.1) return { id: I.APPLE, n: 1 };
      if (r < 0.4) return { id: B.LEAVES, n: 1 };
      return null;
    }
    case B.BEDROCK:
    case B.WATER:
    case B.AIR:
      return null;
    default:
      return { id: block, n: 1 };
  }
}
