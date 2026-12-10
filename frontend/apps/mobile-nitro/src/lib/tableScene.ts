/**
 * Pure adapter: game store state -> nitro-ui-filament scene input + programs.
 *
 * Kept free of native imports so it runs in unit tests and mirrors the PWA
 * TablePage transition logic (reveal on new community cards, bet-to-pot on
 * large pot jumps, collect-to-winner on hand results).
 */
import { rgba, type TableSceneInput } from 'nitro-ui-filament';
import type { GameRoomState, Seat } from '../stores/gameStore';

export function seatToScene(
  seat: Seat,
  heroSeat: number | null,
  heroHoleCards: TableSceneInput['heroHoleCards'],
): TableSceneInput['seats'][number] {
  const cards = seat.seat === heroSeat && heroHoleCards ? heroHoleCards : seat.hole_cards?.slice(0, 2);
  return {
    seat: seat.seat,
    stack: seat.stack,
    currentBet: seat.current_bet,
    holeCards: (cards ?? []) as TableSceneInput['seats'][number]['holeCards'],
    folded: seat.is_folded,
    allIn: seat.is_all_in,
    sittingOut: seat.sitting_out,
    isWinner: seat.is_winner,
    isShowdownRevealed: seat.is_showdown_revealed,
    winningCards: (seat.winning_cards ?? seat.winningCards ?? []) as TableSceneInput['seats'][number]['winningCards'],
  };
}

export function toTableSceneInput(room: GameRoomState): TableSceneInput {
  const seats = Object.values(room.seats);
  return {
    seatCount: Math.max(2, Math.min(9, seats.length || 6)),
    heroSeat: room.heroSeat ?? 0,
    seats: seats.map((s) => seatToScene(s, room.heroSeat, room.heroHoleCards as TableSceneInput['heroHoleCards'])),
    communityCards: (room.communityCards ?? []) as TableSceneInput['communityCards'],
    heroHoleCards: (room.heroHoleCards ?? null) as TableSceneInput['heroHoleCards'],
    pot: room.pot,
    sidePots: room.sidePots.map((p) => p.amount),
    street: room.street,
    feltColor: rgba(14, 92, 58),
    currentTurnSeat: (() => {
      const entry = seats.find((s) => s.user_id === room.currentTurnUserId);
      return entry ? entry.seat : null;
    })(),
  };
}

export interface SceneSnapshot {
  community: number;
  pot: number;
  hasWinners: boolean;
}

export function snapshotOf(room: GameRoomState): SceneSnapshot {
  return {
    community: room.communityCards.length,
    pot: room.pot,
    hasWinners: !!room.winners && room.winners.length > 0,
  };
}

export type ProgramEvent =
  | { kind: 'reveal'; from: number; to: number }
  | { kind: 'bet' }
  | { kind: 'collect'; seat: number };

/** Detect the animation program for a store transition (prev -> room). Pure. */
export function detectProgram(prev: SceneSnapshot, room: GameRoomState): ProgramEvent | null {
  const len = room.communityCards.length;
  if (len > prev.community && len > 0) {
    return { kind: 'reveal', from: prev.community, to: len };
  }
  if (room.pot > prev.pot && prev.pot > 0 && room.pot > prev.pot * 1.5) {
    return { kind: 'bet' };
  }
  if (!prev.hasWinners && room.winners && room.winners.length > 0) {
    const winner = Object.values(room.seats).find((s) => s.user_id === room.winners![0]!.user_id);
    if (winner) return { kind: 'collect', seat: winner.seat };
  }
  return null;
}

export function programToJson(program: ProgramEvent): string {
  return JSON.stringify(program);
}
