import { useEffect, useState } from 'react';
import { useNavigation, type StackNavigationProp } from 'nitro-ui-navigation';
import { ScrollView, ScrollViewContent } from 'nitro-ui-renderer';
import { Button, Card, COLORS, BodyText, MutedText, Row, Screen, Subtitle, Title, formatChips } from '../components/ui';
import { clubApi, lobbyApi, progressionApi, tournamentApi, type ClubSummary, type LobbyTable, type Mission, type TournamentSummary } from '../lib/api';
import type { RootRoutes } from '../lib/navigationMap';
import { useAuthStore } from '../stores/authStore';

type Nav = StackNavigationProp<RootRoutes>;

function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []): { data: T | null; error: string | null; loading: boolean } {
  const [state, setState] = useState<{ data: T | null; error: string | null; loading: boolean }>({ data: null, error: null, loading: true });
  useEffect(() => {
    let active = true;
    setState({ data: null, error: null, loading: true });
    fn().then(
      (data) => { if (active) setState({ data, error: null, loading: false }); },
      (err: unknown) => { if (active) setState({ data: null, error: err instanceof Error ? err.message : 'Request failed', loading: false }); },
    );
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}

// Big-blind values per stake level — identical to the PWA lobby
// STAKE_CONFIG and the backend `blinds_for_stake` table registry config.
// Buy-in limits are 20×BB (min) .. 200×BB (max), default 100×BB, exactly
// as the PWA BuyInDialog computes them.
const STAKE_BB: Record<string, number> = {
  Micro: 5,
  Low: 25,
  Medium: 100,
  High: 400,
  VeryHigh: 1000,
};

export function LobbyScreen() {
  const navigation = useNavigation<Nav>();
  const balance = useAuthStore((s) => s.user?.balance ?? 0);
  const { data, error, loading } = useAsync<LobbyTable[]>(() => lobbyApi.tables());
  return (
    <Screen>
      <Title>Lobby</Title>
      <Subtitle>{loading ? 'Loading tables…' : error ?? `${data?.length ?? 0} tables`}</Subtitle>
      <ScrollView layout={{ flex: 1 }}>
        <ScrollViewContent>
          {(data ?? []).map((t) => (
            <Card key={t.table_id}>
              <BodyText>{t.name}</BodyText>
              <Row label="Stake" value={t.stake_level} />
              <Row label="Seats" value={`${t.current_players}/${t.max_players}`} />
              <Row label="Status" value={t.status} />
              <Button
                label="Take seat"
                onTap={() => {
                  const bb = STAKE_BB[t.stake_level] ?? 100;
                  const buyIn = Math.min(bb * 100, balance);
                  navigation.push('Table', { tableId: t.table_id, buyIn });
                }}
              />
            </Card>
          ))}
        </ScrollViewContent>
      </ScrollView>
    </Screen>
  );
}

export function TournamentsScreen() {
  const navigation = useNavigation<Nav>();
  const { data, loading } = useAsync<TournamentSummary[]>(() => tournamentApi.list());
  return (
    <Screen>
      <Title>Tournaments</Title>
      <Subtitle>{loading ? 'Loading…' : 'Sit & Go and MTT schedule.'}</Subtitle>
      <ScrollView layout={{ flex: 1 }}>
        <ScrollViewContent>
          {(data ?? []).map((t) => (
            <Card key={t.id}>
              <BodyText>{t.name}</BodyText>
              <Row label="Buy-in" value={formatChips(t.buy_in)} />
              <Row label="Players" value={`${t.registered_count}/${t.max_players}`} />
              <Button label="Details" onTap={() => navigation.push('TournamentDetail', { tournamentId: t.id })} />
            </Card>
          ))}
        </ScrollViewContent>
      </ScrollView>
      <Button label="History" onTap={() => navigation.push('TournamentsHistory')} />
    </Screen>
  );
}

export function ClubsScreen() {
  const navigation = useNavigation<Nav>();
  const { data } = useAsync<ClubSummary[]>(() => clubApi.list());
  return (
    <Screen>
      <Title>Clubs</Title>
      <Subtitle>Your poker home base.</Subtitle>
      <ScrollView layout={{ flex: 1 }}>
        <ScrollViewContent>
          {(data ?? []).map((c) => (
            <Card key={c.id}>
              <BodyText>{c.name}</BodyText>
              <Row label="Members" value={String(c.member_count)} />
              <Button label="Open" onTap={() => navigation.push('ClubDetail', { clubId: c.id })} />
            </Card>
          ))}
        </ScrollViewContent>
      </ScrollView>
      <Button label="Join with code" onTap={() => navigation.push('ClubJoin')} />
    </Screen>
  );
}

export function ShopScreen() {
  return (
    <Screen>
      <Title>Shop</Title>
      <Subtitle>Chips, Season Pass and Club Pro.</Subtitle>
      <Card>
        <BodyText>Chip packs</BodyText>
        <MutedText>Starter, Grinder and High Roller stacks.</MutedText>
      </Card>
      <Card>
        <BodyText>Season Pass</BodyText>
        <MutedText>Exclusive rewards and missions.</MutedText>
      </Card>
    </Screen>
  );
}

export function ProfileScreen() {
  const navigation = useNavigation<Nav>();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  return (
    <Screen>
      <Title>{user?.username ?? 'Profile'}</Title>
      <Subtitle>{user?.email ?? ''}</Subtitle>
      <Card>
        <Row label="Balance" value={formatChips(user?.balance ?? 0)} />
      </Card>
      <Button label="Missions" onTap={() => navigation.push('Missions')} />
      <Button label="Settings" onTap={() => navigation.push('Settings')} />
      <Button label="Log out" onTap={logout} />
    </Screen>
  );
}

export function MissionsScreen() {
  const { data } = useAsync<Mission[]>(() => progressionApi.missions());
  return (
    <Screen>
      <Title>Missions</Title>
      <Subtitle>Daily missions and streaks.</Subtitle>
      <ScrollView layout={{ flex: 1 }}>
        <ScrollViewContent>
          {(data ?? []).map((m) => (
            <Card key={m.id}>
              <BodyText>{m.title}</BodyText>
              <Row label="Progress" value={`${m.progress}/${m.target}`} />
              <Row label="Reward" value={`${formatChips(m.reward_chips)} chips`} />
              <Button label={m.claimed ? 'Claimed' : 'Claim'} disabled={m.claimed || m.progress < m.target} onTap={() => undefined} />
            </Card>
          ))}
        </ScrollViewContent>
      </ScrollView>
    </Screen>
  );
}

export function PlaceholderScreen({ title, body }: { title: string; body: string }) {
  return (
    <Screen>
      <Title>{title}</Title>
      <Subtitle>{body}</Subtitle>
      <Card>
        <MutedText>Full content mirrors the PWA route.</MutedText>
      </Card>
    </Screen>
  );
}

export { COLORS };
