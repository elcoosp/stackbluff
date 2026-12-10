import { useState } from 'react';
import { useNavigation, type StackNavigationProp } from 'nitro-ui-navigation';
import { TextInput } from 'nitro-ui-renderer';
import { Button, Card, COLORS, MutedText, Screen, Subtitle, Title } from '../components/ui';
import type { AuthRoutes } from '../lib/navigationMap';
import { useAuthStore } from '../stores/authStore';

type Nav = StackNavigationProp<AuthRoutes>;

function Field({ placeholder, value, onChange }: { placeholder: string; value: string; onChange: (v: string) => void }) {
  return (
    <TextInput
      placeholder={placeholder}
      defaultValue={value}
      onTextChanged={(change) => onChange(change.text)}
      layout={{ marginTop: 10, padding: 12, overflow: 'hidden' }}
      style={{ background: COLORS.bgRaised, cornerRadius: 10 }}
    />
  );
}

export function LoginScreen() {
  const navigation = useNavigation<Nav>();
  const login = useAuthStore((s) => s.login);
  const loading = useAuthStore((s) => s.loading);
  const error = useAuthStore((s) => s.error);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  return (
    <Screen>
      <Title>StackBluff</Title>
      <Subtitle>Log in to take your seat.</Subtitle>
      <Card>
        <Field placeholder="Email" value={email} onChange={setEmail} />
        <Field placeholder="Password" value={password} onChange={setPassword} />
        {error ? <MutedText>{error}</MutedText> : null}
      </Card>
      <Button label={loading ? 'Logging in…' : 'Log in'} disabled={loading || !email || !password} onTap={() => void login(email, password).catch(() => undefined)} />
      <Button label="Create an account" onTap={() => navigation.push('Register')} />
      <Button label="Forgot password?" onTap={() => navigation.push('ForgotPassword')} />
    </Screen>
  );
}

export function RegisterScreen() {
  const navigation = useNavigation<Nav>();
  const register = useAuthStore((s) => s.register);
  const loading = useAuthStore((s) => s.loading);
  const error = useAuthStore((s) => s.error);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  return (
    <Screen>
      <Title>Create account</Title>
      <Subtitle>Free play-money poker.</Subtitle>
      <Card>
        <Field placeholder="Username" value={username} onChange={setUsername} />
        <Field placeholder="Email" value={email} onChange={setEmail} />
        <Field placeholder="Password" value={password} onChange={setPassword} />
        {error ? <MutedText>{error}</MutedText> : null}
      </Card>
      <Button label={loading ? 'Creating…' : 'Register'} disabled={loading || !username || !email || !password} onTap={() => void register(username, email, password).catch(() => undefined)} />
      <Button label="Back to login" onTap={() => navigation.goBack()} />
    </Screen>
  );
}

export function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  return (
    <Screen>
      <Title>Reset password</Title>
      <Subtitle>We email you a reset link.</Subtitle>
      <Card>
        <Field placeholder="Email" value={email} onChange={setEmail} />
        {sent ? <MutedText>Reset link sent. Check your inbox.</MutedText> : null}
      </Card>
      <Button label="Send reset link" disabled={!email} onTap={() => setSent(true)} />
    </Screen>
  );
}

export function ResetPasswordScreen({ route }: { route: { params: AuthRoutes['ResetPassword'] } }) {
  return (
    <Screen>
      <Title>New password</Title>
      <Subtitle>{route.params.token ? 'Token accepted. Choose a new password.' : 'Open this screen from your reset email.'}</Subtitle>
    </Screen>
  );
}

export function VerifyEmailScreen({ route }: { route: { params: AuthRoutes['VerifyEmail'] } }) {
  return (
    <Screen>
      <Title>Verify email</Title>
      <Subtitle>{route.params.token ? 'Verifying…' : 'Open this screen from your verification email.'}</Subtitle>
    </Screen>
  );
}
