/**
 * Backend origin resolution — mirrors the canonical Expo mobile app
 * (`frontend/apps/mobile/src/services/native/config.ts` `getApiBaseUrl`):
 * 1. `STACKBLUFF_API_URL` env/override when set (dev: emulator host)
 * 2. Production default `https://stackbluff.com`
 *
 * The PWA is same-origin (Vite proxies `/api` + `/ws` to localhost:3000);
 * a native host has no origin, so the base URL must be absolute.
 */

type EnvLike = Record<string, string | undefined>;

export function getApiBaseUrl(): string {
  const fromEnv =
    typeof process !== 'undefined'
      ? (process.env as unknown as EnvLike | undefined)?.STACKBLUFF_API_URL
      : undefined;
  if (fromEnv && fromEnv.trim().length > 0) return fromEnv.trim().replace(/\/$/, '');
  return 'https://stackbluff.com';
}

/** WebSocket base derived from the REST origin (`https://h` → `wss://h`). */
export function getWsBaseUrl(): string {
  return getApiBaseUrl().replace(/^http/, 'ws');
}
