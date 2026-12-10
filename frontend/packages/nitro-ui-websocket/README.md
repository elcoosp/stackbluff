# nitro-ui-websocket

Minimal WebSocket client for [NitroUI](https://nitro.margelo.com)
(Margelo): a Nitro hybrid object (`WebSocketClient`) backed by a
raw-socket RFC 6455 client on Android and `URLSessionWebSocketTask` on
iOS, plus a small polyfill that installs the standard `WebSocket` global
when the runtime does not provide one.

## Why

NitroUI's runtime ships `fetch` but **no `WebSocket` global** on Android
(observed: `Property 'WebSocket' doesn't exist`). Any app speaking a
Socket protocol (games, chat, live feeds) needs a client. This package
provides one with no third-party dependencies.

## Usage

```ts
import { installWebSocketPolyfill } from 'nitro-ui-websocket';

// Once, before opening sockets. No-op where a native WebSocket exists
// (browsers, Bun/Node tests).
installWebSocketPolyfill();

const ws = new WebSocket('wss://example.com/ws/game?token=…');
ws.onopen = () => ws.send(JSON.stringify({ type: 'join_table', table_id: '1', buy_in: 1000 }));
ws.onmessage = (event) => console.log(event.data);
ws.onerror = (event) => console.error(event.message);
ws.onclose = (event) => console.log(event.code, event.reason);
```

`gameSocket` in StackBluff's NitroUI app loads the polyfill lazily
(dynamic import) only when the global is missing, so unit tests under
Bun/Node never touch the native module (the generated JS stub requires
the Nitro runtime).

You can also use the native handle directly:

```ts
import { WebSocketClient } from 'nitro-ui-websocket';

const client = new WebSocketClient();
client.connect(
  'ws://localhost:3000/ws/game',
  () => console.log('open'),
  (text) => console.log('message', text),
  (message) => console.error('error', message),
  (code, reason) => console.log('close', code, reason),
);
client.send('hello');
client.close();
```

## Platform notes

- **Android** (`HybridWebSocketClient.kt`): `java.net.Socket` (+
  `SSLSocketFactory` with SNI for `wss://`), manual HTTP upgrade +
  frame codec (masking, fragmentation, ping→pong, close). All socket
  writes run on a dedicated writer thread because Nitro invokes hybrid
  methods on the main thread, where network I/O is forbidden
  (`NetworkOnMainThreadException`). Verified on-device against the
  StackBluff backend: login → lobby → table `connected`, `join_table`
  buy-in applied, live state updates received.
- **iOS** (`HybridWebSocketClient.swift`): `URLSessionWebSocketTask`
  with a ping-probe open signal and a recursive receive loop. Written
  codegen-conformant but **not yet compiled** (authoring machine has
  Xcode 26.4; the scaffold requires Xcode 27).

## API

`WebSocketClient` (hybrid object, one connection per instance):

| Method | Description |
| --- | --- |
| `connect(url, onOpen, onMessage, onError, onClose)` | Open `ws://`/`wss://` connection |
| `send(text)` | Send a text frame (async, ordered) |
| `close()` | Send close frame 1000 and tear down |

`NativeWebSocket` (JS polyfill class): standard subset —
`CONNECTING/OPEN/CLOSING/CLOSED`, `readyState`,
`onopen/onmessage/onerror/onclose`, `send(string)`, `close()`.
Message events are `{ data }`, error events `{ message }`, close events
`{ code, reason }`. Note: Hermes has no DOM `Event` constructor, so the
open event is a plain `{ type: 'open' }` object.
