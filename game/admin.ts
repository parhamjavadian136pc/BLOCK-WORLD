export const ADMIN_ACCESS_CODE = "BW-ADMIN-2026";

export function isValidAdminCode(candidate: string): boolean {
  return candidate.trim() === ADMIN_ACCESS_CODE;
}
