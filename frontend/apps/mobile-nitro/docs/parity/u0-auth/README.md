# U0 Auth — design parity reference (web source of truth)

Row: **U0 Auth** · M1 · viewport 390×844 CSS px · dark theme (PWA is dark-only).

`computed-styles.reference.json` holds the web targets, transcribed from the
sources the parity test reads live:

- `frontend/packages/shared/src/theme.css` (@theme palette/radii/fonts)
- `frontend/packages/shared/src/ui/GlassPanel.tsx`
- `frontend/apps/pwa/src/components/ui/button.tsx` (`default` variant)
- `frontend/apps/pwa/src/components/ui/input.tsx`
- `frontend/apps/pwa/src/routes/login.tsx` / `register.tsx` /
  `forgot-password.tsx` / `reset-password.tsx` / `verify-email.tsx`

A live Playwright dump (`node scripts/parity-diff.mjs --pwa-only`) refreshes
the JSON in CI; the sandbox run was source-transcribed (Playwright browsers
unavailable locally — see `.github/pr-body.md` not-run list).

## Screenshots

`pwa-login-390x844.png` / `nitro-login-390x844.png` / `diff.png` /
`report.json` are produced by `scripts/parity-diff.mjs` on CI
(emulator + seeded backend required). Budget: ≤ 1.5 % mismatched pixels after
masking system bars (top 32 px, bottom 24 px) and the dynamic lockout/counter
text band (y 90–130).

## Known deltas (renderer limitations, not redesigns)

| Web effect | Nitro state |
| --- | --- |
| `backdrop-filter: blur(20px–40px)` glass | `LiquidGlassView` material on iOS 26+; Android renders the same translucent fill without background blur (no backdrop-filter equivalent) |
| `letter-spacing` (0.2em CTA, wider caps links) | Renderer `Label` has no letterSpacing; strings uppercased, tracking omitted |
| `radial-gradient(circle, #1a1b1e → #0a0a0a)` backdrop | Renderer supports linear gradients only; vertical linear approximation with identical endpoints |
| `input[type=password]` masking | `TextInput` has no secure-text mode — reported, not silently simplified |
| `focus-visible` ring (tertiary/60) | `TextInput` exposes no focus listeners — state not observable |
| per-side border (border-t-white/15) | drawn as a 1 pt catch-light strip; corner accents use uniform 1 pt borders |
