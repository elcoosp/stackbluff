import { useMemo, type ReactNode } from 'react';
import { GestureRecognizerState, LongPressGestureRecognizer, Text, View } from 'nitro-ui-renderer';

export const COLORS = {
  bg: '#0b1020',
  bgRaised: '#141b33',
  card: '#1a2340',
  border: 'rgba(255,255,255,0.12)',
  text: '#f2f4fa',
  muted: '#9aa3c0',
  accent: '#e6a817',
  accentText: '#231a04',
  success: '#4caf50',
  danger: '#e53935',
  felt: 0x0e5c3aff,
} as const;

export function Screen({ children }: { children: ReactNode }) {
  return (
    <View layout={{ flex: 1 }} style={{ background: COLORS.bg }}>
      {children}
    </View>
  );
}

export function Title({ children }: { children: string }) {
  return (
    <Text fontSize={26} fontWeight="bold" color={COLORS.text} numberOfLines={1} iosRenderer="core-text" layout={{ marginHorizontal: 20, marginTop: 18 }}>
      {children}
    </Text>
  );
}

export function Subtitle({ children }: { children: string }) {
  return (
    <Text fontSize={14} color={COLORS.muted} layout={{ marginHorizontal: 20, marginTop: 6 }}>
      {children}
    </Text>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return (
    <View
      layout={{ marginHorizontal: 16, marginTop: 12, padding: 16, overflow: 'hidden' }}
      style={{ background: COLORS.card, cornerRadius: 14 }}
    >
      {children}
    </View>
  );
}

export function BodyText({ children }: { children: string }) {
  return (
    <Text fontSize={15} color={COLORS.text} layout={{ marginTop: 4 }}>
      {children}
    </Text>
  );
}

export function MutedText({ children }: { children: string }) {
  return (
    <Text fontSize={13} color={COLORS.muted} layout={{ marginTop: 4 }}>
      {children}
    </Text>
  );
}

export function Button({ label, onTap, disabled }: { label: string; onTap: () => void; disabled?: boolean }) {
  const gesture = useMemo(() => {
    const g = new LongPressGestureRecognizer();
    g.minimumPressDuration = 0;
    g.onLongPress = ({ state }) => {
      if (state === GestureRecognizerState.Ended) onTap();
    };
    return g;
  }, [onTap]);
  return (
    <Text
      fontSize={16}
      fontWeight="semibold"
      color={disabled ? COLORS.muted : COLORS.accentText}
      numberOfLines={1}
      iosRenderer="core-text"
      layout={{ marginHorizontal: 20, marginTop: 14, paddingVertical: 14, overflow: 'hidden' }}
      style={{ background: disabled ? 'rgba(255,255,255,0.08)' : COLORS.accent, cornerRadius: 12 }}
      gestureRecognizers={disabled ? undefined : [gesture]}
    >
      {label}
    </Text>
  );
}

export function Row({ label, value }: { label: string; value: string }) {
  return (
    <View layout={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
      <Text fontSize={14} color={COLORS.muted} numberOfLines={1} iosRenderer="core-text">{label}</Text>
      <Text fontSize={14} fontWeight="semibold" color={COLORS.text} numberOfLines={1} iosRenderer="core-text">{value}</Text>
    </View>
  );
}

export function formatChips(n: number): string {
  if (!Number.isFinite(n)) return '0';
  if (Math.abs(n) >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.round(n));
}
