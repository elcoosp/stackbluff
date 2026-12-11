/**
 * PWA design-token parity layer — U0 Auth row (M1).
 *
 * Transcribed 1:1 from the web sources of truth:
 *   - `frontend/packages/shared/src/theme.css` (@theme, Tailwind v4)
 *   - `frontend/packages/shared/src/ui/GlassPanel.tsx`
 *   - `frontend/apps/pwa/src/components/ui/button.tsx` (`default` variant)
 *   - `frontend/apps/pwa/src/components/ui/input.tsx`
 *   - `frontend/apps/pwa/src/routes/login.tsx`
 *
 * `tests/tokens.parity.test.ts` re-reads those sources at test time and
 * asserts every value below matches, so the two layers cannot drift.
 *
 * Colors are CSS strings (`#rrggbb` / `rgba(r,g,b,a)`) because the renderer
 * `processColor` accepts them; shadow colors are packed 0xRRGGBBAA numbers
 * as required by `BoxShadowOptions`.
 *
 * Typography fidelity note: the PWA loads no font files (system serif /
 * sans-serif / monospace fallbacks), so Nitro uses the same metric-compatible
 * system families via `fontFamily`. The renderer `Label` has no
 * `letterSpacing` property — tracked-caps text is uppercased in JS and the
 * letter-spacing delta is documented in `.github/pr-body.md`.
 */

export const COLORS = {
  /** --color-background: #131313 */
  background: '#131313',
  /** --color-surface-container-high: #2a2a2a (active tab pill) */
  surfaceContainerHigh: '#2a2a2a',
  /** --color-card: #1f1f1f */
  card: '#1f1f1f',
  /** --color-on-surface: #e2e2e2 */
  onSurface: '#e2e2e2',
  /** --color-on-surface-variant: #c7c6cb */
  onSurfaceVariant: '#c7c6cb',
  /** --color-outline: #919095 */
  outline: '#919095',
  /** --color-outline-variant: #46464b */
  outlineVariant: '#46464b',
  /** --color-tertiary: #4edea3 (emerald accent) */
  tertiary: '#4edea3',
  /** --color-on-tertiary: #003824 */
  onTertiary: '#003824',
  /** --color-tertiary-container: #0cb880 */
  tertiaryContainer: '#0cb880',
  /** --color-tertiary-fixed: #6ffbbe */
  tertiaryFixed: '#6ffbbe',
  /** --color-error: #ffb4ab */
  error: '#ffb4ab',
  /** --color-border: #353535 */
  border: '#353535',
} as const;

/** Tailwind v4 radius scale from theme.css, in logical points. */
export const RADII = {
  sm: 4,
  md: 12,
  lg: 16,
  xl: 24,
} as const;

/** GlassPanel material — `shared/src/ui/GlassPanel.tsx` (`bg-black/60 …`). */
export const SURFACE = {
  panelBackground: 'rgba(0,0,0,0.60)',
  panelBorder: 'rgba(255,255,255,0.10)',
  panelBorderTop: 'rgba(255,255,255,0.15)',
  /** backdrop-blur-2xl = 40px blur. */
  panelBlur: 40,
  panelRadius: RADII.lg,
  /** p-6 = 24pt panel padding (PWA md:p-8 only widens ≥768px). */
  panelPadding: 24,
  /** shadow-[0_8px_32px_rgba(0,0,0,0.4)] as a renderer BoxShadow. */
  panelShadow: {
    offsetX: 0,
    offsetY: 8,
    blurRadius: 32,
    spreadDistance: 0,
    color: 0x00000066,
    inset: false,
  },
} as const;

/** Primary CTA — `apps/pwa/src/components/ui/button.tsx` default variant. */
export const BUTTON = {
  /** Source file pinned by the parity test (drift alarm on move/rename). */
  tsx: 'apps/pwa/src/components/ui/button.tsx',
  /** bg-gradient-to-b from-tertiary to-tertiary-container. */
  background: {
    type: 'linear-gradient',
    colors: [COLORS.tertiary, COLORS.tertiaryContainer],
    start: { x: 0.5, y: 0 },
    end: { x: 0.5, y: 1 },
  },
  textColor: COLORS.onTertiary,
  /** h-11 = 44pt. */
  height: 44,
  /** rounded-xl → --radius-xl = 24pt (login.tsx `rounded-xl` override). */
  radius: RADII.xl,
  /** active:scale-[0.97] over duration-200. */
  pressScale: 0.97,
  pressDurationMs: 200,
  /** disabled:opacity-50. */
  disabledOpacity: 0.5,
  /** shadow-[0_8px_24px_rgba(16,185,129,0.25)] (inset top highlight omitted — no inset+outline combo, see pr-body). */
  shadow: {
    offsetX: 0,
    offsetY: 8,
    blurRadius: 24,
    spreadDistance: 0,
    color: 0x10b98140,
    inset: false,
  },
} as const;

/** Text input — `apps/pwa/src/components/ui/input.tsx`. */
export const INPUT = {
  /** h-10 = 40pt. */
  height: 40,
  radius: RADII.lg,
  /** bg-black/30. */
  background: 'rgba(0,0,0,0.30)',
  /** border-white/10. */
  borderColor: 'rgba(255,255,255,0.10)',
  /** text-sm = 14px. */
  fontSize: 14,
  textColor: COLORS.onSurface,
  /** placeholder:text-on-surface-variant/60 → #c7c6cb at 60%. */
  placeholderColor: 'rgba(199,198,203,0.60)',
  paddingHorizontal: 12,
  paddingVertical: 8,
} as const;

/** Auth screen chrome — `apps/pwa/src/routes/login.tsx` (and siblings). */
export const SCREEN = {
  /** font-display-lg → 'Playfair Display', serif; no bundled file on the web. */
  titleFontFamily: 'Playfair Display',
  titleFontFallback: 'serif',
  /** text-4xl = 36px. */
  titleFontSize: 36,
  titleColor: COLORS.onSurface,
  titleUppercase: true,
  /** font-label-caps → 'JetBrains Mono', monospace. */
  labelFontFamily: 'JetBrains Mono',
  labelFontFallback: 'monospace',
  /** text-[10px]. */
  labelFontSize: 10,
  labelColor: COLORS.onSurfaceVariant,
  labelUppercase: true,
  /** text-red-400 (form errors). */
  errorColor: '#f87171',
  /** text-xs = 12px. */
  errorFontSize: 12,
  linkColor: COLORS.onSurfaceVariant,
  /** Radial login backdrop: radial-gradient(circle, #1a1b1e → #0a0a0a). */
  radialBackground: { center: '#1a1b1e', edge: '#0a0a0a' },
} as const;

/** Typography parity notes (asserted so the deltas stay documented). */
export const TYPE = {
  /**
   * The PWA ships zero font files (no @font-face, no Google Fonts link), so
   * 'Playfair Display' / 'JetBrains Mono' resolve to system serif/mono there
   * too — Nitro uses the same fallback families.
   */
  fontFallbacks: { documented: true },
  /** Renderer Label has no letterSpacing; caps strings are uppercased in JS. */
  letterSpacingSupported: false,
} as const;
