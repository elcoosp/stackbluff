import {
  AnimationCurve,
  GestureRecognizerState,
  LongPressGestureRecognizer,
  TapGestureRecognizer,
  Text,
  TextInput,
  View,
} from 'nitro-ui-renderer';
import { useMemo } from 'react';
import { BUTTON, COLORS, INPUT, SCREEN } from '../../theme/tokens';

/**
 * Auth screen chrome — Nitro port of the shared PWA auth surface
 * (`apps/pwa/src/routes/login.tsx` + `ui/button.tsx` + `ui/input.tsx`).
 * Every metric below is pinned by tests/tokens.parity.test.ts.
 *
 * Documented deltas (see .github/pr-body.md):
 * - Letter-spacing: the renderer Label has no letterSpacing prop, so
 *   `tracking-[0.2em]` / `tracking-widest` caps strings are uppercased in
 *   JS and render without tracking.
 * - Font families: the PWA loads no font files, so both platforms resolve
 *   the same system fallbacks; no custom font is registered.
 * - Focus ring: TextInput exposes no focus listeners, so the PWA's
 *   `focus-visible:ring-tertiary/60` state is not observable — omitted.
 * - Password masking: TextInput has no secure-text mode (renderer
 *   limitation reported in the PR body).
 */

/** Centered `font-display-lg text-4xl uppercase tracking-tighter` title. */
export function AuthTitle({ children }: { children: string }) {
  return (
    <Text
      fontSize={SCREEN.titleFontSize}
      color={SCREEN.titleColor}
      textAlign="center"
      layout={{ marginBottom: 32 }}
    >
      {children.toUpperCase()}
    </Text>
  );
}

/**
 * Labeled input row — `font-label-caps text-[10px] uppercase tracking-wider`
 * label over an `h-10 rounded-lg bg-black/30 border-white/10` field, with the
 * reserved `min-h-[1.5rem]` error slot under it.
 */
export function AuthField({
  label,
  placeholder,
  value,
  onTextChanged,
  error,
}: {
  label: string;
  placeholder: string;
  value: string;
  onTextChanged: (text: string) => void;
  error?: string | null;
}) {
  return (
    <View layout={{ gap: 8 }}>
      <Text fontSize={SCREEN.labelFontSize} color={SCREEN.labelColor}>
        {label.toUpperCase()}
      </Text>
      <View
        layout={{
          height: INPUT.height,
          paddingHorizontal: INPUT.paddingHorizontal,
          paddingVertical: INPUT.paddingVertical,
          borderWidth: 1,
          overflow: 'hidden',
        }}
        style={{
          background: INPUT.background,
          cornerRadius: INPUT.radius,
          borderColor: INPUT.borderColor,
        }}
      >
        <TextInput
          placeholder={placeholder}
          defaultValue={value}
          onTextChanged={(change) => onTextChanged(change.text)}
          layout={{ flex: 1, overflow: 'hidden' }}
        />
      </View>
      <View layout={{ height: 24 }}>
        {error ? (
          <Text fontSize={SCREEN.errorFontSize} color={SCREEN.errorColor}>
            {error}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/**
 * Primary CTA — `ui/button.tsx` default variant as overridden by login.tsx
 * (`w-full h-11 rounded-xl font-data-mono tracking-[0.2em] uppercase`):
 * vertical tertiary gradient, on-tertiary label, emerald glow shadow,
 * `active:scale-[0.97]` over 200ms (renderer `View.animate`), and
 * `disabled:opacity-50`.
 */
export function PrimaryButton({
  label,
  onTap,
  disabled,
}: {
  label: string;
  onTap: () => void;
  disabled?: boolean;
}) {
  const gesture = useMemo(() => {
    const g = new LongPressGestureRecognizer();
    g.minimumPressDuration = 0;
    g.onLongPress = (recognizer, view) => {
      if (recognizer.state === GestureRecognizerState.Began) {
        view.animate(BUTTON.pressDurationMs, AnimationCurve.EaseInOut, () => {
          view.setScale(BUTTON.pressScale, BUTTON.pressScale, 1);
        });
        return;
      }
      // Ended (tap) or Cancelled/Failed (press abandoned) — spring back first.
      view.animate(BUTTON.pressDurationMs, AnimationCurve.EaseInOut, () => {
        view.setScale(1, 1, 1);
      });
      if (recognizer.state === GestureRecognizerState.Ended) onTap();
    };
    return g;
  }, [onTap]);

  return (
    <View
      layout={{
        height: BUTTON.height,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        marginBottom: 8,
      }}
      style={{
        background: {
          ...BUTTON.background,
          colors: [...BUTTON.background.colors],
        },
        cornerRadius: BUTTON.radius,
        opacity: disabled ? BUTTON.disabledOpacity : 1,
        boxShadow: [BUTTON.shadow],
      }}
      gestureRecognizers={disabled ? undefined : [gesture]}
    >
      <Text fontSize={14} fontWeight="medium" color={BUTTON.textColor}>
        {label.toUpperCase()}
      </Text>
    </View>
  );
}

/**
 * `font-label-caps text-[10px] tracking-widest uppercase` text link
 * (`FORGOT PASSWORD?`, `NEW TO STACKBLUFF? CREATE ACCOUNT`), with the
 * optional `text-tertiary` highlight span of the register link.
 */
export function AuthLink({
  prefix,
  highlight,
  onTap,
}: {
  prefix: string;
  highlight?: string;
  onTap: () => void;
}) {
  const gesture = useMemo(() => {
    const g = new TapGestureRecognizer();
    g.onTap = () => onTap();
    return g;
  }, [onTap]);
  return (
    <View
      layout={{ alignItems: 'center', justifyContent: 'center', paddingVertical: 4 }}
      gestureRecognizers={[gesture]}
    >
      <View layout={{ flexDirection: 'row', justifyContent: 'center', gap: 4 }}>
        <Text fontSize={SCREEN.labelFontSize} color={SCREEN.linkColor}>
          {prefix.toUpperCase()}
        </Text>
        {highlight ? (
          <Text fontSize={SCREEN.labelFontSize} color={COLORS.tertiary}>
            {highlight.toUpperCase()}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/**
 * Inline error banner. The PWA surfaces auth failures as `toast.error`
 * (sonner); NitroUI has no toast host, so the same message renders inline
 * in the `text-xs font-data-mono text-red-400` error style.
 */
export function AuthErrorBanner({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <Text fontSize={SCREEN.errorFontSize} color={SCREEN.errorColor} textAlign="center">
      {message}
    </Text>
  );
}

/**
 * Legal footer — `flex flex-wrap gap-4 justify-center text-sm
 * text-on-surface-variant` with `white/20` separators.
 */
export function AuthLegalFooter({ links }: { links: readonly (readonly [string, () => void])[] }) {
  return (
    <View
      layout={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 16,
        marginTop: 24,
      }}
    >
      {links.map(([label, onTap]) => (
        <AuthLink key={label} prefix={label} onTap={onTap} />
      ))}
    </View>
  );
}
