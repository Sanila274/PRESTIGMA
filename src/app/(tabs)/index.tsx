import { Href, router } from 'expo-router';
import { Text, View } from 'react-native';
import { difficultyName, gauntletFor, ROUND_LABEL, square, weekdayName } from '@/engine/daily';
import { dailyStreak, localDateKey } from '@/engine/progress';
import { useProgress } from '@/storage/ProgressContext';
import { Badge, Body, Button, Card, H2, Muted, Row, Screen } from '@/ui/components';
import { Logo } from '@/ui/Logo';
import { ModeCard, MODES } from '@/ui/ModeCard';
import { colors } from '@/ui/theme';

export default function Home() {
  const { history, tierFor } = useProgress();
  const today = localDateKey();
  const plan = gauntletFor(today);
  const streak = dailyStreak(history, today);
  const todays = history.find((r) => r.daily === today && r.mode === 'gauntlet');

  return (
    <Screen padTop>
      <View style={{ alignItems: 'center', gap: 6, paddingTop: 8 }}>
        <Logo size={112} />
        <Text style={{ color: colors.text, fontSize: 30, fontWeight: '900', letterSpacing: 6, marginTop: 6 }}>PRESTIGMA</Text>
        <Muted style={{ textAlign: 'center' }}>Think. Investigate. Discover.</Muted>
      </View>

      <Card tone="accent">
        <Row style={{ justifyContent: 'space-between' }}>
          <Badge label="DAILY GAUNTLET" />
          <Muted>{streak > 0 ? `🔥 ${streak}-day streak` : `${weekdayName(today)} · ${difficultyName(today)}`}</Muted>
        </Row>
        <H2>{plan.map((r) => ROUND_LABEL[r.game].split(' ')[0]).join(' · ')}</H2>
        {todays ? (
          <Body>
            Done for today — {Math.round(todays.score)}/100 {square(todays.score)}. A new gauntlet unlocks at midnight.
          </Body>
        ) : (
          <Body>Five rounds, five games, getting harder each round. Same for everyone today.</Body>
        )}
        <Button title={todays ? 'See today’s result' : 'Play today’s gauntlet'} onPress={() => router.push('/play/daily' as Href)} />
      </Card>

      <H2>Play</H2>
      {MODES.map((m) => (
        <ModeCard key={m.mode} def={m} tier={tierFor(m.mode)} />
      ))}
    </Screen>
  );
}
