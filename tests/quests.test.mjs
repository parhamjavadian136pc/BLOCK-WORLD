import test from "node:test";
import assert from "node:assert/strict";
import { getQuestProgress, QUESTS } from "../game/quests.ts";

const emptyStats = () => ({ mined: 0, placed: 0, crafted: 0, kills: 0 });

test("starts with the first mining mission", () => {
  const result = getQuestProgress(emptyStats());
  assert.equal(result.index, 0);
  assert.equal(result.quest?.title, "First Miner");
  assert.equal(result.progress, 0);
  assert.equal(result.goal, 10);
  assert.equal(result.percent, 0);
  assert.equal(result.complete, false);
});

test("shows partial progress and does not advance early", () => {
  const stats = { ...emptyStats(), mined: 9 };
  const result = getQuestProgress(stats);
  assert.equal(result.index, 0);
  assert.equal(result.progress, 9);
  assert.equal(result.percent, 90);
});

test("advances only after the current objective is complete", () => {
  const stats = { ...emptyStats(), mined: 10 };
  const result = getQuestProgress(stats);
  assert.equal(result.index, 1);
  assert.equal(result.quest?.title, "Builder");
  assert.equal(result.progress, 0);
});

test("missions unlock in the intended order", () => {
  const cases = [
    [{ mined: 10, placed: 0, crafted: 0, kills: 0 }, "Builder"],
    [{ mined: 10, placed: 8, crafted: 0, kills: 0 }, "Craftsman"],
    [{ mined: 10, placed: 8, crafted: 3, kills: 0 }, "Monster Hunter"],
    [{ mined: 10, placed: 8, crafted: 3, kills: 3 }, "Master Miner"],
  ];
  for (const [stats, title] of cases) {
    assert.equal(getQuestProgress(stats).quest?.title, title);
  }
});

test("skips objectives already exceeded and starts the next one cleanly", () => {
  const result = getQuestProgress({ ...emptyStats(), mined: 99 });
  assert.equal(result.index, 1);
  assert.equal(result.quest?.title, "Builder");
  assert.equal(result.progress, 0);
  assert.equal(result.goal, 8);
});

test("reports completion after every mission is finished", () => {
  const result = getQuestProgress({ mined: 30, placed: 8, crafted: 3, kills: 3 });
  assert.equal(result.index, QUESTS.length);
  assert.equal(result.quest, null);
  assert.equal(result.percent, 100);
  assert.equal(result.complete, true);
});

test("handles negative or non-finite progress safely", () => {
  const negative = getQuestProgress({ ...emptyStats(), mined: -5 });
  assert.equal(negative.progress, 0);
  const invalid = getQuestProgress({ ...emptyStats(), mined: Number.NaN });
  assert.equal(invalid.progress, 0);
});
