export const ANIMAL_KINDS = ["cow", "sheep", "chicken"] as const;

export type AnimalKind = (typeof ANIMAL_KINDS)[number];

export function isAnimalKind(kind: string): kind is AnimalKind {
  return (ANIMAL_KINDS as readonly string[]).includes(kind);
}

export function getAnimalBody(kind: AnimalKind): { w: number; h: number } {
  switch (kind) {
    case "cow": return { w: 0.95, h: 0.95 };
    case "sheep": return { w: 0.9, h: 0.9 };
    case "chicken": return { w: 0.58, h: 0.7 };
  }
}

/** Returns the direction away from the player, or zero when not startled. */
export function getAnimalFleeDirection(dx: number, fleeRange = 4.5): -1 | 0 | 1 {
  if (Math.abs(dx) >= fleeRange) return 0;
  return dx >= 0 ? -1 : 1;
}
