import { Href, router } from 'expo-router';
import { Text, View } from 'react-native';
import { dailyMode, dailyStreak, localDateKey, MODE_INFO } from '@/engine/progress';
import { useProgress } from '@/storage/ProgressContext';
import { Badge, Body, Button, Card, H2, Muted, Row, Screen } from '@/ui/components';
import { Logo } from '@/ui/Logo';
import { ModeCard, MODES } from '@/ui/ModeCard';
import { colors } from '@/ui/theme';

const DAILY_ROUTE: Record<string, string> = { sequence: '/play/sequence', visual: '/play/visual', signal: '/play/signal', anomaly: '/play/anomaly' };

export default function Home() {
  const { history, playedDailyToday, tierFor } = useProgress();
  const today = localDateKey();
  const mode = dailyMode(today);
  const streak = dailyStreak(history, today);
  const todays = history.find((r) => r.daily === today);

  return (
    <Screen padTop>
      <View style={{ alignItems: 'center', gap: 6, paddingTop: 8 }}>
        <Logo size={112} />
        <Text style={{ color: colors.text, fontSize: 30, fontWeight: '900', letterSpacing: 6, marginTop: 6 }}>PRESTIGMA</Text>
        <Muted style={{ textAlign: 'center' }}>Think. Investigate. Discover.</Muted>
      </View>

      <Card tone="accent">
        <Row style={{ justifyContent: 'space-between' }}>
          <Badge label="DAILY CHALLENGE" />
          <Muted>{streak > 0 ? `🔥 ${streak}-day streak` : today}</Muted>
        </Row>
        <H2>{MODE_INFO[mode].title}</H2>
        {playedDailyToday ? (
          <Body>Done for today — you scored {Math.round(todays?.score ?? 0)}. A new challenge appears tomorrow.</Body>
        ) : (
          <Body>Everyone gets the same puzzle today, tuned to your tier ({tierFor(mode)}).</Body>
        )}
        {!playedDailyToday && <Button title="Start today's challenge" onPress={() => router.push({ pathname: DAILY_ROUTE[mode], params: { daily: '1' } } as Href)} />}
      </Card>

      <H2>Play</H2>
      {MODES.map((m) => (
        <ModeCard key={m.mode} def={m} tier={tierFor(m.mode)} />
      ))}
    </Screen>
  );
}
