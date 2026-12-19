export const QUESTS = [
  { title: "First Miner", objective: "Mine 10 blocks", stat: "mined", goal: 10 },
  { title: "Builder", objective: "Place 8 blocks", stat: "placed", goal: 8 },
  { title: "Craftsman", objective: "Craft 3 items", stat: "crafted", goal: 3 },
  { title: "Monster Hunter", objective: "Defeat 3 monsters", stat: "kills", goal: 3 },
  { title: "Master Miner", objective: "Mine 30 blocks in total", stat: "mined", goal: 30 },
] as const;

export type QuestStat = (typeof QUESTS)[number]["stat"];
export type Quest = (typeof QUESTS)[number];

export interface QuestProgress {
  index: number;
  quest: Quest | null;
  progress: number;
  goal: number;
  percent: number;
  complete: boolean;
}

export function getQuestProgress(stats: Record<QuestStat, number>): QuestProgress {
  const index = QUESTS.findIndex((quest) => (stats[quest.stat] ?? 0) < quest.goal);

  if (index < 0) {
    return {
      index: QUESTS.length,
      quest: null,
      progress: 0,
      goal: 0,
      percent: 100,
      complete: true,
    };
  }

  const quest = QUESTS[index];
  const rawProgress = Number.isFinite(stats[quest.stat]) ? stats[quest.stat] : 0;
  const progress = Math.max(0, Math.min(rawProgress, quest.goal));

  return {
    index,
    quest,
    progress,
    goal: quest.goal,
    percent: Math.round((progress / quest.goal) * 100),
    complete: false,
  };
}
