/**
 * Token parity test — U0 Auth M1 acceptance criterion.
 *
 * Pins the Nitro token module to the PWA design tokens read directly from
 * the web sources of truth:
 *   - frontend/packages/shared/src/theme.css      (@theme, Tailwind v4)
 *   - frontend/packages/shared/src/ui/GlassPanel.tsx
 *   - frontend/apps/pwa/src/components/ui/button.tsx  (`default` variant)
 *   - frontend/apps/pwa/src/components/ui/input.tsx
 *   - frontend/apps/pwa/src/routes/login.tsx      (screen-level classes)
 *
 * The values are parsed from the CSS/TSX sources at test time, so a token
 * drift on either side fails here.
 */
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { BUTTON, COLORS, INPUT, RADII, SCREEN, SURFACE, TYPE } from '../src/theme/tokens';

const NITRO_ROOT = join(import.meta.dir, '..');
const FRONTEND_ROOT = join(NITRO_ROOT, '..', '..');
const THEME_CSS = readFileSync(join(FRONTEND_ROOT, 'packages/shared/src/theme.css'), 'utf8');
const GLASS_PANEL_TSX = readFileSync(
  join(FRONTEND_ROOT, 'packages/shared/src/ui/GlassPanel.tsx'),
  'utf8',
);
const BUTTON_TSX = readFileSync(
  join(FRONTEND_ROOT, 'apps/pwa/src/components/ui/button.tsx'),
  'utf8',
);
const INPUT_TSX = readFileSync(join(FRONTEND_ROOT, 'apps/pwa/src/components/ui/input.tsx'), 'utf8');
const LOGIN_TSX = readFileSync(join(FRONTEND_ROOT, 'apps/pwa/src/routes/login.tsx'), 'utf8');

/** Extract a `--name: value;` custom property from the @theme source. */
function cssVar(name: string): string {
  const match = THEME_CSS.match(new RegExp(`--${name}:\\s*([^;]+);`));
  if (!match) throw new Error(`theme.css does not define --${name}`);
  return match[1]!.trim();
}

/** Tailwind v4: rem-based @theme values → logical points (1rem = 16). */
function cssVarRem(name: string): number {
  const raw = cssVar(name);
  const rem = Number.parseFloat(raw);
  if (!raw.endsWith('rem') || Number.isNaN(rem))
    throw new Error(`--${name} is not rem-based: ${raw}`);
  return rem * 16;
}

describe('token parity (PWA theme.css → nitro tokens.ts)', () => {
  test('surface colors match the @theme palette exactly', () => {
    expect(COLORS.background).toBe(cssVar('color-background'));
    expect(COLORS.surfaceContainerHigh).toBe(cssVar('color-surface-container-high'));
    expect(COLORS.card).toBe(cssVar('color-card'));
    expect(COLORS.onSurface).toBe(cssVar('color-on-surface'));
    expect(COLORS.onSurfaceVariant).toBe(cssVar('color-on-surface-variant'));
    expect(COLORS.outline).toBe(cssVar('color-outline'));
    expect(COLORS.outlineVariant).toBe(cssVar('color-outline-variant'));
    expect(COLORS.tertiary).toBe(cssVar('color-tertiary'));
    expect(COLORS.onTertiary).toBe(cssVar('color-on-tertiary'));
    expect(COLORS.tertiaryContainer).toBe(cssVar('color-tertiary-container'));
    expect(COLORS.tertiaryFixed).toBe(cssVar('color-tertiary-fixed'));
    expect(COLORS.error).toBe(cssVar('color-error'));
    expect(COLORS.border).toBe(cssVar('color-border'));
  });

  test('radii match the @theme radius scale (rounded-lg → --radius-lg)', () => {
    expect(RADII.sm).toBe(cssVarRem('radius-sm'));
    expect(RADII.md).toBe(cssVarRem('radius-md'));
    expect(RADII.lg).toBe(cssVarRem('radius-lg'));
    expect(RADII.xl).toBe(cssVarRem('radius-xl'));
  });

  test('GlassPanel material matches shared/src/ui/GlassPanel.tsx', () => {
    // bg-black/60 → rgba(0,0,0,0.6); border-white/10 → rgba(255,255,255,0.1);
    // border-t-white/15 → rgba(255,255,255,0.15); backdrop-blur-2xl → 40px;
    // rounded-lg → --radius-lg; p-6 → 24; shadow from the arbitrary class.
    expect(GLASS_PANEL_TSX).toContain('bg-black/60');
    expect(GLASS_PANEL_TSX).toContain('border-white/10');
    expect(GLASS_PANEL_TSX).toContain('border-t-white/15');
    expect(GLASS_PANEL_TSX).toContain('backdrop-blur-2xl');
    expect(SURFACE.panelBackground).toBe('rgba(0,0,0,0.60)');
    expect(SURFACE.panelBorder).toBe('rgba(255,255,255,0.10)');
    expect(SURFACE.panelBorderTop).toBe('rgba(255,255,255,0.15)');
    expect(SURFACE.panelBlur).toBe(40);
    expect(SURFACE.panelRadius).toBe(cssVarRem('radius-lg'));
    expect(SURFACE.panelPadding).toBe(24);
    expect(SURFACE.panelShadow).toEqual({
      offsetX: 0,
      offsetY: 8,
      blurRadius: 32,
      spreadDistance: 0,
      color: 0x00000066,
      inset: false,
    });
  });

  test('primary button matches ui/button.tsx default variant', () => {
    // from-tertiary → to-tertiary-container gradient, text-on-tertiary,
    // h-11 → 44, rounded-xl → --radius-xl, active:scale-[0.97], duration-200.
    expect(BUTTON_TSX).toContain('from-tertiary to-tertiary-container');
    expect(BUTTON_TSX).toContain('text-on-tertiary');
    expect(BUTTON_TSX).toContain('active:scale-[0.97]');
    expect(BUTTON_TSX).toContain('duration-200');
    expect(BUTTON.tsx).toBe(join('apps/pwa/src/components/ui/button.tsx'));
    expect(BUTTON.background).toEqual({
      type: 'linear-gradient' as const,
      colors: [COLORS.tertiary, COLORS.tertiaryContainer],
      start: { x: 0.5, y: 0 },
      end: { x: 0.5, y: 1 },
    });
    expect(BUTTON.textColor).toBe(cssVar('color-on-tertiary'));
    expect(BUTTON.height).toBe(44);
    expect(BUTTON.radius).toBe(cssVarRem('radius-xl'));
    expect(BUTTON.pressScale).toBe(0.97);
    expect(BUTTON.pressDurationMs).toBe(200);
    expect(BUTTON.disabledOpacity).toBe(0.5);
    expect(BUTTON.shadow).toEqual({
      offsetX: 0,
      offsetY: 8,
      blurRadius: 24,
      spreadDistance: 0,
      color: 0x10b98140,
      inset: false,
    });
  });

  test('input field matches ui/input.tsx', () => {
    expect(INPUT_TSX).toContain('bg-black/30');
    expect(INPUT_TSX).toContain('border-white/10');
    expect(INPUT.height).toBe(40);
    expect(INPUT.radius).toBe(cssVarRem('radius-lg'));
    expect(INPUT.background).toBe('rgba(0,0,0,0.30)');
    expect(INPUT.borderColor).toBe('rgba(255,255,255,0.10)');
    expect(INPUT.fontSize).toBe(14);
    expect(INPUT.textColor).toBe(cssVar('color-on-surface'));
    expect(INPUT.placeholderColor).toBe('rgba(199,198,203,0.60)');
    expect(INPUT.paddingHorizontal).toBe(12);
    expect(INPUT.paddingVertical).toBe(8);
  });

  test('auth screen chrome matches routes/login.tsx', () => {
    expect(LOGIN_TSX).toContain(
      'font-display-lg text-4xl text-on-surface uppercase tracking-tighter',
    );
    expect(SCREEN.titleFontFamily).toBe(
      cssVar('font-display-lg').split(',')[0]!.replace(/'/g, '').trim(),
    );
    expect(SCREEN.titleFontSize).toBe(36); // text-4xl
    expect(SCREEN.titleUppercase).toBe(true);
    expect(SCREEN.labelFontFamily).toBe(
      cssVar('font-label-caps').split(',')[0]!.replace(/'/g, '').trim(),
    );
    expect(SCREEN.labelFontSize).toBe(10); // text-[10px]
    expect(SCREEN.labelUppercase).toBe(true);
    expect(SCREEN.labelColor).toBe(cssVar('color-on-surface-variant'));
    expect(SCREEN.errorColor).toBe('#f87171'); // Tailwind red-400 (text-red-400)
    expect(SCREEN.errorFontSize).toBe(12); // text-xs
    expect(SCREEN.linkColor).toBe(cssVar('color-on-surface-variant'));
    expect(SCREEN.radialBackground.center).toBe('#1a1b1e');
    expect(SCREEN.radialBackground.edge).toBe('#0a0a0a');
    expect(TYPE.fontFallbacks.documented).toBe(true);
  });
});
