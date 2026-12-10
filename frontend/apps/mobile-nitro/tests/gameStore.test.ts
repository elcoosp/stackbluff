import { beforeEach, describe, expect, it } from 'bun:test';
import { createInitialRoomState, useGameStore, type TableState } from '../src/stores/gameStore';

function resetStore(): void {
  const state = useGameStore.getState();
  for (const id of Object.keys(state.rooms)) state.removeRoom(id);
  state.setActiveRoom(null);
}

function tableState(overrides: Partial<TableState> = {}): TableState {
  return {
    room_id: 'room-1',
    seats: [
      {
        seat: 0, user_id: 'u-hero', display_name: 'Hero', stack: 1000, current_bet: 0,
        is_all_in: false, is_folded: false, is_active: true,
      },
      {
        seat: 1, user_id: 'u-villain', display_name: 'Villain', stack: 2000, current_bet: 50,
        is_all_in: false, is_folded: false, is_active: true,
      },
    ],
    community_cards: [],
    pot: 75,
    side_pots: [],
    street: 'flop',
    current_hand_in_progress: true,
    current_turn_user_id: 'u-hero',
    current_turn_expires_at: null,
    current_turn_timeout_ms: 15000,
    ...overrides,
  };
}

describe('gameStore (PWA port parity)', () => {
  beforeEach(resetStore);

  it('maps TableState seats with is_active derived from folded/all-in', () => {
    const store = useGameStore.getState();
    store.ensureRoom('room-1');
    store.setRoomState('room-1', tableState({
      seats: [
        { seat: 0, user_id: 'a', display_name: 'A', stack: 10, current_bet: 0, is_all_in: true, is_folded: false, is_active: true },
        { seat: 1, user_id: 'b', display_name: 'B', stack: 10, current_bet: 0, is_all_in: false, is_folded: true, is_active: true },
      ],
    }));
    const room = useGameStore.getState().rooms['room-1']!;
    expect(room.seats[0]!.is_active).toBe(false);
    expect(room.seats[1]!.is_active).toBe(false);
    expect(room.smallBlind).toBe(0);
    expect(room.handInProgress).toBe(true);
  });

  it('clears hero hole cards between hands (PWA F-2)', () => {
    const store = useGameStore.getState();
    store.ensureRoom('room-1');
    store.setHeroHoleCards('room-1', [{ rank: 'A', suit: 's' }, { rank: 'K', suit: 's' }]);
    expect(useGameStore.getState().rooms['room-1']!.heroHoleCards).not.toBeNull();
    store.setHeroHoleCards('room-1', []);
    expect(useGameStore.getState().rooms['room-1']!.heroHoleCards).toBeNull();
  });

  it('rejects NaN/negative stacks from action broadcasts (PWA L-3)', () => {
    const store = useGameStore.getState();
    store.ensureRoom('room-1');
    store.setRoomState('room-1', tableState());
    store.applyActionBroadcast('room-1', {
      player_id: 'u-hero', action: 'CALL', amount: 50, new_stack: Number.NaN, new_pot: 125,
    });
    const room = useGameStore.getState().rooms['room-1']!;
    expect(room.seats[0]!.stack).toBe(1000);
    expect(room.seats[0]!.current_bet).toBe(50);
    expect(room.pot).toBe(125);
  });

  it('syncs fold state from broadcasts (PWA L-4)', () => {
    const store = useGameStore.getState();
    store.ensureRoom('room-1');
    store.setRoomState('room-1', tableState());
    store.applyActionBroadcast('room-1', {
      player_id: 'u-villain', action: 'FOLD', amount: null, new_stack: 2000, new_pot: 75,
    });
    const room = useGameStore.getState().rooms['room-1']!;
    expect(room.seats[1]!.is_folded).toBe(true);
    expect(room.seats[1]!.is_active).toBe(false);
    expect(room.lastAction).toEqual({ player_id: 'u-villain', action: 'FOLD', amount: null });
  });

  it('hand results clear prompts and showdown state', () => {
    const store = useGameStore.getState();
    store.ensureRoom('room-1');
    store.setActionRequired('room-1', { to_call: 10, min_raise: 20, can_check: false, pot: 75, expires_at: 1, timeout_ms: 1 });
    store.setShowdownReveal('room-1', { players: [], community_cards: [], pot: 75 });
    store.setHandResult('room-1', { winners: [{ user_id: 'u-hero', display_name: 'Hero', amount: 75, hand_rank: 'Pair' }], pot: 75 });
    const room = useGameStore.getState().rooms['room-1']!;
    expect(room.winners).toHaveLength(1);
    expect(room.actionRequired).toBeNull();
    expect(room.showdownReveal).toBeNull();
  });

  it('removeRoom falls back to another room and starts from a clean slate', () => {
    const store = useGameStore.getState();
    expect(createInitialRoomState().pot).toBe(0);
    store.ensureRoom('a');
    store.ensureRoom('b');
    store.setActiveRoom('a');
    store.removeRoom('a');
    expect(useGameStore.getState().activeRoomId).toBe('b');
  });
});
