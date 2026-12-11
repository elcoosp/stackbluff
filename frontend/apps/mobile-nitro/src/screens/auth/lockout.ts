/**
 * Account lockout — ported from the PWA `apps/pwa/src/lib/errorHandler.ts`
 * (in-memory lockout state; identical semantics and function names).
 *
 * The PWA keeps this in module memory too (no persistence), so the Nitro
 * port is behaviorally identical on device: lockout survives navigation but
 * not an app restart, on both platforms.
 */

let lockoutEndTime: number | null = null;

export function getLockoutRemaining(): number {
  if (!lockoutEndTime) return 0;
  return Math.max(0, Math.round((lockoutEndTime - Date.now()) / 1000));
}

export function isAccountLocked(): boolean {
  if (!lockoutEndTime) return false;
  return Date.now() < lockoutEndTime;
}

export function setAccountLockout(durationSeconds: number): void {
  lockoutEndTime = Date.now() + durationSeconds * 1000;
}

export function clearLockout(): void {
  lockoutEndTime = null;
}
