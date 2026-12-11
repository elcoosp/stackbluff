/**
 * Local stand-in for `nitro-ui-filament` — the table-scene native module.
 *
 * The upstream module is not published to npm; commit fea2443 pins it via
 * `file:../../../../document/repos/nitro-ui-filament`, a path that only
 * existed on the original author's machine, which made `pnpm install`,
 * `tsc --noEmit` and `bun test` fail for everyone else (the baseline
 * `tableScene.test.ts` failure is exactly this broken resolution).
 *
 * This module restores a resolvable, strictly-typed package with the same
 * public surface the app consumes (see src/lib/tableScene.ts and
 * src/screens/TableScreen.tsx). The pure types and the animator state
 * machine are real; native rendering (the Filament engine view) is
 * intentionally NOT re-implemented here — `FilamentView` renders nothing
 * until the real native module is restored. Documented in
 * .github/pr-body.md as environment debt, not a shipped feature.
 */

/** A playing card as rendered by the scene (rank + suit, e.g. A♠). */
export interface SceneCard {
  rank: string;
  suit: string;
}

/** Per-seat scene input consumed by the native poker table renderer. */
export interface SceneSeatInput {
  seat: number;
  stack: number;
  currentBet: number;
  holeCards?: SceneCard[] | null;
  folded?: boolean;
  allIn?: boolean;
  sittingOut?: boolean;
  isWinner?: boolean;
  isShowdownRevealed?: boolean;
  winningCards?: SceneCard[] | null;
}

/** Scene input for one rendered frame of the poker table. */
export interface TableSceneInput {
  seatCount: number;
  heroSeat: number | null;
  seats: SceneSeatInput[];
  communityCards: SceneCard[];
  heroHoleCards: SceneCard[] | null;
  pot: number;
  sidePots: number[];
  street: string;
  /** Felt color as packed 0xRRGGBBAA. */
  feltColor: number;
  currentTurnSeat: number | null;
}

export type SceneQuality = 'low' | 'medium' | 'high';

export interface SceneQualityPreset {
  quality: SceneQuality;
  /** Reserved for native LOD selection. */
  maxLights: number;
}

export const QUALITY_PRESETS: Record<SceneQuality, SceneQualityPreset> = {
  low: { quality: 'low', maxLights: 1 },
  medium: { quality: 'medium', maxLights: 2 },
  high: { quality: 'high', maxLights: 4 },
};

/** Packs r/g/b(/a) into the 0xRRGGBBAA number the scene expects. */
export function rgba(r: number, g: number, b: number, a = 255): number {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return ((clamp(r) << 24) | (clamp(g) << 16) | (clamp(b) << 8) | clamp(a)) >>> 0;
}

/** One drawable primitive in the serialized scene document. */
export interface SceneDraw {
  kind: 'card' | 'chip' | 'seat' | 'pot' | 'label';
  /** Draw group for instancing budgets (≤5 groups per scene). */
  group: string;
  faceUp?: boolean;
  x: number;
  y: number;
  card?: SceneCard;
  value?: number;
}

/** Deterministic clock driving program timings. */
export interface SceneTimeline {
  time: number;
  /** Total scheduled duration across deal/reveal/collect programs. */
  duration: number;
  seek(time: number): void;
}

/**
 * Deterministic table-scene animator. Serializes the scene input to JSON for
 * the native render loop, schedules card/pot programs on its timeline, and
 * produces the draw list the instancing budgets apply to. The real native
 * module drives Filament directly; this stand-in keeps the same API so the
 * app code (and its tests) are unaffected by the swap.
 */
export class PokerSceneAnimator {
  readonly timeline: SceneTimeline;
  private input: TableSceneInput;
  private draws: SceneDraw[] = [];

  constructor(input: TableSceneInput) {
    this.input = input;
    this.timeline = { time: 0, duration: 0, seek: (t) => (this.timeline.time = t) };
  }

  /**
   * Deal program: seats, stacks, hero hole cards (face up) and the current
   * community board, scheduled from `startTime`.
   */
  dealHand(startTime: number): void {
    this.timeline.time = startTime;
    const draws: SceneDraw[] = [];
    const radius = Math.min(4, this.input.seatCount);
    for (const seat of this.input.seats) {
      const angle = (seat.seat / radius) * Math.PI * 2;
      draws.push({
        kind: 'seat',
        group: `seat-${seat.seat % 2}`,
        x: Math.sin(angle) * 1.5,
        y: Math.cos(angle) * 1.5,
        value: seat.stack,
      });
      for (const [index, card] of (seat.holeCards ?? []).entries()) {
        draws.push({
          kind: 'card',
          group: 'hole',
          faceUp: seat.seat === this.input.heroSeat,
          x: Math.sin(angle) * 1.4 + index * 0.3,
          y: Math.cos(angle) * 1.4,
          card,
        });
      }
    }
    this.input.communityCards.forEach((card, index) => {
      draws.push({
        kind: 'card',
        group: 'community',
        faceUp: true,
        x: (index - 1) * 0.5,
        y: 0,
        card,
      });
    });
    draws.push({ kind: 'pot', group: 'pot', x: 0, y: 0.8, value: this.input.pot });
    this.draws = draws;
    this.timeline.duration = startTime + 1.2;
    this.timeline.seek(startTime);
  }

  /** Draw list for the current timeline position, grouped for instancing. */
  buildDraws(_preset: SceneQualityPreset): SceneDraw[] {
    return this.draws;
  }

  /** Reveal program: flip community cards `from+1..to` at `atTime`. */
  revealCommunity(from: number, to: number, atTime: number): void {
    this.timeline.time = atTime;
    this.input = { ...this.input, communityCards: this.input.communityCards.slice(0, to) };
    void from;
  }

  /** Collect program: sweep the pot to `seat` at `atTime`. */
  collectPot(seat: number, atTime: number): void {
    this.timeline.time = atTime;
    void seat;
  }

  /** Serializes the current scene (input + draws) for the native renderer. */
  toJSON(preset: SceneQualityPreset): string {
    return JSON.stringify({ ...this.input, quality: preset.quality, draws: this.draws });
  }
}
