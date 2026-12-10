import { Href, router } from 'expo-router';
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import type { Mode } from '../engine/progress';
import { Badge, styles } from './components';
import { colors, radius, space } from './theme';

export interface ModeDef {
  mode: Mode;
  href: Href;
  group: string;
  title: string;
  blurb: string;
  accent: string;
}

export const MODES: ModeDef[] = [
  { mode: 'sequence', href: '/play/sequence', group: 'Pattern Hunter', title: 'Number sequences', blurb: 'Find the hidden rule and predict the next term.', accent: colors.accent },
  { mode: 'visual', href: '/play/visual', group: 'Pattern Hunter', title: 'Visual matrices', blurb: 'Shapes, colours, counts and rotations that follow rules.', accent: colors.accent },
  { mode: 'signal', href: '/play/signal', group: 'Signal or Noise', title: 'Signal or Noise?', blurb: 'Is that trend real — or just chance?', accent: colors.teal },
  { mode: 'rsquared', href: '/play/rsquared', group: 'Signal or Noise', title: 'Guess the (√r²)²', blurb: 'Eyeball R² from a scatter plot — 4 ways to play.', accent: colors.teal },
  { mode: 'anomaly', href: '/play/anomaly', group: 'Signal or Noise', title: 'Find the anomaly', blurb: 'Spot readings that do not belong — carefully.', accent: colors.teal },
  { mode: 'case', href: '/play/cases', group: 'Investigations', title: 'Case files', blurb: '17 cases: crime, medicine, markets, behaviour, biology, physics.', accent: colors.pink },
  { mode: 'whodunit', href: '/play/whodunit', group: 'Investigations', title: 'Whodunit', blurb: 'Suspects, alibis, a map and a timeline. Only one person could have done it.', accent: colors.bad },
  { mode: 'lab', href: '/play/lab', group: 'Probability Lab', title: 'Probability Lab', blurb: 'Predict, simulate, compare with theory.', accent: colors.amber },
];

export function ModeCard({ def, tier }: { def: ModeDef; tier?: number }) {
  return (
    <Pressable accessibilityRole="button" onPress={() => router.push(def.href)} style={({ pressed }) => [{ backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space(4), flexDirection: 'row', gap: space(3), alignItems: 'center' }, pressed && { opacity: 0.8 }]}>
      <View style={{ width: 6, alignSelf: 'stretch', borderRadius: 3, backgroundColor: def.accent }} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={[styles.muted, { fontSize: 11, letterSpacing: 1, textTransform: 'uppercase', color: def.accent }]}>{def.group}</Text>
        <Text style={styles.h2}>{def.title}</Text>
        <Text style={styles.muted}>{def.blurb}</Text>
      </View>
      {tier !== undefined && def.mode !== 'case' && def.mode !== 'lab' && def.mode !== 'whodunit' && def.mode !== 'rsquared' ? <Badge label={`TIER ${tier}`} /> : null}
    </Pressable>
  );
}
