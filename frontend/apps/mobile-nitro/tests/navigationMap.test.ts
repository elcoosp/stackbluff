import { describe, expect, it } from 'bun:test';
import { AUTH_ROUTES_CHECK, NAVIGATION_MAP, TAB_ROUTES } from '../src/lib/navigationMap';

/** PWA routes every port must cover (frozen contract, mirrors the PWA route table). */
const EXPECTED_PWA_ROUTES = [
  '/',
  '/lobby',
  '/tournaments',
  '/tournaments/$tournamentId',
  '/tournaments-history',
  '/clubs',
  '/clubs/$clubId',
  '/clubs/join',
  '/table/$tableId',
  '/shop',
  '/leaderboard',
  '/missions',
  '/puzzle',
  '/replays',
  '/history',
  '/hands/$handId',
  '/players/$userId',
  '/profile',
  '/settings',
  '/settings/account',
  '/settings/appearance',
  '/settings/audio',
  '/settings/notifications',
  '/settings/payments',
  '/settings/privacy',
  '/settings/telegram',
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/guide',
  '/help',
  '/referrals',
  '/responsible-gaming',
  '/legal/privacy',
  '/legal/terms',
];

describe('navigation map (PWA parity)', () => {
  it('covers all 37 PWA routes, no more, no less', () => {
    expect(NAVIGATION_MAP).toHaveLength(37);
    expect(NAVIGATION_MAP.map((m) => m.pwa).sort()).toEqual([...EXPECTED_PWA_ROUTES].sort());
  });

  it('has no duplicate nitro route names except the / -> lobby redirect alias', () => {
    const names = NAVIGATION_MAP.map((m) => m.nitro);
    const counts = new Map<string, number>();
    for (const n of names) counts.set(n, (counts.get(n) ?? 0) + 1);
    const dupes = [...counts.entries()].filter(([, c]) => c > 1);
    expect(dupes).toEqual([['Main/Lobby', 2]]);
    const redirect = NAVIGATION_MAP.find((m) => m.pwa === '/');
    expect(redirect).toMatchObject({ nitro: 'Main/Lobby', kind: 'redirect' });
  });

  it('routes the five tabs through the Main navigator', () => {
    expect([...TAB_ROUTES].sort()).toEqual(['Clubs', 'Lobby', 'Profile', 'Shop', 'Tournaments']);
    const tabs = NAVIGATION_MAP.filter((m) => m.kind === 'tabs').map((m) => m.nitro).sort();
    expect(tabs).toEqual(['Main/Clubs', 'Main/Lobby', 'Main/Profile', 'Main/Shop', 'Main/Tournaments']);
  });

  it('keeps auth routes under Auth/ and settings under Settings*', () => {
    for (const name of AUTH_ROUTES_CHECK) {
      expect(NAVIGATION_MAP.find((m) => m.nitro === `Auth/${name}`)?.kind).toBe('auth');
    }
    const settings = NAVIGATION_MAP.filter((m) => m.kind === 'settings');
    expect(settings).toHaveLength(8);
    expect(settings.every((m) => m.nitro.startsWith('Settings'))).toBe(true);
  });

  it('table and detail routes carry their id params in the contract', () => {
    expect(NAVIGATION_MAP.find((m) => m.pwa === '/table/$tableId')?.nitro).toBe('Table');
    expect(NAVIGATION_MAP.find((m) => m.pwa === '/tournaments/$tournamentId')?.nitro).toBe('TournamentDetail');
    expect(NAVIGATION_MAP.find((m) => m.pwa === '/clubs/$clubId')?.nitro).toBe('ClubDetail');
  });
});
