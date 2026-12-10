import { WebSocketClient } from './WebSocketClient.nitro';

export { WebSocketClient };

export interface WebSocketMessageEvent {
  data: string;
}
export interface WebSocketErrorEvent {
  message: string;
}
export interface WebSocketCloseEvent {
  code: number;
  reason: string;
}

type Listener<T> = ((event: T) => void) | null;

/**
 * Minimal WebSocket-API class backed by the native WebSocketClient hybrid.
 * NitroUI's runtime ships fetch but no WebSocket global (observed on
 * Android: `Property 'WebSocket' doesn't exist`), so apps that speak the
 * standard API install this polyfill once at boot.
 */
export class NativeWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;

  readonly CONNECTING = 0;
  readonly OPEN = 1;
  readonly CLOSING = 2;
  readonly CLOSED = 3;

  readyState = NativeWebSocket.CONNECTING;
  onopen: Listener<Event> = null;
  onmessage: Listener<WebSocketMessageEvent> = null;
  onerror: Listener<WebSocketErrorEvent> = null;
  onclose: Listener<WebSocketCloseEvent> = null;

  private readonly client = new WebSocketClient();

  constructor(url: string) {
    this.client.connect(
      url,
      () => {
        this.readyState = NativeWebSocket.OPEN;
        // Hermes has no DOM Event constructor; pass a plain event-shaped
        // object (handlers in consumers ignore the argument).
        this.onopen?.({ type: 'open' } as unknown as Event);
      },
      (text) => {
        this.onmessage?.({ data: text });
      },
      (message) => {
        this.readyState = NativeWebSocket.CLOSED;
        this.onerror?.({ message });
      },
      (code, reason) => {
        this.readyState = NativeWebSocket.CLOSED;
        this.onclose?.({ code, reason });
      },
    );
  }

  send(data: string): void {
    if (this.readyState !== NativeWebSocket.OPEN) {
      throw new Error('WebSocket is not open');
    }
    this.client.send(data);
  }

  close(): void {
    if (this.readyState === NativeWebSocket.CLOSED) return;
    this.readyState = NativeWebSocket.CLOSING;
    this.client.close();
  }
}

/**
 * Install [NativeWebSocket] as the global `WebSocket` when the runtime
 * does not provide one. Returns true when the polyfill was installed.
 */
export function installWebSocketPolyfill(): boolean {
  const g = globalThis as { WebSocket?: unknown };
  if (typeof g.WebSocket === 'function') return false;
  g.WebSocket = NativeWebSocket;
  return true;
}
