import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigation, type StackNavigationProp } from 'nitro-ui-navigation';
import { Text, View } from 'nitro-ui-renderer';
import { FilamentView } from 'nitro-ui-filament/react';
import { PokerSceneAnimator, QUALITY_PRESETS } from 'nitro-ui-filament';
import { Button, COLORS, Card as UICard, BodyText, MutedText, Row, Screen, formatChips } from '../components/ui';
import type { RootRoutes } from '../lib/navigationMap';
import { getWsBaseUrl } from '../lib/config';
import { detectProgram, programToJson, snapshotOf, toTableSceneInput } from '../lib/tableScene';
import { GameSocket, type ConnectionStatus } from '../services/gameSocket';
import { useAuthStore } from '../stores/authStore';
import { useActiveRoom, useGameStore } from '../stores/gameStore';

const WS_BASE_URL = getWsBaseUrl();

/**
 * Canonical table screen: NitroUI chrome + native Filament scene.
 *
 * The game store (ported from the PWA) owns server truth; a memoized
 * PokerSceneAnimator consumes it. Scene JSON crosses to native only when
 * the table snapshot changes; animation programs (deal/bet/reveal/collect)
 * are detected from transitions and sent as programJson. React never
 * renders per frame — the native render loop owns the frame loop.
 */
export function TableScreen({ route }: { route: { params: RootRoutes['Table'] } }) {
  const navigation = useNavigation<StackNavigationProp<RootRoutes>>();
  const token = useAuthStore((s) => s.token);
  const room = useActiveRoom();
  const [status, setStatus] = useState<ConnectionStatus>('idle');
  const [wsError, setWsError] = useState<string | null>(null);
  const socketRef = useRef<GameSocket | null>(null);
  const { tableId, buyIn } = route.params;

  useEffect(() => {
    const socket = new GameSocket({
      wsBaseUrl: WS_BASE_URL,
      tableId,
      buyIn: buyIn ?? null,
      getToken: () => token,
      onStatus: setStatus,
      onError: (message) => setWsError(message),
    });
    socketRef.current = socket;
    void socket.connect();
    useGameStore.getState().setActiveRoom(tableId);
    return () => {
      socket.close();
      socketRef.current = null;
    };
  }, [tableId, token, buyIn]);

  const sceneInput = useMemo(() => toTableSceneInput(room), [room]);

  const animator = useMemo(() => new PokerSceneAnimator(sceneInput), [sceneInput]);
  const sceneJson = useMemo(() => animator.toJSON(QUALITY_PRESETS.high), [animator]);

  const prevSnapshot = useRef(snapshotOf(room));
  const [program, setProgram] = useState<string | undefined>(undefined);
  useEffect(() => {
    const event = detectProgram(prevSnapshot.current, room);
    if (event) {
      setProgram(programToJson(event));
      if (event.kind === 'reveal') animator.revealCommunity(event.from, event.to, animator.timeline.time);
      if (event.kind === 'collect') animator.collectPot(event.seat, animator.timeline.time);
    }
    prevSnapshot.current = snapshotOf(room);
  }, [room.communityCards, room.pot, room.winners, room.seats, animator]);

  const heroSeat = room.heroSeat != null ? room.seats[room.heroSeat] : undefined;
  const isMyTurn = room.actionRequired != null;
  const toCall = room.actionRequired?.to_call ?? 0;

  const sendAction = (action: string, amount?: number) => {
    if (room.tableId) socketRef.current?.sendAction(room.tableId, action, amount);
  };

  return (
    <Screen>
      <View layout={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: 16, marginTop: 10 }}>
        <Text fontSize={15} fontWeight="semibold" color={COLORS.text} numberOfLines={1} iosRenderer="core-text">
          {`Table ${tableId.slice(0, 8)} · ${status}`}
        </Text>
        <Text fontSize={15} fontWeight="bold" color={COLORS.accent} numberOfLines={1} iosRenderer="core-text">
          {`Pot ${formatChips(room.pot)}`}
        </Text>
      </View>

      <View layout={{ flex: 1, marginTop: 8, overflow: 'hidden' }} style={{ cornerRadius: 16 }}>
        <FilamentView sceneJson={sceneJson} programJson={program} quality="high" layout={{ flex: 1 }} />
      </View>

      <UICard>
        <BodyText>{room.street ? `Street: ${room.street}` : room.handInProgress ? 'Hand in progress' : 'Waiting for hand…'}</BodyText>
        {wsError ? <MutedText>{wsError}</MutedText> : null}
        <Row label="Your stack" value={formatChips(heroSeat?.stack ?? 0)} />
        {room.actionRequired ? (
          <Row label={toCall > 0 ? `To call ${formatChips(toCall)}` : 'Free to check'} value={room.actionRequired.can_check ? 'check OK' : 'no check'} />
        ) : (
          <MutedText>{room.currentTurnUserId ? 'Waiting for action…' : 'No active turn.'}</MutedText>
        )}
      </UICard>

      <View layout={{ flexDirection: 'row', marginHorizontal: 20, marginBottom: 18 }}>
        <View layout={{ flex: 1 }}>
          <Button label="Fold" disabled={!isMyTurn} onTap={() => sendAction('fold')} />
        </View>
        <View layout={{ flex: 1 }}>
          <Button label={toCall > 0 ? `Call ${formatChips(toCall)}` : 'Check'} disabled={!isMyTurn} onTap={() => sendAction(toCall > 0 ? 'call' : 'check')} />
        </View>
        <View layout={{ flex: 1 }}>
          <Button label="All-in" disabled={!isMyTurn} onTap={() => sendAction('all-in')} />
        </View>
      </View>
      <Button label="Leave table" onTap={() => { if (room.tableId) socketRef.current?.sendLeave(room.tableId); navigation.goBack(); }} />
    </Screen>
  );
}
