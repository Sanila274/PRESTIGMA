import React from 'react';
import { Pressable, ScrollView, StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font, radius, space } from './theme';

export function Screen({ children, padTop = false }: { children: React.ReactNode; padTop?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bg }}
      contentContainerStyle={{ padding: space(4), paddingTop: padTop ? insets.top + space(4) : space(4), paddingBottom: insets.bottom + space(10), gap: space(4), maxWidth: 720, width: '100%', alignSelf: 'center' }}
      keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function Card({ children, style, tone }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; tone?: 'accent' | 'teal' | 'good' | 'bad' | 'amber' }) {
  const toneStyle = tone
    ? { borderColor: { accent: colors.accent, teal: colors.teal, good: colors.good, bad: colors.bad, amber: colors.amber }[tone], backgroundColor: { accent: colors.accentSoft, teal: colors.tealSoft, good: colors.goodSoft, bad: colors.badSoft, amber: colors.amberSoft }[tone] }
    : null;
  return <View style={[styles.card, toneStyle, style]}>{children}</View>;
}

export function H1({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.h1, style]}>{children}</Text>;
}
export function H2({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.h2, style]}>{children}</Text>;
}
export function Body({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.body, style]}>{children}</Text>;
}
export function Muted({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.muted, style]}>{children}</Text>;
}
export function Mono({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.mono, style]}>{children}</Text>;
}

export function Button({ title, onPress, variant = 'primary', disabled, style }: { title: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'ghost'; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.btn,
        variant === 'primary' && { backgroundColor: colors.accent },
        variant === 'secondary' && { backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border },
        variant === 'ghost' && { backgroundColor: 'transparent' },
        (pressed || disabled) && { opacity: disabled ? 0.4 : 0.75 },
        style,
      ]}>
      <Text style={[styles.btnText, variant === 'primary' && { color: '#0B0820' }, variant === 'ghost' && { color: colors.accent }]}>{title}</Text>
    </Pressable>
  );
}

export function Option({ label, selected, onPress, state, disabled }: { label: string; selected?: boolean; onPress: () => void; state?: 'correct' | 'wrong'; disabled?: boolean }) {
  const border = state === 'correct' ? colors.good : state === 'wrong' ? colors.bad : selected ? colors.accent : colors.border;
  const bg = state === 'correct' ? colors.goodSoft : state === 'wrong' ? colors.badSoft : selected ? colors.accentSoft : colors.surfaceAlt;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} disabled={disabled} style={({ pressed }) => [styles.option, { borderColor: border, backgroundColor: bg }, pressed && { opacity: 0.8 }]}>
      <Text style={styles.body}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, tone = 'accent' }: { label: string; tone?: 'accent' | 'teal' | 'amber' | 'good' | 'bad' }) {
  const c = { accent: colors.accent, teal: colors.teal, amber: colors.amber, good: colors.good, bad: colors.bad }[tone];
  return (
    <View style={[styles.badge, { borderColor: c }]}>
      <Text style={[styles.badgeText, { color: c }]}>{label}</Text>
    </View>
  );
}

export function SimulatedBadge() {
  return <Badge label="SIMULATED DATA" tone="amber" />;
}

export function Row({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: space(2), flexWrap: 'wrap' }, style]}>{children}</View>;
}

export function StatLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statLine}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={styles.mono}>{value}</Text>
    </View>
  );
}

export function ScoreBanner({ score, title, children }: { score: number; title?: string; children?: React.ReactNode }) {
  const tone = score >= 80 ? 'good' : score >= 40 ? 'amber' : 'bad';
  return (
    <Card tone={tone}>
      <Row style={{ justifyContent: 'space-between' }}>
        <H2>{title ?? (score >= 80 ? 'Well reasoned' : score >= 40 ? 'Partly there' : 'Not this time')}</H2>
        <Mono style={{ fontSize: 22 }}>{Math.round(score)}</Mono>
      </Row>
      {children}
    </Card>
  );
}

export const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space(4), gap: space(2) },
  h1: { color: colors.text, fontSize: 26, fontWeight: '800', letterSpacing: 0.3 },
  h2: { color: colors.text, fontSize: 18, fontWeight: '700' },
  body: { color: colors.text, fontSize: 15, lineHeight: 22 },
  muted: { color: colors.muted, fontSize: 13.5, lineHeight: 20 },
  mono: { color: colors.text, fontFamily: font.mono, fontSize: 14 },
  btn: { paddingVertical: 13, paddingHorizontal: 18, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  btnText: { color: colors.text, fontSize: 15, fontWeight: '700' },
  option: { borderWidth: 1.5, borderRadius: radius.md, paddingVertical: 12, paddingHorizontal: 14 },
  badge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start' },
  badgeText: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.8 },
  statLine: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
});
