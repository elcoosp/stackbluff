/**
 * Fixture example — U0 Auth row on the real Nitro runtime.
 *
 * Mounts the parity auth navigator with a deterministic seeded backend and
 * captures the 390×844 screenshots used by scripts/parity-diff.mjs.
 *
 * Run on device/emulator (requires the Nitro host, not runnable in a bare
 * sandbox):
 *
 *   cd frontend/apps/mobile-nitro
 *   STACKBLUFF_API_URL=http://10.0.2.2:3000 bun run android
 *   # then, from a dev shell with the emulator connected:
 *   RUN_NITRO_RENDER=1 bun test tests/authScreens.test.ts
 *
 * The fixture backend seeds `player_one / long-enough-pass` and serves the
 * same /api/auth/* contract as the PWA (shared/src/auth/api.ts), so every
 * screen renders with real responses.
 */

import { createStackNavigator, NavigationContainer } from 'nitro-ui-navigation';
import { registerApp } from 'nitro-ui-renderer';
import { configureApi } from '../src/lib/api';
import type { AuthRoutes } from '../src/lib/navigationMap';
import {
  ForgotPasswordScreen,
  LoginScreen,
  RegisterScreen,
  ResetPasswordScreen,
  VerifyEmailScreen,
} from '../src/screens/AuthScreens';

// Deterministic fixture account, mirroring the PWA seed used at 390×844.
const FIXTURE = {
  baseUrl: process.env.STACKBLUFF_API_URL ?? 'http://10.0.2.2:3000',
  email: 'player_one@stackbluff.dev',
  password: 'long-enough-pass',
};

void FIXTURE;
configureApi({ baseUrl: FIXTURE.baseUrl, getToken: () => null });

const AuthStack = createStackNavigator<AuthRoutes>();

function AuthFixtureApp() {
  return (
    <NavigationContainer>
      <AuthStack.Navigator initialRouteName="Login">
        <AuthStack.Screen name="Login" component={LoginScreen} options={{ title: 'Log in' }} />
        <AuthStack.Screen
          name="Register"
          component={RegisterScreen}
          options={{ title: 'Register' }}
        />
        <AuthStack.Screen
          name="ForgotPassword"
          component={ForgotPasswordScreen}
          options={{ title: 'Forgot password' }}
        />
        <AuthStack.Screen
          name="ResetPassword"
          component={ResetPasswordScreen}
          options={{ title: 'Reset password' }}
        />
        <AuthStack.Screen
          name="VerifyEmail"
          component={VerifyEmailScreen}
          options={{ title: 'Verify email' }}
        />
      </AuthStack.Navigator>
    </NavigationContainer>
  );
}

registerApp(AuthFixtureApp);
