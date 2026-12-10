import { Android, iOS } from 'nitro-core'
import type { HybridObject } from 'nitro-core'

export * from '#nitro/WebSocketClient'

/**
 * One WebSocket connection.
 *
 * Android: raw-socket RFC 6455 client (java.net.Socket / SSLSocket for
 * wss) — no third-party dependency. iOS: URLSessionWebSocketTask.
 * All callbacks fire on the connection's reader loop; nitrogen Func
 * proxies marshal them onto the JS runtime.
 */
@iOS({
  language: 'swift',
  implementation: { className: 'HybridWebSocketClient' },
})
@Android({
  language: 'kotlin',
  implementation: { className: 'HybridWebSocketClient' },
})
export declare class WebSocketClient extends HybridObject {
  public constructor()

  /** Open a connection to `url` (ws:// or wss://). */
  connect(
    url: string,
    onOpen: () => void,
    onMessage: (text: string) => void,
    onError: (message: string) => void,
    onClose: (code: number, reason: string) => void,
  ): void
  /** Send a text frame. No-op when not open. */
  send(text: string): void
  /** Send a close frame (1000) and tear the connection down. */
  close(): void
}
