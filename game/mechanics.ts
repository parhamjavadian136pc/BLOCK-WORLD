export function getSwimJumpVelocity(currentVelocity: number, dt: number, inWater: boolean, jumpPressed: boolean): number {
  if (!inWater || !jumpPressed) return currentVelocity;
  return Math.max(currentVelocity - Math.max(0, dt) * 58, -8.5);
}

export function getArmoredDamage(damage: number, defense: number): number {
  if (damage <= 0) return 0;
  const reduction = Math.min(0.6, Math.max(0, defense) * 0.08);
  return Math.max(1, Math.ceil(damage * (1 - reduction)));
}

export function canMineTier(requiredTier: number, heldTier: number): boolean {
  return heldTier >= requiredTier;
}

export function isDiamondOre(blockId: number, diamondOreId: number): boolean {
  return blockId === diamondOreId;
}

export function swapEquippedItem<T>(equipped: T | null, incoming: T): { equipped: T; returned: T | null } {
  return { equipped: incoming, returned: equipped };
}
