/**
 * Pure auth decision logic — shared by the U0 Auth screens so the parity
 * acceptance criteria are unit-testable without the native runtime.
 *
 * Validation messages are quoted verbatim from the PWA zod schemas:
 *   - apps/pwa/src/routes/register.tsx  (step1Schema/step2Schema/step3Schema)
 *   - apps/pwa/src/routes/login.tsx     (loginSchema)
 */

export const AUTH_STEPS = 3;

export function validateUsername(username: string): string | null {
  if (username.length < 3) return 'Username must be at least 3 characters';
  return null;
}

export function validateEmail(email: string): string | null {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Invalid email address';
  return null;
}

export function validatePassword(password: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters';
  return null;
}

/** Inputs for the login submit gate. */
export interface LoginGateInput {
  loading: boolean;
  email: string;
  password: string;
  locked: boolean;
}

/**
 * Disabled policy for the SIGN IN button — mirrors login.tsx
 * (`disabled={loginMutation.isPending || isLocked}` plus the zod form
 * validity gate: non-empty email/password, well-formed email).
 */
export function loginDisabled(input: LoginGateInput): boolean {
  if (input.loading || input.locked) return true;
  if (input.email.length === 0 || input.password.length === 0) return true;
  return validateEmail(input.email) !== null;
}

/** "Account locked. Try again in {seconds} seconds." (login.tsx). */
export function lockoutMessage(seconds: number): string {
  return `Account locked. Try again in ${seconds} seconds.`;
}
