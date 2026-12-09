import { Href, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { CASES, CATEGORY_INFO, CATEGORY_ORDER, Category, DIFFICULTY_LABEL } from '@/engine/cases';
import { useProgress } from '@/storage/ProgressContext';
import { Badge, H1, H2, Muted, Row, Screen, styles } from '@/ui/components';
import { colors, radius, space } from '@/ui/theme';

export default function CaseFiles() {
  const { bestFor } = useProgress();
  const [filter, setFilter] = useState<Category | 'all'>('all');
  const solved = CASES.filter((c) => (bestFor(c.id) ?? 0) >= 70).length;
  const shown = CATEGORY_ORDER.filter((cat) => filter === 'all' || filter === cat);

  return (
    <Screen>
      <H1>Case files</H1>
      <Muted>
        {CASES.length} investigations · {solved} solved (score ≥ 70). Every dataset is simulated with known properties, so your conclusions are checked fairly.
      </Muted>
      <Row>
        {(['all', ...CATEGORY_ORDER] as const).map((c) => {
          const active = filter === c;
          const col = c === 'all' ? colors.accent : CATEGORY_INFO[c].color;
          return (
            <Pressable key={c} onPress={() => setFilter(c)} accessibilityRole="button" style={{ borderWidth: 1, borderColor: active ? col : colors.border, backgroundColor: active ? colors.surfaceAlt : 'transparent', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
              <Text style={{ color: active ? col : colors.muted, fontSize: 13, fontWeight: '600' }}>{c === 'all' ? 'All' : CATEGORY_INFO[c].label}</Text>
            </Pressable>
          );
        })}
      </Row>
      {shown.map((cat) => (
        <View key={cat} style={{ gap: space(3) }}>
          <H2 style={{ color: CATEGORY_INFO[cat].color }}>{CATEGORY_INFO[cat].label}</H2>
          {CASES.filter((c) => c.category === cat).map((c) => {
            const best = bestFor(c.id);
            return (
              <Pressable key={c.id} accessibilityRole="button" onPress={() => router.push(`/play/case/${c.id}` as Href)} style={({ pressed }) => [{ backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space(4), gap: 6, flexDirection: 'row' }, pressed && { opacity: 0.8 }]}>
                <View style={{ width: 4, borderRadius: 2, backgroundColor: CATEGORY_INFO[c.category].color }} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Text style={[styles.muted, { fontSize: 11, letterSpacing: 1 }]}>CASE {c.number}</Text>
                    {best !== null ? <Badge label={`BEST ${Math.round(best)}`} tone={best >= 70 ? 'good' : 'amber'} /> : <Badge label={DIFFICULTY_LABEL[c.difficulty].toUpperCase()} />}
                  </Row>
                  <Text style={styles.h2}>{c.title}</Text>
                  <Text style={styles.muted}>{c.teaser}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </Screen>
  );
}
