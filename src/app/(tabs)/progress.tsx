import { useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import { dailyStreak, localDateKey, Mode, MODE_INFO, SKILL_LABEL, skillStats } from '@/engine/progress';
import { useProgress } from '@/storage/ProgressContext';
import { SkillBar } from '@/ui/charts';
import { Button, Card, H1, H2, Mono, Muted, Row, Screen, StatLine, styles } from '@/ui/components';
import { colors } from '@/ui/theme';

const MODES: Mode[] = ['sequence', 'visual', 'signal', 'anomaly', 'lab', 'case', 'whodunit', 'rsquared'];

export default function Progress() {
  const { history, tierFor, reset } = useProgress();
  const { width } = useWindowDimensions();
  const [confirm, setConfirm] = useState(false);
  const barW = Math.min(width, 720) - 32 - 32 - 50;

  const attempts = history.length;
  const correct = history.filter((r) => r.correct).length;
  const avg = attempts ? history.reduce((s, r) => s + r.score, 0) / attempts : 0;
  const streak = dailyStreak(history, localDateKey());
  const recent = history.slice(-12).reverse();

  return (
    <Screen padTop>
      <H1>Your progress</H1>
      <Row style={{ gap: 12 }}>
        {[
          ['Challenges', String(attempts)],
          ['Accuracy', attempts ? `${Math.round((100 * correct) / attempts)}%` : '—'],
          ['Avg score', attempts ? String(Math.round(avg)) : '—'],
          ['Daily streak', String(streak)],
        ].map(([label, value]) => (
          <Card key={label} style={{ flexGrow: 1, flexBasis: '40%', alignItems: 'flex-start' }}>
            <Muted>{label}</Muted>
            <Mono style={{ fontSize: 24 }}>{value}</Mono>
          </Card>
        ))}
      </Row>

      <Card>
        <H2>Skills</H2>
        <Muted>Average score per skill. These describe performance in this game only — they are not an IQ score.</Muted>
        {skillStats(history).map((s) => (
          <View key={s.skill} style={{ gap: 4, marginTop: 6 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={styles.body}>{SKILL_LABEL[s.skill]}</Text>
              <Muted>{s.attempts ? `${Math.round(s.avgScore)} · ${s.attempts} played` : 'not played'}</Muted>
            </Row>
            <SkillBar value={s.avgScore} width={Math.max(120, barW + 50)} />
          </View>
        ))}
      </Card>

      <Card>
        <H2>Difficulty tiers</H2>
        {MODES.filter((m) => m !== 'case' && m !== 'lab' && m !== 'whodunit' && m !== 'rsquared').map((m) => (
          <StatLine key={m} label={MODE_INFO[m].title} value={`Tier ${tierFor(m)} / 5`} />
        ))}
      </Card>

      <Card>
        <H2>Recent challenges</H2>
        {recent.length === 0 ? (
          <Muted>Nothing yet — play a challenge to start your history.</Muted>
        ) : (
          recent.map((r) => (
            <StatLine key={`${r.id}-${r.createdAt}`} label={`${MODE_INFO[r.mode].title}${r.daily ? ' · daily' : ''} · T${r.tier}`} value={`${Math.round(r.score)}`} />
          ))
        )}
      </Card>

      {attempts > 0 &&
        (confirm ? (
          <Card tone="bad">
            <Text style={styles.body}>Delete all progress on this device? This cannot be undone.</Text>
            <Row>
              <Button title="Delete" onPress={() => reset().then(() => setConfirm(false))} style={{ backgroundColor: colors.bad, flex: 1 }} />
              <Button title="Cancel" variant="secondary" onPress={() => setConfirm(false)} style={{ flex: 1 }} />
            </Row>
          </Card>
        ) : (
          <Button title="Reset progress" variant="ghost" onPress={() => setConfirm(true)} />
        ))}
    </Screen>
  );
}
