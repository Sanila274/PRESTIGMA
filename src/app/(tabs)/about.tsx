import { Text, View } from 'react-native';
import { Body, Card, H1, H2, Muted, Screen } from '@/ui/components';
import { Logo } from '@/ui/Logo';
import { colors } from '@/ui/theme';

const ACRONYM = [
  ['P', 'Pattern Recognition'],
  ['R', 'Research'],
  ['E', 'Exploration'],
  ['S', 'Statistics'],
  ['T', 'Theory'],
  ['I', 'Inference'],
  ['G', 'Game Theory'],
  ['M', 'Mathematics'],
  ['A', 'Analysis'],
];

const PRINCIPLES = [
  'All maths is computed by tested, deterministic code — never invented by an AI.',
  'Every dataset is labelled. Simulated data say so; real data will always show their source.',
  'Correlation is never presented as proof of causation.',
  'Scores describe performance inside the game, not intelligence.',
  'Everything is stored only on your device. No account, no tracking.',
];

export default function About() {
  return (
    <Screen padTop>
      <View style={{ alignItems: 'center', gap: 8 }}>
        <Logo size={88} />
        <H1>PRESTIGMA</H1>
      </View>
      <Card>
        {ACRONYM.map(([l, w]) => (
          <View key={w} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 12, paddingVertical: 3 }}>
            <Text style={{ color: colors.accent, fontSize: 22, fontWeight: '900', width: 24 }}>{l}</Text>
            <Text style={{ color: colors.text, fontSize: 16 }}>{w}</Text>
          </View>
        ))}
      </Card>
      <Card>
        <H2>Principles</H2>
        {PRINCIPLES.map((p) => (
          <Body key={p}>• {p}</Body>
        ))}
      </Card>
      <Muted style={{ textAlign: 'center' }}>Make the numbers mean something — without pretending they say more than they do.</Muted>
    </Screen>
  );
}
