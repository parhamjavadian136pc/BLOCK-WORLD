import test from "node:test";
import assert from "node:assert/strict";
import { getSwimJumpVelocity, getArmoredDamage, canMineTier, isDiamondOre } from "../game/mechanics.ts";
import { ADMIN_ACCESS_CODE, isValidAdminCode } from "../game/admin.ts";
import { B, I, ITEMS, RECIPES } from "../game/data.ts";
import { World } from "../game/world.ts";

test("holding jump underwater gives a strong upward swim impulse", () => {
  const next = getSwimJumpVelocity(0, 1 / 60, true, true);
  assert.ok(next < -0.9);
  assert.equal(getSwimJumpVelocity(0, 0.1, true, false), 0);
  assert.equal(getSwimJumpVelocity(0, 0.1, false, true), 0);
  assert.equal(getSwimJumpVelocity(-10, 1, true, true), -8.5);
});

test("iron armor reduces incoming damage without making the player invincible", () => {
  assert.equal(getArmoredDamage(10, 0), 10);
  assert.equal(getArmoredDamage(10, 4), 7);
  assert.equal(getArmoredDamage(10, 20), 4);
  assert.equal(getArmoredDamage(0, 8), 0);
});

test("diamond ore requires an iron-tier pickaxe", () => {
  assert.equal(canMineTier(3, 2), false);
  assert.equal(canMineTier(3, 3), true);
  assert.equal(canMineTier(3, 4), true);
});

test("only diamond ore triggers the adventure ending", () => {
  assert.equal(isDiamondOre(B.DIAMOND_ORE, B.DIAMOND_ORE), true);
  assert.equal(isDiamondOre(B.GOLD_ORE, B.DIAMOND_ORE), false);
});

test("the offline admin code is checked exactly after trimming whitespace", () => {
  assert.ok(isValidAdminCode(ADMIN_ACCESS_CODE));
  assert.ok(isValidAdminCode("  " + ADMIN_ACCESS_CODE + "  "));
  assert.equal(isValidAdminCode("wrong-code"), false);
});

test("all recipes use a complete 3x3 Minecraft-style pattern", () => {
  assert.ok(RECIPES.length >= 17);
  for (const recipe of RECIPES) {
    assert.equal(recipe.pattern.length, 9);
    const totals = new Map();
    for (const id of recipe.pattern) if (id !== null) totals.set(id, (totals.get(id) ?? 0) + 1);
    for (const [id, count] of recipe.ins) assert.equal(totals.get(id) ?? 0, count, ITEMS[recipe.out].name);
  }
});

test("iron armor recipes have the correct equipment slots and defense values", () => {
  assert.equal(ITEMS[I.IRON_HELMET].armorSlot, "head");
  assert.equal(ITEMS[I.IRON_CHESTPLATE].armorSlot, "chest");
  assert.equal(ITEMS[I.IRON_LEGGINGS].armorSlot, "legs");
  assert.equal(ITEMS[I.IRON_BOOTS].armorSlot, "feet");
  assert.equal(ITEMS[I.IRON_HELMET].defense, 1);
  assert.equal(ITEMS[I.IRON_CHESTPLATE].defense, 2);
});

test("new world generation includes rare diamond ore deep underground", () => {
  const world = new World("block-world-version-two-diamond-test");
  const positions = [];
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 512; x++) {
      if (world.get(x, y) === B.DIAMOND_ORE) positions.push({ x, y });
    }
  }
  assert.ok(positions.length > 0, "expected the seeded world to contain diamond ore");
  assert.ok(positions.every(({ x, y }) => y > world.surf[x] + 45), "diamonds should be deep underground");
});


test("equipping a replacement armor piece returns the old piece to its inventory slot", async () => {
  const { swapEquippedItem } = await import("../game/mechanics.ts");
  const oldHelmet = { id: I.IRON_HELMET, n: 1 };
  const newHelmet = { id: I.IRON_HELMET + 10, n: 1 };
  const result = swapEquippedItem(oldHelmet, newHelmet);
  assert.deepEqual(result.equipped, newHelmet);
  assert.deepEqual(result.returned, oldHelmet);
});


import { ANIMAL_KINDS, getAnimalBody, getAnimalFleeDirection, isAnimalKind } from "../game/animals.ts";

test("the world includes three peaceful animal mob types", () => {
  assert.deepEqual(ANIMAL_KINDS, ["cow", "sheep", "chicken"]);
  for (const kind of ANIMAL_KINDS) assert.equal(isAnimalKind(kind), true);
  assert.equal(isAnimalKind("zombie"), false);
});

test("animals have sensible sizes for their pixel-art bodies", () => {
  for (const kind of ANIMAL_KINDS) {
    const body = getAnimalBody(kind);
    assert.ok(body.w > 0.4 && body.w < 1.2);
    assert.ok(body.h > 0.5 && body.h < 1.2);
  }
  assert.ok(getAnimalBody("cow").w > getAnimalBody("chicken").w);
});

test("peaceful animals flee away from a nearby player", () => {
  assert.equal(getAnimalFleeDirection(2), -1);
  assert.equal(getAnimalFleeDirection(-2), 1);
  assert.equal(getAnimalFleeDirection(8), 0);
  assert.equal(getAnimalFleeDirection(2, 1), 0);
});
