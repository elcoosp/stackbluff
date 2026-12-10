import { describe, expect, it } from 'bun:test';
import { PokerSceneAnimator, QUALITY_PRESETS } from 'nitro-ui-filament';
import { detectProgram, programToJson, snapshotOf, toTableSceneInput } from '../src/lib/tableScene';
import { createInitialRoomState, type GameRoomState } from '../src/stores/gameStore';

function roomWithSeats(count: number): GameRoomState {
  const room = createInitialRoomState();
  room.seats = {};
  for (let i = 0; i < count; i++) {
    room.seats[i] = {
      seat: i, user_id: `u${i}`, display_name: `P${i}`, stack: 1000, current_bet: i === 1 ? 200 : 0,
      is_all_in: false, is_folded: false, is_active: true,
      hole_cards: [{ rank: 'A', suit: 's' }, { rank: 'K', suit: 's' }],
    };
  }
  room.heroSeat = 0;
  room.heroHoleCards = [{ rank: 'A', suit: 's' }, { rank: 'K', suit: 's' }];
  room.communityCards = [{ rank: 'Q', suit: 'h' }, { rank: '7', suit: 'd' }, { rank: '2', suit: 'c' }];
  room.pot = 450;
  room.currentTurnUserId = 'u1';
  return room;
}

describe('tableScene adapter', () => {
  it('maps seats, hero cards, pot and turn seat into scene input', () => {
    const input = toTableSceneInput(roomWithSeats(6));
    expect(input.seatCount).toBe(6);
    expect(input.heroSeat).toBe(0);
    expect(input.pot).toBe(450);
    expect(input.currentTurnSeat).toBe(1);
    expect(input.communityCards).toHaveLength(3);
    const hero = input.seats.find((s) => s.seat === 0)!;
    expect(hero.holeCards).toHaveLength(2);
    expect(input.seats.find((s) => s.seat === 1)!.currentBet).toBe(200);
  });

  it('clamps seatCount to the 2..9 engine range', () => {
    expect(toTableSceneInput(roomWithSeats(11)).seatCount).toBe(9);
    const solo = roomWithSeats(1);
    expect(toTableSceneInput(solo).seatCount).toBe(2);
    expect(toTableSceneInput({ ...solo, seats: {} }).seatCount).toBe(6);
  });

  it('detects flop reveal, bet-to-pot and collect programs', () => {
    const base = roomWithSeats(2);

    const preFlop = { ...base, communityCards: [] as GameRoomState['communityCards'] };
    expect(detectProgram(snapshotOf(preFlop), base)).toEqual({ kind: 'reveal', from: 0, to: 3 });

    const grown = { ...base, pot: 1000 };
    expect(detectProgram(snapshotOf(base), grown)).toEqual({ kind: 'bet' });
    expect(detectProgram(snapshotOf(base), { ...base, pot: 500 })).toBeNull();

    const finished: GameRoomState = {
      ...base,
      winners: [{ user_id: 'u1', display_name: 'P1', amount: 1000, hand_rank: 'Pair' }],
    };
    expect(detectProgram(snapshotOf(base), finished)).toEqual({ kind: 'collect', seat: 1 });
    expect(detectProgram(snapshotOf(finished), finished)).toBeNull();
  });

  it('program JSON round-trips through the native contract shape', () => {
    expect(JSON.parse(programToJson({ kind: 'reveal', from: 0, to: 3 })) ).toEqual({ kind: 'reveal', from: 0, to: 3 });
    expect(JSON.parse(programToJson({ kind: 'bet' }))).toEqual({ kind: 'bet' });
  });

  it('feeds the real animator: full scene document within instanced budgets', () => {
    const input = toTableSceneInput(roomWithSeats(6));
    const animator = new PokerSceneAnimator(input);
    animator.dealHand(0);
    animator.timeline.seek(animator.timeline.duration);
    const draws = animator.buildDraws(QUALITY_PRESETS.high);
    const groups = new Set(draws.map((d) => d.group));
    expect(groups.size).toBeLessThanOrEqual(5);
    expect(draws.filter((d) => d.kind === 'card' && d.faceUp).length).toBeGreaterThanOrEqual(2);
    const doc = JSON.parse(animator.toJSON(QUALITY_PRESETS.high));
    expect(doc.draws.length).toBe(draws.length);
  });
});
