# StackBluff Mobile — NitroUI + Filament port

Faithful port of the canonical StackBluff PWA (`frontend/apps/pwa`) to
[NitroUI](https://github.com/margelo/nitro-ui) (Margelo, React on the native
UI thread) with a fully fledged Google Filament game scene.

## What is ported (PWA parity)

- **37 routes** — lobby, tournaments (+ detail/history), clubs (+ detail/join),
  table, shop, leaderboard, missions, puzzle, replays, history, hand/player
  detail, profile, 8 settings screens, auth (login/register/forgot/reset/
  verify), guide, help, referrals, responsible gaming, legal. Pinned by
  `tests/navigationMap.test.ts`.
- **Game store** — same room model and reducer semantics as
  `@stackbluff/shared` `gameStore` (hole-card clearing, NaN-stack rejection,
  fold/bet sync from broadcasts). Pinned by `tests/gameStore.test.ts`.
- **WebSocket protocol** — same `/ws/game` handshake, same
  `join_table`/`reconnect`/`player_action` mapping, same inbound parsing
  (TableState fallback chain, kick-vote events). Pinned by
  `tests/gameSocket.test.ts`.
- **REST + auth** — `/api` prefix, Bearer JWT, login/register/forgot/reset.
  Pinned by `tests/api.test.ts`.
- **Table screen** — NitroUI chrome + native Filament scene driven by the
  store through `src/lib/tableScene.ts` (scene input + reveal/bet/collect
  programs). Pinned by `tests/tableScene.test.ts`.

## Filament wiring (full performance)

- Scene: `PokerSceneAnimator` from `nitro-ui-filament` (sibling package in
  `document/repos/nitro-ui-filament`, linked via `file:` dependency and
  `tsconfig.json` paths).
- React pushes **scene JSON on state change only** plus **program JSON on
  events** (`FilamentView` `sceneJson`/`programJson` props). The native
  render loop owns the frame loop; React never renders per frame.
- Native: C++ `FilamentTableScene` (Metal iOS, Vulkan Android), ≤ 8
  instanced draw calls on a full 9-handed table, fixed 120 Hz sim, quality
  tiers with auto-degrade. Headless Metal smoke: 30 frames,
  `{"drawCalls":6,"instances":98,"triangles":1560}`.
- Fallback: deterministic TypeScript `FallbackRenderer` + `Canvas2DPainter`
  (used by the tests; native ships on device).

## Commands

```sh
# from this directory
node node_modules/typescript/bin/tsc --noEmit  # or: pnpm typecheck (once installed via registry)
bun test tests/                                # 30 tests
```

Dependencies are installed for real from the workspace root
(`pnpm install` in `frontend/`); `nitro-ui-filament` resolves via
`file:../../../../document/repos/nitro-ui-filament`.

## Native builds (needs Xcode 27 / Android SDK 36 + NDK)

```sh
bun run start    # NitroUI dev server (iOS: press i, Android: press a)
bun run ios --device <simulator-UDID>
bun run android --device <adb-serial>
```

Filament native libs: `scripts/fetch-filament.sh` in the
`nitro-ui-filament` package (pins 1.81.1). `ios/` and `android/` are the
scaffolded NitroUI native projects; `Modules/` holds future native modules.


## On-device verification (2026-12-10)

Android: **built, installed and driven end-to-end** on a clean API-36
arm64 AVD (SwiftShader Vulkan) against the local Rust backend
(`sb-server` on :3000 behind the same `/api`-stripping proxy the PWA dev
server uses): dev-server bundle load -> register/login (200) -> lobby
with real tables (`GET /api/lobby`, `LobbyTableInfo` shape) -> table
screen with the native Filament scene rendering (green felt, rail,
full-width portrait framing). Backend URL resolution mirrors the Expo
app (`src/lib/config.ts`: `STACKBLUFF_API_URL` override, default
`https://stackbluff.com`); Android manifest allows cleartext for local
dev backends.

Bugs found and fixed by this proof: native `baseUrl: ''` (now absolute),
invented lobby REST shape (now the real `/lobby` contract; join is a WS
`join_table`), and post-login navigation (`initialRouteName` changes do
not navigate — the signed-in stack now renders conditionally on token).

Known gap: iOS native
build is blocked on this machine — Xcode 26.4 refuses the scaffold's
`objectVersion = 110` project (needs Xcode 27). Swift sources are
codegen-conformant but uncompiled.

WebSocket transport (fixed after the first on-device pass): NitroUI's
runtime has no `WebSocket` global on Android, so the table could not
connect at all. The workspace package `nitro-ui-websocket`
(`frontend/packages/nitro-ui-websocket`) now provides a native client
(raw-socket RFC 6455 on Android, URLSessionWebSocketTask on iOS) and a
polyfill installed lazily by `gameSocket`. Verified on the clean AVD:
table reaches `connected`, `join_table` buy-in (default 100×BB clamped
to balance, mirroring the PWA BuyInDialog) is applied by the backend
(stack shows 100.0K), and live state messages update the UI.
