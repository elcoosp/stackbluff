/**
 * Game WebSocket client — same wire protocol as the canonical PWA
 * (frontend/packages/shared/src/hooks/useGameWebSocket.ts):
 * `/ws/game?token=…`, `join_table`/`reconnect` handshake, `player_action`
 * with the same fold/check/call/raise→raise/all-in→allin/bet mapping, and
 * the same inbound message parsing incl. kick votes via an event emitter
 * (NitroUI has no `window.dispatchEvent`).
 */
import type { Card, TableState } from '../stores/gameStore';
import { useGameStore } from '../stores/gameStore';
// NitroUI's runtime ships fetch but no WebSocket global on Android
// (`Property 'WebSocket' doesn't exist`). The native-backed polyfill is
// loaded lazily (dynamic import) only when the global is missing, so
// unit tests under Bun/Node — which have a native WebSocket and no
// NitroModules proxy — never touch the native module.

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'error';

export interface RawWsMessage {
  type: string;
  room_id?: string;
  table_id?: string;
  user_id?: string;
  player_id?: string;
  seat_index?: number;
  players?: Record<string, unknown>[];
  winners?: unknown[];
  community_cards?: unknown[];
  hole_cards?: unknown[];
  payload?: Record<string, unknown>;
  message?: string;
  [key: string]: unknown;
}

function convertCard(raw: unknown): Card {
  const c = raw as { rank?: string; suit?: string } | string;
  if (typeof c === 'string') {
    return { rank: c.slice(0, -1), suit: c.slice(-1) };
  }
  return { rank: String(c.rank ?? '?'), suit: String(c.suit ?? '?') };
}

export type ParsedMessage =
  | { type: 'Connected'; room_id?: string; user_id?: string; seat_index?: number }
  | { type: 'RoomAssigned'; table_id?: string; room_id?: string }
  | { type: 'TableState'; room_id?: string; state: TableState }
  | {
      type: 'ActionRequired';
      room_id?: string;
      player_id?: string;
      expires_at: number;
      timeout_ms: number;
      to_call: number;
      min_raise: number;
      can_check: boolean;
      pot: number;
    }
  | {
      type: 'ActionBroadcast';
      room_id?: string;
      player_id: string;
      action: string;
      amount: number | null;
      new_stack: number | string;
      new_pot: number;
    }
  | { type: 'YourHoleCards'; room_id?: string; holeCards: Card[] }
  | { type: 'ShowdownReveal'; room_id?: string; data: Record<string, unknown> }
  | { type: 'HandResult'; room_id?: string; winners: { user_id: string; display_name: string; amount: number; hand_rank: string }[]; pot: number }
  | { type: 'Analytics'; room_id?: string; analytics: { winProb: number; potOdds: number; bestHand: string; strength: number } }
  | { type: 'Unknown'; raw: RawWsMessage };

export function parseGameMessage(data: RawWsMessage): ParsedMessage | null {
  switch (data.type) {
    case 'Connected':
      return { type: 'Connected', room_id: data.room_id, user_id: data.user_id, seat_index: data.seat_index };
    case 'RoomAssigned':
      return { type: 'RoomAssigned', table_id: data.table_id, room_id: data.room_id };
    case 'TableState': {
      if (!data.players) return null;
      const players = data.players as {
        seat: number;
        user_id: string;
        display_name?: string;
        stack?: number;
        chips?: number;
        bankroll?: number;
        current_bet?: number;
        is_all_in?: boolean;
        is_bot?: boolean;
        is_folded?: boolean;
        sitting_out?: boolean;
        is_active?: boolean;
        avatar_url?: string;
        position_badge?: string;
        last_action?: string | { text?: string };
        stats?: never;
      }[];
      const seats = players.map((p) => ({
        seat: p.seat,
        user_id: p.user_id,
        display_name: p.display_name || 'Player',
        stack: typeof p.stack === 'number' ? p.stack : Number((p as Record<string, unknown>).chips ?? (p.bankroll as number | undefined) ?? 0) || 0,
        current_bet: typeof p.current_bet === 'number' ? p.current_bet : Number(p.current_bet) || 0,
        is_all_in: p.is_all_in ?? false,
        is_bot: p.is_bot ?? false,
        is_folded: p.is_folded ?? false,
        sitting_out: p.sitting_out ?? false,
        is_active: p.is_active ?? (!p.is_folded && !p.is_all_in),
        avatar_url: p.avatar_url || undefined,
        position_badge: p.position_badge || undefined,
        action: typeof p.last_action === 'string' ? { text: p.last_action } : p.last_action?.text ? { text: p.last_action.text } : undefined,
        stats: undefined,
      }));
      return {
        type: 'TableState',
        room_id: data.room_id,
        state: {
          room_id: data.room_id ?? '',
          seats,
          community_cards: ((data.community_cards as unknown[]) || []).map(convertCard),
          pot: (data.pot as number) ?? 0,
          side_pots: (data.side_pots as TableState['side_pots']) || [],
          street: (data.street as string) ?? '',
          current_hand_in_progress: Boolean(data.current_hand_in_progress),
          current_turn_user_id: (data.current_turn_user_id as string) ?? null,
          current_turn_expires_at: (data.current_turn_expires_at as number) || null,
          current_turn_timeout_ms: (data.current_turn_timeout_ms as number) || null,
        },
      };
    }
    case 'ActionRequired':
      return {
        type: 'ActionRequired',
        room_id: data.room_id,
        player_id: data.player_id,
        expires_at: data.expires_at as number,
        timeout_ms: data.timeout_ms as number,
        to_call: data.to_call as number,
        min_raise: data.min_raise as number,
        can_check: Boolean(data.can_check),
        pot: data.pot as number,
      };
    case 'ActionBroadcast':
      return {
        type: 'ActionBroadcast',
        room_id: data.room_id,
        player_id: data.player_id ?? '',
        action: data.action ? String(data.action).toUpperCase() : '',
        amount: (data.amount as number | null) ?? null,
        new_stack: typeof data.new_stack === 'number' ? (data.new_stack as number) : String(data.new_stack ?? 0),
        new_pot: data.new_pot as number,
      };
    case 'ShowdownReveal': {
      const players = ((data.players as Record<string, unknown>[]) || []).map((p) => ({
        user_id: (p.user_id as string) ?? '',
        seat: (p.seat as number) ?? 0,
        display_name: (p.display_name as string) || 'Player',
        hole_cards: (((p.hole_cards as unknown[]) || []).map(convertCard)),
        hand_description: (p.hand_description as string) || '',
        is_winner: Boolean(p.is_winner),
        win_amount: (p.win_amount as number) || 0,
        winning_cards: (((p.winning_cards as unknown[]) || []).map(convertCard)),
      }));
      return {
        type: 'ShowdownReveal',
        room_id: data.room_id,
        data: {
          players,
          community_cards: ((data.community_cards as unknown[]) || []).map(convertCard),
          pot: (data.pot as number) || 0,
        },
      };
    }
    case 'HandResult': {
      const winners = ((data.winners as unknown[]) || []).map((w) => {
        if (typeof w === 'string') return { user_id: '', display_name: w, amount: 0, hand_rank: '' };
        const o = w as Record<string, unknown>;
        return {
          user_id: (o.user_id as string) || '',
          display_name: (o.display_name as string) || 'Player',
          amount: (o.amount as number) || 0,
          hand_rank: (o.hand_rank as string) || '',
        };
      });
      return { type: 'HandResult', room_id: data.room_id, winners, pot: (data.pot as number) || 0 };
    }
    case 'PrivateMessage': {
      const payload = data.payload as { type?: string; hole_cards?: unknown[]; analytics?: { win_prob?: number; pot_odds?: number; best_hand?: string; strength?: number } } | undefined;
      if (payload?.type === 'your_hole_cards') {
        return { type: 'YourHoleCards', room_id: data.room_id, holeCards: (payload.hole_cards || []).map(convertCard) };
      }
      if (payload?.type === 'analytics') {
        const a = payload.analytics ?? {};
        return {
          type: 'Analytics',
          room_id: data.room_id,
          analytics: { winProb: a.win_prob ?? 0, potOdds: a.pot_odds ?? 0, bestHand: a.best_hand ?? '', strength: a.strength ?? 0 },
        };
      }
      return null;
    }
    case 'Error':
      return null;
    default:
      return { type: 'Unknown', raw: data };
  }
}

/** Build the game WebSocket URL (token query mirrors the PWA handshake). Pure. */
export function buildGameSocketUrl(wsBaseUrl: string, tableId: string, token: string | null): string {
  void tableId;
  return token ? `${wsBaseUrl}/ws/game?token=${encodeURIComponent(token)}` : `${wsBaseUrl}/ws/game`;
}

/** Apply a parsed inbound message to the game store. Pure apart from the store. */
export function applyGameMessage(parsed: ParsedMessage | null): void {
  if (!parsed || parsed.type === 'Unknown') return;
  const store = useGameStore.getState();

  switch (parsed.type) {
    case 'Connected':
      if (typeof parsed.seat_index === 'number' && parsed.room_id) {
        store.ensureRoom(parsed.room_id);
        store.setHeroSeat(parsed.room_id, parsed.seat_index);
        store.setActiveRoom(parsed.room_id);
      }
      break;
    case 'RoomAssigned':
      if (parsed.room_id) {
        store.ensureRoom(parsed.room_id);
        store.setActiveRoom(parsed.room_id);
      }
      break;
    case 'TableState':
      if (parsed.room_id) {
        store.ensureRoom(parsed.room_id);
        store.setRoomState(parsed.room_id, parsed.state);
      }
      break;
    case 'ActionRequired':
      if (parsed.room_id) {
        store.ensureRoom(parsed.room_id);
        store.setActionRequired(parsed.room_id, {
          to_call: parsed.to_call,
          min_raise: parsed.min_raise,
          can_check: parsed.can_check,
          pot: parsed.pot,
          expires_at: parsed.expires_at,
          timeout_ms: parsed.timeout_ms,
        });
      }
      break;
    case 'ActionBroadcast':
      if (parsed.room_id) {
        store.applyActionBroadcast(parsed.room_id, {
          player_id: parsed.player_id,
          action: parsed.action,
          amount: parsed.amount,
          new_stack: parsed.new_stack,
          new_pot: parsed.new_pot,
        });
      }
      break;
    case 'YourHoleCards':
      if (parsed.room_id) {
        store.ensureRoom(parsed.room_id);
        store.setHeroHoleCards(parsed.room_id, parsed.holeCards);
      }
      break;
    case 'ShowdownReveal':
      if (parsed.room_id) {
        store.ensureRoom(parsed.room_id);
        store.setShowdownReveal(parsed.room_id, parsed.data as never);
      }
      break;
    case 'HandResult':
      if (parsed.room_id) store.setHandResult(parsed.room_id, { winners: parsed.winners, pot: parsed.pot });
      break;
    case 'Analytics':
      if (parsed.room_id) {
        store.ensureRoom(parsed.room_id);
        store.setAnalytics(parsed.room_id, parsed.analytics);
      }
      break;
  }
}

/** Outbound action mapping — identical to the PWA. */
export function mapOutboundAction(action: string): string {
  const actionMap: Record<string, string> = {
    fold: 'fold',
    check: 'check',
    call: 'call',
    raise: 'raise',
    'all-in': 'allin',
    bet: 'bet',
  };
  return actionMap[action] || action;
}

export interface GameSocketOptions {
  wsBaseUrl: string;
  tableId: string;
  getToken: () => string | null | Promise<string | null>;
  buyIn?: number | null;
  onStatus?: (status: ConnectionStatus) => void;
  onKickVote?: (kind: 'started' | 'update' | 'playerRemoved', detail: unknown) => void;
  onError?: (message: string) => void;
}

export class GameSocket {
  private ws: WebSocket | null = null;
  private opts: GameSocketOptions;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  private closed = false;
  private pendingBuyIn: number | null;

  constructor(opts: GameSocketOptions) {
    this.opts = opts;
    this.pendingBuyIn = opts.buyIn ?? null;
  }

  async connect(): Promise<void> {
    this.closed = false;
    this.opts.onStatus?.('connecting');
    const token = await this.opts.getToken();
    if (typeof globalThis.WebSocket !== 'function') {
      const { installWebSocketPolyfill } = await import('nitro-ui-websocket');
      installWebSocketPolyfill();
    }
    const url = buildGameSocketUrl(this.opts.wsBaseUrl, this.opts.tableId, token);
    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch (err) {
      this.opts.onStatus?.('error');
      this.opts.onError?.(
        `WebSocket construct failed for ${url}: ${err instanceof Error ? err.message : String(err)}`,
      );
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      this.reconnectAttempts = 0;
      this.opts.onStatus?.('connected');
      if (this.pendingBuyIn !== null) {
        this.send({ type: 'join_table', table_id: this.opts.tableId, buy_in: this.pendingBuyIn });
        this.pendingBuyIn = null;
      } else {
        this.send({ type: 'reconnect', table_id: this.opts.tableId });
      }
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(typeof event.data === 'string' ? event.data : '{}') as RawWsMessage;
        this.handleMessage(data);
      } catch (err) {
        this.opts.onError?.(err instanceof Error ? err.message : 'Malformed message');
      }
    };

    ws.onerror = (event: unknown) => {
      this.opts.onStatus?.('error');
      const detail =
        event != null && typeof event === 'object' && 'message' in event
          ? String((event as { message: unknown }).message)
          : 'WebSocket error event';
      this.opts.onError?.(`WebSocket error for ${url}: ${detail}`);
    };

    ws.onclose = () => {
      this.ws = null;
      if (this.closed) return;
      this.scheduleReconnect();
    };
  }

  close(): void {
    this.closed = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
  }

  private scheduleReconnect(): void {
    this.opts.onStatus?.('reconnecting');
    const delay = Math.min(1000 * 2 ** this.reconnectAttempts, 15000);
    this.reconnectAttempts++;
    this.reconnectTimer = setTimeout(() => {
      if (!this.closed) void this.connect();
    }, delay);
  }

  send(payload: Record<string, unknown>): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  sendJoin(amount: number): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.send({ type: 'join_table', table_id: this.opts.tableId, buy_in: amount });
    } else {
      this.pendingBuyIn = amount;
      if (!this.ws) void this.connect();
    }
  }

  sendAction(roomId: string, action: string, amount?: number): void {
    this.send({ type: 'player_action', room_id: roomId, action: mapOutboundAction(action), amount });
  }

  sendRebuy(roomId: string, amount: number): void {
    this.send({ type: 'rebuy', room_id: roomId, amount });
  }

  sendLeave(roomId: string): void {
    this.send({ type: 'leave_table', room_id: roomId });
    const store = useGameStore.getState();
    const nextRoom = Object.keys(store.rooms).find((id) => id !== roomId);
    store.setActiveRoom(nextRoom || null);
    store.removeRoom(roomId);
  }

  private handleMessage(data: RawWsMessage): void {
    if (data.type === 'KickVoteStarted') return this.opts.onKickVote?.('started', data);
    if (data.type === 'KickVoteUpdate') return this.opts.onKickVote?.('update', data);
    if (data.type === 'PlayerRemoved') return this.opts.onKickVote?.('playerRemoved', data);
    if (data.type === 'Error') {
      this.opts.onError?.(String(data.message ?? 'Server error'));
      return;
    }

    const parsed = parseGameMessage(data);
    applyGameMessage(parsed);
  }
}
