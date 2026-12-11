import { type StackNavigationProp, useNavigation } from 'nitro-ui-navigation';
import { ScrollView, ScrollViewContent, Text, View } from 'nitro-ui-renderer';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AuthErrorBanner,
  AuthField,
  AuthLegalFooter,
  AuthLink,
  AuthTitle,
  PrimaryButton,
} from '../components/auth/AuthChrome';
import { GlassPanel } from '../components/glass/GlassPanel';
import { authApi } from '../lib/api';
import type { AuthRoutes } from '../lib/navigationMap';
import { useAuthStore } from '../stores/authStore';
import { COLORS, SCREEN } from '../theme/tokens';
import {
  AUTH_STEPS,
  lockoutMessage,
  loginDisabled,
  validateEmail,
  validatePassword,
  validateUsername,
} from './auth/authLogic';
import {
  clearLockout,
  getLockoutRemaining,
  isAccountLocked,
  setAccountLockout,
} from './auth/lockout';

type Nav = StackNavigationProp<AuthRoutes>;

/**
 * U0 Auth screens — Nitro port of the PWA auth routes at parity:
 *   - Login        ← apps/pwa/src/routes/login.tsx
 *   - Register     ← apps/pwa/src/routes/register.tsx (3-step wizard)
 *   - Forgot       ← apps/pwa/src/routes/forgot-password.tsx
 *   - Reset        ← apps/pwa/src/routes/reset-password.tsx
 *   - VerifyEmail  ← apps/pwa/src/routes/verify-email.tsx
 *
 * All five hit the real backend (`/api/auth/*`, same contract as the PWA
 * `shared/src/auth/api.ts`). Design language, tokens, states and motion are
 * pinned by tests/tokens.parity.test.ts and tests/authScreens.test.ts.
 */

/** Shared screen chrome: backdrop + centered scrolling column. */
function AuthScreen({ children }: { children: React.ReactNode }) {
  return (
    <View
      layout={{ flex: 1, justifyContent: 'center', paddingHorizontal: 16 }}
      style={{
        // PWA: radial-gradient(circle at center, #1a1b1e → #0a0a0a). The
        // renderer only supports linear gradients — documented delta; the
        // vertical linear approximation matches the same endpoints.
        background: {
          type: 'linear-gradient',
          colors: [SCREEN.radialBackground.center, SCREEN.radialBackground.edge],
          start: { x: 0.5, y: 0 },
          end: { x: 0.5, y: 1 },
        },
      }}
    >
      <ScrollView layout={{ flex: 1 }}>
        <ScrollViewContent layout={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 32 }}>
          {children}
        </ScrollViewContent>
      </ScrollView>
    </View>
  );
}

const LEGAL_LINKS = [
  { label: 'Terms of Service' },
  { label: 'Privacy Policy' },
  { label: 'Responsible Gaming' },
] as const;

function AuthFooter({ onLegal }: { onLegal: (label: string) => void }) {
  return (
    <AuthLegalFooter
      links={LEGAL_LINKS.map((link) => [link.label, () => onLegal(link.label)] as const)}
    />
  );
}

/** Per-step validation messages — pinned in ./auth/authLogic.ts. */
export { validateEmail, validatePassword, validateUsername };

export function LoginScreen() {
  const navigation = useNavigation<Nav>();
  const login = useAuthStore((s) => s.login);
  const loading = useAuthStore((s) => s.loading);
  const error = useAuthStore((s) => s.error);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [lockoutSeconds, setLockoutSeconds] = useState(0);

  // PWA login.tsx lockout effect: a 1s ticker while the account is locked.
  useEffect(() => {
    if (!isAccountLocked()) return;
    const update = () => {
      const remaining = getLockoutRemaining();
      setLockoutSeconds(remaining);
      if (remaining <= 0) clearLockout();
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  const emailError = useMemo(() => (email.length > 0 ? validateEmail(email) : null), [email]);

  const submit = () => {
    const emailValidation = validateEmail(email);
    const passwordValidation = validatePassword(password);
    if (emailValidation || passwordValidation || isAccountLocked()) return;
    // The PWA arms its in-memory lockout from the global error handler on
    // repeated auth failures; the Nitro port arms the same lockout when the
    // login promise rejects.
    login(email, password).catch(() => setAccountLockout(30));
  };

  return (
    <AuthScreen>
      <AuthTitle>StackBluff</AuthTitle>
      <GlassPanel>
        <AuthField
          label="Email Address"
          placeholder="user@stackbluff.com"
          value={email}
          onTextChanged={setEmail}
          error={emailError}
        />
        <AuthField
          label="Password"
          placeholder="••••••••"
          value={password}
          onTextChanged={setPassword}
          error={password.length > 0 ? validatePassword(password) : null}
        />
        {isAccountLocked() ? (
          <Text fontSize={SCREEN.errorFontSize} color={SCREEN.errorColor} textAlign="center">
            {lockoutMessage(lockoutSeconds)}
          </Text>
        ) : null}
        <AuthErrorBanner message={error} />
        <PrimaryButton
          label={loading ? 'AUTHENTICATING...' : 'SIGN IN'}
          disabled={loginDisabled({ loading, email, password, locked: isAccountLocked() })}
          onTap={submit}
        />
        <AuthLink prefix="Forgot password?" onTap={() => navigation.push('ForgotPassword')} />
        <AuthLink
          prefix="New to StackBluff?"
          highlight="Create account"
          onTap={() => navigation.push('Register')}
        />
      </GlassPanel>
      <AuthFooter onLegal={() => undefined} />
    </AuthScreen>
  );
}

/**
 * 3-step register wizard — same step split and per-step messages as
 * register.tsx (`step1Schema`/`step2Schema`/`step3Schema`).
 */
export function RegisterScreen() {
  const navigation = useNavigation<Nav>();
  const register = useAuthStore((s) => s.register);
  const loading = useAuthStore((s) => s.loading);
  const error = useAuthStore((s) => s.error);
  const [step, setStep] = useState(1);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const stepError =
    step === 1
      ? validateUsername(username)
      : step === 2
        ? validateEmail(email)
        : validatePassword(password);

  const next = () => {
    if (stepError) return;
    if (step < 3) {
      setStep(step + 1);
      return;
    }
    register(username, email, password).catch(() => undefined);
  };

  return (
    <AuthScreen>
      <AuthTitle>StackBluff</AuthTitle>
      <GlassPanel>
        <Text fontSize={SCREEN.labelFontSize} color={SCREEN.labelColor} textAlign="center">
          {`STEP ${step} OF ${AUTH_STEPS}`}
        </Text>
        {step === 1 ? (
          <AuthField
            label="Username"
            placeholder="player_one"
            value={username}
            onTextChanged={setUsername}
            error={stepError}
          />
        ) : null}
        {step === 2 ? (
          <AuthField
            label="Email Address"
            placeholder="user@stackbluff.com"
            value={email}
            onTextChanged={setEmail}
            error={stepError}
          />
        ) : null}
        {step === 3 ? (
          <AuthField
            label="Password"
            placeholder="••••••••"
            value={password}
            onTextChanged={setPassword}
            error={stepError}
          />
        ) : null}
        <AuthErrorBanner message={error} />
        <PrimaryButton
          label={loading ? 'CREATING...' : step === 3 ? 'CREATE ACCOUNT' : 'CONTINUE'}
          disabled={loading || stepError !== null}
          onTap={next}
        />
        {step > 1 ? (
          <PrimaryButton label="BACK" disabled={loading} onTap={() => setStep(step - 1)} />
        ) : null}
        <AuthLink prefix="Back to sign in" onTap={() => navigation.goBack()} />
      </GlassPanel>
      <AuthFooter onLegal={() => undefined} />
    </AuthScreen>
  );
}

export function ForgotPasswordScreen() {
  const navigation = useNavigation<Nav>();
  const [email, setEmail] = useState('');
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const emailError = useMemo(() => (email.length > 0 ? validateEmail(email) : null), [email]);

  // Real API — the pre-parity screen faked success with setSent(true).
  const submit = () => {
    if (!email || emailError) return;
    setPending(true);
    setError(null);
    authApi
      .forgotPassword(email)
      .then(() => setSent(true))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : 'Request failed'))
      .finally(() => setPending(false));
  };

  if (sent) {
    return (
      <AuthScreen>
        <AuthTitle>StackBluff</AuthTitle>
        <GlassPanel>
          <Text fontSize={24} fontWeight="semibold" color={COLORS.onSurface} textAlign="center">
            Check your email
          </Text>
          <Text
            fontSize={SCREEN.errorFontSize + 2}
            color={COLORS.onSurfaceVariant}
            textAlign="center"
          >
            If the email exists, we've sent a password reset link.
          </Text>
          <PrimaryButton label="Back to Sign In" onTap={() => navigation.goBack()} />
        </GlassPanel>
        <AuthFooter onLegal={() => undefined} />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen>
      <AuthTitle>StackBluff</AuthTitle>
      <GlassPanel>
        <AuthField
          label="Email Address"
          placeholder="user@stackbluff.com"
          value={email}
          onTextChanged={setEmail}
          error={emailError}
        />
        <AuthErrorBanner message={error} />
        <PrimaryButton
          label={pending ? 'SENDING...' : 'SEND RESET LINK'}
          disabled={pending || !email || emailError !== null}
          onTap={submit}
        />
        <AuthLink prefix="BACK TO SIGN IN" onTap={() => navigation.goBack()} />
      </GlassPanel>
      <AuthFooter onLegal={() => undefined} />
    </AuthScreen>
  );
}

export function ResetPasswordScreen({ route }: { route: { params: AuthRoutes['ResetPassword'] } }) {
  const navigation = useNavigation<Nav>();
  const token = route.params?.token;
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [succeeded, setSucceeded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passwordError = useMemo(
    () => (password.length > 0 ? validatePassword(password) : null),
    [password],
  );
  const submitted = useRef(false);

  // Real API — the pre-parity screen rendered no form and called nothing.
  const submit = () => {
    if (!token || !password || passwordError || submitted.current) return;
    submitted.current = true;
    setPending(true);
    setError(null);
    authApi
      .resetPassword(token, password)
      .then(() => setSucceeded(true))
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Request failed');
        submitted.current = false;
      })
      .finally(() => setPending(false));
  };

  if (!token) {
    return (
      <AuthScreen>
        <AuthTitle>StackBluff</AuthTitle>
        <GlassPanel>
          <Text fontSize={24} fontWeight="semibold" color={COLORS.onSurface} textAlign="center">
            Invalid Reset Link
          </Text>
          <Text
            fontSize={SCREEN.errorFontSize + 2}
            color={COLORS.onSurfaceVariant}
            textAlign="center"
          >
            The password reset link is missing or invalid.
          </Text>
          <PrimaryButton label="Back to Sign In" onTap={() => navigation.goBack()} />
        </GlassPanel>
        <AuthFooter onLegal={() => undefined} />
      </AuthScreen>
    );
  }

  if (succeeded) {
    return (
      <AuthScreen>
        <AuthTitle>StackBluff</AuthTitle>
        <GlassPanel>
          <Text fontSize={24} fontWeight="semibold" color={COLORS.onSurface} textAlign="center">
            Password Reset Successful
          </Text>
          <Text
            fontSize={SCREEN.errorFontSize + 2}
            color={COLORS.onSurfaceVariant}
            textAlign="center"
          >
            You can now sign in with your new password.
          </Text>
          <PrimaryButton label="Back to Sign In" onTap={() => navigation.goBack()} />
        </GlassPanel>
        <AuthFooter onLegal={() => undefined} />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen>
      <AuthTitle>StackBluff</AuthTitle>
      <GlassPanel>
        <AuthField
          label="New Password"
          placeholder="••••••••"
          value={password}
          onTextChanged={setPassword}
          error={passwordError}
        />
        <AuthErrorBanner message={error} />
        <PrimaryButton
          label={pending ? 'RESETTING...' : 'RESET PASSWORD'}
          disabled={pending || password.length === 0 || passwordError !== null}
          onTap={submit}
        />
      </GlassPanel>
      <AuthFooter onLegal={() => undefined} />
    </AuthScreen>
  );
}

export function VerifyEmailScreen({ route }: { route: { params: AuthRoutes['VerifyEmail'] } }) {
  const navigation = useNavigation<Nav>();
  const token = route.params?.token;
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);

  // Real API — the pre-parity screen rendered a static subtitle and called
  // nothing (GET /api/auth/verify-email?token=…, shared/src/auth/api.ts).
  useEffect(() => {
    if (!token) {
      setStatus('error');
      return;
    }
    let active = true;
    authApi
      .verifyEmail(token)
      .then(() => {
        if (active) setStatus('success');
      })
      .catch((err: unknown) => {
        if (active) {
          setStatus('error');
          setError(err instanceof Error ? err.message : 'Verification failed');
        }
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <AuthScreen>
      <AuthTitle>StackBluff</AuthTitle>
      <GlassPanel>
        {status === 'loading' ? (
          <Text
            fontSize={SCREEN.errorFontSize + 2}
            color={COLORS.onSurfaceVariant}
            textAlign="center"
          >
            Verifying…
          </Text>
        ) : null}
        {status === 'success' ? (
          <>
            <Text fontSize={24} fontWeight="semibold" color={COLORS.onSurface} textAlign="center">
              Email verified successfully!
            </Text>
            <PrimaryButton label="SIGN IN" onTap={() => navigation.push('Login')} />
          </>
        ) : null}
        {status === 'error' ? (
          <>
            <Text fontSize={24} fontWeight="semibold" color={COLORS.onSurface} textAlign="center">
              Verification failed
            </Text>
            {error ? (
              <AuthErrorBanner message={error} />
            ) : (
              <Text
                fontSize={SCREEN.errorFontSize + 2}
                color={COLORS.onSurfaceVariant}
                textAlign="center"
              >
                Open this screen from your verification email.
              </Text>
            )}
            <PrimaryButton label="Back to Sign In" onTap={() => navigation.push('Login')} />
          </>
        ) : null}
      </GlassPanel>
      <AuthFooter onLegal={() => undefined} />
    </AuthScreen>
  );
}
