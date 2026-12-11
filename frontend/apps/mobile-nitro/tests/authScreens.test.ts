/**
 * U0 Auth M1 — acceptance tests.
 *
 * Local (pure) tests: validation messages quoted from the PWA zod schemas,
 * login disabled policy, lockout behavior, the REST endpoint contract
 * against the PWA's shared auth API, and the navigation map's auth rows.
 *
 * The render test (importing the real Nitro screens) requires the native
 * runtime — it is gated behind RUN_NITRO_RENDER=1 and runs on device/CI
 * (scripts/parity-diff.mjs); locally it reports as skipped, not green.
 */
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AUTH_ROUTES_CHECK, NAVIGATION_MAP } from '../src/lib/navigationMap';
import {
  AUTH_STEPS,
  lockoutMessage,
  loginDisabled,
  validateEmail,
  validatePassword,
  validateUsername,
} from '../src/screens/auth/authLogic';
import {
  clearLockout,
  getLockoutRemaining,
  isAccountLocked,
  setAccountLockout,
} from '../src/screens/auth/lockout';

const FRONTEND_ROOT = join(import.meta.dir, '..', '..', '..');
const SHARED_AUTH_API = readFileSync(
  join(FRONTEND_ROOT, 'packages/shared/src/auth/api.ts'),
  'utf8',
);
const NITRO_API_TS = readFileSync(join(import.meta.dir, '..', 'src/lib/api.ts'), 'utf8');
const REGISTER_TSX = readFileSync(join(FRONTEND_ROOT, 'apps/pwa/src/routes/register.tsx'), 'utf8');
const LOGIN_TSX = readFileSync(join(FRONTEND_ROOT, 'apps/pwa/src/routes/login.tsx'), 'utf8');

describe('auth validation parity (register.tsx zod schemas)', () => {
  test('username message is quoted from step1Schema', () => {
    expect(REGISTER_TSX).toContain('Username must be at least 3 characters');
    expect(validateUsername('ab')).toBe('Username must be at least 3 characters');
    expect(validateUsername('abc')).toBeNull();
  });

  test('email message is quoted from step2Schema', () => {
    expect(REGISTER_TSX).toContain('Invalid email address');
    expect(validateEmail('not-an-email')).toBe('Invalid email address');
    expect(validateEmail('user@stackbluff.com')).toBeNull();
  });

  test('password message is quoted from step3Schema', () => {
    expect(REGISTER_TSX).toContain('Password must be at least 8 characters');
    expect(validatePassword('short')).toBe('Password must be at least 8 characters');
    expect(validatePassword('long-enough')).toBeNull();
  });

  test('register wizard has the PWA 3-step split', () => {
    // register.tsx: `const [step, setStep] = useState(1);` + three per-step
    // zod schemas. Verified against the web source.
    expect(REGISTER_TSX).toContain('const [step, setStep] = useState(1);');
    expect(AUTH_STEPS).toBe(3);
  });
});

describe('login gate parity (login.tsx disabled policy)', () => {
  test('disabled while pending or locked, empty or invalid input', () => {
    expect(LOGIN_TSX).toContain('disabled={loginMutation.isPending || isLocked}');
    expect(loginDisabled({ loading: false, email: '', password: '', locked: false })).toBe(true);
    expect(
      loginDisabled({
        loading: false,
        email: 'user@stackbluff.com',
        password: 'long-enough',
        locked: false,
      }),
    ).toBe(false);
    expect(
      loginDisabled({
        loading: true,
        email: 'user@stackbluff.com',
        password: 'long-enough',
        locked: false,
      }),
    ).toBe(true);
    expect(
      loginDisabled({
        loading: false,
        email: 'user@stackbluff.com',
        password: 'long-enough',
        locked: true,
      }),
    ).toBe(true);
    expect(
      loginDisabled({ loading: false, email: 'bad', password: 'long-enough', locked: false }),
    ).toBe(true);
  });

  test('lockout message matches the PWA string', () => {
    expect(LOGIN_TSX).toContain('Account locked. Try again in');
    expect(lockoutMessage(42)).toBe('Account locked. Try again in 42 seconds.');
  });
});

describe('in-memory lockout (errorHandler.ts semantics)', () => {
  test('arms, reports remaining seconds and clears', () => {
    clearLockout();
    expect(isAccountLocked()).toBe(false);
    expect(getLockoutRemaining()).toBe(0);
    setAccountLockout(30);
    expect(isAccountLocked()).toBe(true);
    const remaining = getLockoutRemaining();
    expect(remaining).toBeGreaterThan(0);
    expect(remaining).toBeLessThanOrEqual(30);
    clearLockout();
    expect(isAccountLocked()).toBe(false);
  });
});

describe('REST contract parity (shared/src/auth/api.ts)', () => {
  test('nitro authApi hits the same endpoints as the PWA client', () => {
    for (const endpoint of [
      '/auth/login',
      '/auth/register',
      '/auth/forgot-password',
      '/auth/reset-password',
      '/auth/verify-email',
    ]) {
      expect(SHARED_AUTH_API).toContain(endpoint);
      expect(NITRO_API_TS).toContain(endpoint);
    }
    // verify-email is a GET with the token as a query param on both sides.
    expect(SHARED_AUTH_API).toContain('auth/verify-email?token=');
    expect(NITRO_API_TS).toContain('auth/verify-email?token=');
  });

  test('forgot-password posts the same payload shape as the PWA', () => {
    expect(/forgotPassword[\s\S]*?JSON\.stringify\(\{ email \}\)/.test(SHARED_AUTH_API)).toBe(true);
    expect(/forgotPassword[\s\S]*?JSON\.stringify\(\{ email \}\)/.test(NITRO_API_TS)).toBe(true);
  });
});

describe('navigation map auth rows (frozen route contract)', () => {
  test('all five PWA auth routes map to Auth stack screens', () => {
    const authRows = NAVIGATION_MAP.filter((row) => row.kind === 'auth');
    expect(authRows.map((row) => row.pwa)).toEqual([
      '/login',
      '/register',
      '/forgot-password',
      '/reset-password',
      '/verify-email',
    ]);
    expect(authRows.every((row) => AUTH_ROUTES_CHECK.includes(row.nitro.split('/')[1]!))).toBe(
      true,
    );
  });
});

/**
 * Render gate — mounts the REAL Nitro screens against the native renderer.
 * Requires a Nitro host (device/emulator CI job, scripts/parity-diff.mjs);
 * skipped in this sandbox, reported as not-run in .github/pr-body.md.
 */
describe.skipIf(!process.env.RUN_NITRO_RENDER)('auth screens render on the Nitro runtime', () => {
  test('login screen mounts with fixture store state', async () => {
    const screens = await import('../src/screens/AuthScreens');
    const login = screens.LoginScreen();
    expect(login).toBeDefined();
    const register = screens.RegisterScreen();
    expect(register).toBeDefined();
  });
});
