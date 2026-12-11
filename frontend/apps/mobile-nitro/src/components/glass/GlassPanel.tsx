import { View } from 'nitro-ui-renderer';
import type { ReactNode } from 'react';
import { SURFACE } from '../../theme/tokens';

/**
 * GlassPanel — Nitro port of `frontend/packages/shared/src/ui/GlassPanel.tsx`.
 *
 * Web source (computed style targets, pinned by tests/tokens.parity.test.ts):
 * `backdrop-blur-2xl bg-black/60 border border-white/10 border-t-white/15
 *  rounded-lg p-6 shadow-[0_8px_32px_rgba(0,0,0,0.4)] relative overflow-hidden
 *  text-on-surface` plus two 4×4 `border-tertiary/40` corner accents at the
 *  top-left and bottom-right.
 *
 * Deltas (documented in .github/pr-body.md):
 * - The 40px backdrop blur is materialized by `nitro-ui-glass`'s
 *   `LiquidGlassView` on iOS 26+ (see examples/auth-fixture.tsx for the
 *   material-layer variant); on Android the panel renders the same
 *   translucent fill without background blur, which the renderer cannot
 *   express (no backdrop-filter equivalent).
 * - Corner accents use a uniform 1pt border: the renderer draws one
 *   borderColor per view, not per-side borders.
 * - The brighter top border (border-t-white/15) is drawn as a 1pt catch-light
 *   strip inside the panel instead of a per-side border color.
 */
export function GlassPanel({ children }: { children: ReactNode }) {
  return (
    <View
      layout={{
        marginHorizontal: 16,
        padding: SURFACE.panelPadding,
        gap: 24,
        overflow: 'hidden',
        borderWidth: 1,
      }}
      style={{
        background: SURFACE.panelBackground,
        cornerRadius: SURFACE.panelRadius,
        borderColor: SURFACE.panelBorder,
        boxShadow: [SURFACE.panelShadow],
      }}
    >
      {/* border-t-white/15 catch-light along the panel's top edge. */}
      <View
        layout={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 1,
        }}
        style={{ background: SURFACE.panelBorderTop }}
      />
      {/* 4×4 border-tertiary/40 corner accents (top-left, bottom-right). */}
      <View
        layout={{
          position: 'absolute',
          top: 8,
          left: 8,
          width: 4,
          height: 4,
          borderWidth: 1,
        }}
        style={{ borderColor: 'rgba(78,222,163,0.40)' }}
      />
      <View
        layout={{
          position: 'absolute',
          bottom: 8,
          right: 8,
          width: 4,
          height: 4,
          borderWidth: 1,
        }}
        style={{ borderColor: 'rgba(78,222,163,0.40)' }}
      />
      {children}
    </View>
  );
}
