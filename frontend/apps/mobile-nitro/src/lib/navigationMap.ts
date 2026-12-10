/**
 * Navigation map — FROZEN contract: PWA TanStack routes → NitroUI stack/tab routes.
 *
 * Same shape as the Expo port's contract (37 expanded paths), adapted to the
 * nitro-ui-navigation API (stack + bottom tabs, no expo-router groups).
 */

export type RouteKind = 'redirect' | 'tabs' | 'stack' | 'settings' | 'auth' | 'legal';

export interface RouteMapping {
  /** PWA TanStack route. */
  pwa: string;
  /** NitroUI route name. */
  nitro: string;
  kind: RouteKind;
}

export const NAVIGATION_MAP: RouteMapping[] = [
  { pwa: '/', nitro: 'Main/Lobby', kind: 'redirect' },
  { pwa: '/lobby', nitro: 'Main/Lobby', kind: 'tabs' },
  { pwa: '/tournaments', nitro: 'Main/Tournaments', kind: 'tabs' },
  { pwa: '/tournaments/$tournamentId', nitro: 'TournamentDetail', kind: 'stack' },
  { pwa: '/tournaments-history', nitro: 'TournamentsHistory', kind: 'stack' },
  { pwa: '/clubs', nitro: 'Main/Clubs', kind: 'tabs' },
  { pwa: '/clubs/$clubId', nitro: 'ClubDetail', kind: 'stack' },
  { pwa: '/clubs/join', nitro: 'ClubJoin', kind: 'stack' },
  { pwa: '/table/$tableId', nitro: 'Table', kind: 'stack' },
  { pwa: '/shop', nitro: 'Main/Shop', kind: 'tabs' },
  { pwa: '/leaderboard', nitro: 'Leaderboard', kind: 'stack' },
  { pwa: '/missions', nitro: 'Missions', kind: 'stack' },
  { pwa: '/puzzle', nitro: 'Puzzle', kind: 'stack' },
  { pwa: '/replays', nitro: 'Replays', kind: 'stack' },
  { pwa: '/history', nitro: 'History', kind: 'stack' },
  { pwa: '/hands/$handId', nitro: 'HandDetail', kind: 'stack' },
  { pwa: '/players/$userId', nitro: 'PlayerDetail', kind: 'stack' },
  { pwa: '/profile', nitro: 'Main/Profile', kind: 'tabs' },
  { pwa: '/settings', nitro: 'SettingsIndex', kind: 'settings' },
  { pwa: '/settings/account', nitro: 'SettingsAccount', kind: 'settings' },
  { pwa: '/settings/appearance', nitro: 'SettingsAppearance', kind: 'settings' },
  { pwa: '/settings/audio', nitro: 'SettingsAudio', kind: 'settings' },
  { pwa: '/settings/notifications', nitro: 'SettingsNotifications', kind: 'settings' },
  { pwa: '/settings/payments', nitro: 'SettingsPayments', kind: 'settings' },
  { pwa: '/settings/privacy', nitro: 'SettingsPrivacy', kind: 'settings' },
  { pwa: '/settings/telegram', nitro: 'SettingsTelegram', kind: 'settings' },
  { pwa: '/login', nitro: 'Auth/Login', kind: 'auth' },
  { pwa: '/register', nitro: 'Auth/Register', kind: 'auth' },
  { pwa: '/forgot-password', nitro: 'Auth/ForgotPassword', kind: 'auth' },
  { pwa: '/reset-password', nitro: 'Auth/ResetPassword', kind: 'auth' },
  { pwa: '/verify-email', nitro: 'Auth/VerifyEmail', kind: 'auth' },
  { pwa: '/guide', nitro: 'Guide', kind: 'stack' },
  { pwa: '/help', nitro: 'Help', kind: 'stack' },
  { pwa: '/referrals', nitro: 'Referrals', kind: 'stack' },
  { pwa: '/responsible-gaming', nitro: 'ResponsibleGaming', kind: 'stack' },
  { pwa: '/legal/privacy', nitro: 'LegalPrivacy', kind: 'legal' },
  { pwa: '/legal/terms', nitro: 'LegalTerms', kind: 'legal' },
];

export const TAB_ROUTES = ['Lobby', 'Tournaments', 'Clubs', 'Shop', 'Profile'];

export const AUTH_ROUTES_CHECK = ['Login', 'Register', 'ForgotPassword', 'ResetPassword', 'VerifyEmail'];

export type RootRoutes = {
  Auth: undefined;
  Main: undefined;
  // `buyIn` mirrors the PWA `/table/$tableId?buyIn=` search param (set by
  // the lobby BuyInDialog; default 100×BB clamped to balance).
  Table: { tableId: string; buyIn?: number };
  TournamentDetail: { tournamentId: string };
  TournamentsHistory: undefined;
  ClubDetail: { clubId: string };
  ClubJoin: undefined;
  Leaderboard: undefined;
  Missions: undefined;
  Puzzle: undefined;
  Replays: undefined;
  History: undefined;
  HandDetail: { handId: string };
  PlayerDetail: { userId: string };
  Guide: undefined;
  Help: undefined;
  Referrals: undefined;
  ResponsibleGaming: undefined;
  LegalPrivacy: undefined;
  LegalTerms: undefined;
  Settings: undefined;
};

export type MainTabRoutes = {
  Lobby: undefined;
  Tournaments: undefined;
  Clubs: undefined;
  Shop: undefined;
  Profile: undefined;
};

export type AuthRoutes = {
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
  ResetPassword: { token?: string };
  VerifyEmail: { token?: string };
};

export type SettingsRoutes = {
  SettingsIndex: undefined;
  SettingsAccount: undefined;
  SettingsAppearance: undefined;
  SettingsAudio: undefined;
  SettingsNotifications: undefined;
  SettingsPayments: undefined;
  SettingsPrivacy: undefined;
  SettingsTelegram: undefined;
};
