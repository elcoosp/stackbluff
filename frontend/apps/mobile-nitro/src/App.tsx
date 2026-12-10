import {
  NavigationContainer,
  createBottomTabNavigator,
  createStackNavigator,
} from 'nitro-ui-navigation';
import { Platform } from 'nitro-ui-core';
import {
  ForgotPasswordScreen,
  LoginScreen,
  RegisterScreen,
  ResetPasswordScreen,
  VerifyEmailScreen,
} from './screens/AuthScreens';
import {
  ClubsScreen,
  LobbyScreen,
  MissionsScreen,
  PlaceholderScreen,
  ProfileScreen,
  ShopScreen,
  TournamentsScreen,
} from './screens/MainScreens';
import { SettingsDetailScreen, SettingsIndexScreen } from './screens/SettingsScreens';
import { TableScreen } from './screens/TableScreen';
import type { AuthRoutes, MainTabRoutes, RootRoutes, SettingsRoutes } from './lib/navigationMap';
import { clubApi, tournamentApi } from './lib/api';
import { useEffect, useState } from 'react';
import { useAuthStore } from './stores/authStore';

const RootStack = createStackNavigator<RootRoutes>();
const MainTabs = createBottomTabNavigator<MainTabRoutes>();
const AuthStack = createStackNavigator<AuthRoutes>();
const SettingsStack = createStackNavigator<SettingsRoutes>();

function MainTabsNavigator() {
  return (
    <MainTabs.Navigator>
      <MainTabs.Screen name="Lobby" component={LobbyScreen} options={{ title: 'Lobby' }} />
      <MainTabs.Screen name="Tournaments" component={TournamentsScreen} options={{ title: 'Tournaments' }} />
      <MainTabs.Screen name="Clubs" component={ClubsScreen} options={{ title: 'Clubs' }} />
      <MainTabs.Screen name="Shop" component={ShopScreen} options={{ title: 'Shop' }} />
      <MainTabs.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile' }} />
    </MainTabs.Navigator>
  );
}

function AuthNavigator() {
  return (
    <AuthStack.Navigator initialRouteName="Login">
      <AuthStack.Screen name="Login" component={LoginScreen} options={{ title: 'Log in' }} />
      <AuthStack.Screen name="Register" component={RegisterScreen} options={{ title: 'Register' }} />
      <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} options={{ title: 'Forgot password' }} />
      <AuthStack.Screen name="ResetPassword" component={ResetPasswordScreen} options={{ title: 'Reset password' }} />
      <AuthStack.Screen name="VerifyEmail" component={VerifyEmailScreen} options={{ title: 'Verify email' }} />
    </AuthStack.Navigator>
  );
}

function SettingsNavigator() {
  return (
    <SettingsStack.Navigator initialRouteName="SettingsIndex">
      <SettingsStack.Screen name="SettingsIndex" component={SettingsIndexScreen} options={{ title: 'Settings' }} />
      <SettingsStack.Screen name="SettingsAccount" component={() => <SettingsDetailScreen title="Account" body="Profile, email and password." />} options={{ title: 'Account' }} />
      <SettingsStack.Screen name="SettingsAppearance" component={() => <SettingsDetailScreen title="Appearance" body="Theme and table felt." />} options={{ title: 'Appearance' }} />
      <SettingsStack.Screen name="SettingsAudio" component={() => <SettingsDetailScreen title="Audio" body="Sounds, music and spatial presets." />} options={{ title: 'Audio' }} />
      <SettingsStack.Screen name="SettingsNotifications" component={() => <SettingsDetailScreen title="Notifications" body="Push and email preferences." />} options={{ title: 'Notifications' }} />
      <SettingsStack.Screen name="SettingsPayments" component={() => <SettingsDetailScreen title="Payments" body="Purchases and entitlements." />} options={{ title: 'Payments' }} />
      <SettingsStack.Screen name="SettingsPrivacy" component={() => <SettingsDetailScreen title="Privacy" body="Data export and deletion (GDPR)." />} options={{ title: 'Privacy' }} />
      <SettingsStack.Screen name="SettingsTelegram" component={() => <SettingsDetailScreen title="Telegram" body="Linked Telegram account." />} options={{ title: 'Telegram' }} />
    </SettingsStack.Navigator>
  );
}

function TournamentDetailScreen({ route }: { route: { params: RootRoutes['TournamentDetail'] } }) {
  const [name, setName] = useState('Tournament');
  useEffect(() => {
    let active = true;
    tournamentApi.detail(route.params.tournamentId).then(
      (t) => { if (active) setName(t.name); },
      () => undefined,
    );
    return () => { active = false; };
  }, [route.params.tournamentId]);
  return <PlaceholderScreen title={name} body="Blinds, payouts and registration." />;
}

function ClubDetailScreen({ route }: { route: { params: RootRoutes['ClubDetail'] } }) {
  const [name, setName] = useState('Club');
  useEffect(() => {
    let active = true;
    clubApi.detail(route.params.clubId).then(
      (c) => { if (active) setName(c.name); },
      () => undefined,
    );
    return () => { active = false; };
  }, [route.params.clubId]);
  return <PlaceholderScreen title={name} body="Members, leaderboard and tournaments." />;
}

function PlatformTabIcon(name: 'lobby' | 'tournaments' | 'clubs' | 'shop' | 'profile') {
  return Platform.select({
    ios: { sfSymbol: name === 'lobby' ? 'house' : name === 'tournaments' ? 'trophy' : name === 'clubs' ? 'person.3' : name === 'shop' ? 'bag' : 'person' },
    android: undefined,
  });
}

export function App() {
  const token = useAuthStore((s) => s.token);
  void PlatformTabIcon;
  return (
    <NavigationContainer>
      {/* Auth flow (mirrors the PWA guard + post-login redirect):
          changing initialRouteName after mount does not navigate, so the
          signed-in stack is rendered only once a token exists. */}
      <RootStack.Navigator>
        {token ? (
          <>
        <RootStack.Screen name="Main" component={MainTabsNavigator} options={{ headerShown: false }} />
        <RootStack.Screen name="Table" component={TableScreen} options={{ title: 'Table' }} />
        <RootStack.Screen name="TournamentDetail" component={TournamentDetailScreen} options={{ title: 'Tournament' }} />
        <RootStack.Screen name="TournamentsHistory" component={() => <PlaceholderScreen title="Tournament history" body="Past results and payouts." />} options={{ title: 'History' }} />
        <RootStack.Screen name="ClubDetail" component={ClubDetailScreen} options={{ title: 'Club' }} />
        <RootStack.Screen name="ClubJoin" component={() => <PlaceholderScreen title="Join club" body="Enter an invite code." />} options={{ title: 'Join club' }} />
        <RootStack.Screen name="Leaderboard" component={() => <PlaceholderScreen title="Leaderboard" body="Weekly XP rankings." />} options={{ title: 'Leaderboard' }} />
        <RootStack.Screen name="Missions" component={MissionsScreen} options={{ title: 'Missions' }} />
        <RootStack.Screen name="Puzzle" component={() => <PlaceholderScreen title="Daily puzzle" body="Oracle training hand." />} options={{ title: 'Puzzle' }} />
        <RootStack.Screen name="Replays" component={() => <PlaceholderScreen title="Replays" body="Significant hands, replayed." />} options={{ title: 'Replays' }} />
        <RootStack.Screen name="History" component={() => <PlaceholderScreen title="Hand history" body="Every hand you played." />} options={{ title: 'History' }} />
        <RootStack.Screen name="HandDetail" component={() => <PlaceholderScreen title="Hand" body="Hand replay." />} options={{ title: 'Hand' }} />
        <RootStack.Screen name="PlayerDetail" component={() => <PlaceholderScreen title="Player" body="Stats and badges." />} options={{ title: 'Player' }} />
        <RootStack.Screen name="Guide" component={() => <PlaceholderScreen title="Guide" body="How to play StackBluff." />} options={{ title: 'Guide' }} />
        <RootStack.Screen name="Help" component={() => <PlaceholderScreen title="Help" body="FAQ and support." />} options={{ title: 'Help' }} />
        <RootStack.Screen name="Referrals" component={() => <PlaceholderScreen title="Referrals" body="Invite friends, earn chips." />} options={{ title: 'Referrals' }} />
        <RootStack.Screen name="ResponsibleGaming" component={() => <PlaceholderScreen title="Responsible gaming" body="Limits and self-exclusion." />} options={{ title: 'Responsible gaming' }} />
        <RootStack.Screen name="LegalPrivacy" component={() => <PlaceholderScreen title="Privacy policy" body="How we handle your data." />} options={{ title: 'Privacy' }} />
        <RootStack.Screen name="LegalTerms" component={() => <PlaceholderScreen title="Terms" body="Terms of service." />} options={{ title: 'Terms' }} />
        <RootStack.Screen name="Settings" component={SettingsNavigator} options={{ headerShown: false }} />
          </>
        ) : (
          <RootStack.Screen name="Auth" component={AuthNavigator} options={{ headerShown: false }} />
        )}
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
