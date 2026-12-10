import { beforeEach, describe, expect, it } from 'bun:test';
import {
  applyGameMessage,
  buildGameSocketUrl,
  mapOutboundAction,
  parseGameMessage,
  type RawWsMessage,
} from '../src/services/gameSocket';
import { useGameStore } from '../src/stores/gameStore';

function resetStore(): void {
  const state = useGameStore.getState();
  for (const id of Object.keys(state.rooms)) state.removeRoom(id);
  state.setActiveRoom(null);
}

const raw = (msg: Record<string, unknown>): RawWsMessage => msg as RawWsMessage;

describe('gameSocket protocol (PWA wire parity)', () => {
  beforeEach(resetStore);

  it('builds the handshake URL with and without a token', () => {
    expect(buildGameSocketUrl('ws://h', 't1', 'abc')).toBe('ws://h/ws/game?token=abc');
    expect(buildGameSocketUrl('ws://h', 't1', null)).toBe('ws://h/ws/game');
    expect(buildGameSocketUrl('ws://h', 't1', 'a b')).toContain('token=a%20b');
  });

  it('maps outbound actions exactly like the PWA', () => {
    expect(mapOutboundAction('fold')).toBe('fold');
    expect(mapOutboundAction('check')).toBe('check');
    expect(mapOutboundAction('call')).toBe('call');
    expect(mapOutboundAction('raise')).toBe('raise');
    expect(mapOutboundAction('all-in')).toBe('allin');
    expect(mapOutboundAction('bet')).toBe('bet');
    expect(mapOutboundAction('straddle')).toBe('straddle');
  });

  it('parses TableState with the stack fallback chain and sit-out flag', () => {
    const parsed = parseGameMessage(raw({
      type: 'TableState',
      room_id: 'r1',
      players: [
        { seat: 0, user_id: 'u1', display_name: 'A', chips: 500, current_bet: '25', sitting_out: true },
        { seat: 1, user_id: 'u2', stack: 700, last_action: { text: 'CHECK' } },
      ],
      community_cards: [{ rank: 'A', suit: 's' }],
      pot: 100,
      street: 'turn',
      current_hand_in_progress: true,
      current_turn_user_id: 'u2',
    }));
    expect(parsed?.type).toBe('TableState');
    if (parsed?.type !== 'TableState') throw new Error('unreachable');
    expect(parsed.state.seats[0]!.stack).toBe(500);
    expect(parsed.state.seats[0]!.current_bet).toBe(25);
    expect(parsed.state.seats[0]!.sitting_out).toBe(true);
    expect(parsed.state.seats[1]!.action).toEqual({ text: 'CHECK' });
    expect(parsed.state.community_cards).toEqual([{ rank: 'A', suit: 's' }]);
  });

  it('rejects TableState without players', () => {
    expect(parseGameMessage(raw({ type: 'TableState', room_id: 'r1' }))).toBeNull();
  });

  it('parses hole cards, analytics and showdown payloads', () => {
    expect(parseGameMessage(raw({
      type: 'PrivateMessage', room_id: 'r1',
      payload: { type: 'your_hole_cards', hole_cards: [{ rank: 'K', suit: 'h' }] },
    }))).toEqual({ type: 'YourHoleCards', room_id: 'r1', holeCards: [{ rank: 'K', suit: 'h' }] });

    const analytics = parseGameMessage(raw({
      type: 'PrivateMessage', room_id: 'r1',
      payload: { type: 'analytics', analytics: { win_prob: 0.7, pot_odds: 0.3, best_hand: 'Pair', strength: 0.5 } },
    }));
    expect(analytics).toEqual({
      type: 'Analytics', room_id: 'r1',
      analytics: { winProb: 0.7, potOdds: 0.3, bestHand: 'Pair', strength: 0.5 },
    });

    const showdown = parseGameMessage(raw({
      type: 'ShowdownReveal', room_id: 'r1',
      players: [{ user_id: 'u1', seat: 0, hole_cards: [], hand_description: 'Pair', is_winner: true, win_amount: 90, winning_cards: [] }],
      community_cards: [], pot: 90,
    }));
    expect(showdown?.type).toBe('ShowdownReveal');
  });

  it('applies a full hand flow to the store', () => {
    applyGameMessage({ type: 'RoomAssigned', table_id: 't1', room_id: 'r1' });
    expect(useGameStore.getState().activeRoomId).toBe('r1');

    applyGameMessage({
      type: 'TableState', room_id: 'r1',
      state: {
        room_id: 'r1',
        seats: [{ seat: 0, user_id: 'u1', display_name: 'A', stack: 900, current_bet: 100, is_all_in: false, is_folded: false, is_active: true }],
        community_cards: [], pot: 100, side_pots: [], street: 'flop',
        current_hand_in_progress: true, current_turn_user_id: 'u1',
        current_turn_expires_at: null, current_turn_timeout_ms: null,
      },
    });
    applyGameMessage({
      type: 'ActionRequired', room_id: 'r1', player_id: 'u1',
      expires_at: 9, timeout_ms: 9, to_call: 50, min_raise: 100, can_check: false, pot: 100,
    });
    expect(useGameStore.getState().rooms['r1']!.actionRequired?.to_call).toBe(50);

    applyGameMessage({
      type: 'ActionBroadcast', room_id: 'r1', player_id: 'u1',
      action: 'CALL', amount: 150, new_stack: 800, new_pot: 150,
    });
    expect(useGameStore.getState().rooms['r1']!.pot).toBe(150);

    applyGameMessage({
      type: 'HandResult', room_id: 'r1',
      winners: [{ user_id: 'u1', display_name: 'A', amount: 150, hand_rank: 'Pair' }], pot: 150,
    });
    const room = useGameStore.getState().rooms['r1']!;
    expect(room.winners?.[0]!.amount).toBe(150);
    expect(room.actionRequired).toBeNull();
  });

  it('ignores unknown messages and nulls', () => {
    applyGameMessage({ type: 'Unknown', raw: { type: 'Nope' } });
    applyGameMessage(null);
    expect(Object.keys(useGameStore.getState().rooms)).toHaveLength(0);
  });
});
