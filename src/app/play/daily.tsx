import { useEffect, useState } from 'react';
import { Platform, Share, Text, View } from 'react-native';
import { difficultyName, gauntletFor, GauntletRound, ROUND_LABEL, SHARE_URL, shareText, square, weekdayName } from '@/engine/daily';
import { dailyStreak, localDateKey } from '@/engine/progress';
import { fmt } from '@/engine/stats';
import { getSetting, setSetting } from '@/storage/db';
import { useProgress } from '@/storage/ProgressContext';
import { Badge, Body, Button, Card, H1, H2, Mono, Muted, Row, ScoreBanner, Screen, StatLine } from '@/ui/components';
import { colors } from '@/ui/theme';
import { AnomalyRound } from './anomaly';
import { RSquaredRound } from './rsquared';
import { SequenceRound } from './sequence';
import { SignalRound } from './signal';
import { VisualRound } from './visual';
import { WhodunitPlay } from './whodunit';

export default function DailyGauntlet() {
  const { record, history } = useProgress();
  const [date] = useState(() => localDateKey());
  const plan = gauntletFor(date);
  const key = `gauntlet:${date}`;
  const [scores, setScores] = useState<number[] | null>(null);
  const [playing, setPlaying] = useState(false);
  const [pending, setPending] = useState<number | null>(null);
  const [shared, setShared] = useState('');

  useEffect(() => {
    getSetting(key)
      .then((v) => setScores(v ? (JSON.parse(v) as number[]) : []))
      .catch(() => setScores([]));
  }, [key]);

  if (scores === null)
    return (
      <Screen>
        <Muted>Loading…</Muted>
      </Screen>
    );

  const done = scores.length >= plan.length;
  const round = plan[scores.length];
  const total = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

  const finishRound = (r: GauntletRound) => (score: number, correct: boolean) => {
    setPending(score);
    setSetting(key, JSON.stringify([...(scores ?? []), score])); // saved now, so leaving mid-reveal keeps the score
    record({ mode: r.game, tier: r.tier, score, correct, ref: `gauntlet-${r.game}` });
  };

  const next = () => {
    if (pending === null) return;
    const all = [...scores, pending];
    setScores(all);
    setPending(null);
    if (all.length === plan.length) {
      const avg = all.reduce((a, b) => a + b, 0) / all.length;
      record({ mode: 'gauntlet', tier: Math.round(plan.reduce((s, r) => s + r.tier, 0) / plan.length), score: avg, correct: avg >= 60, daily: true, ref: 'gauntlet' });
      setPlaying(false);
    }
  };

  const share = async () => {
    const text = shareText(date, scores, SHARE_URL);
    try {
      if (Platform.OS === 'web') {
        const nav = globalThis.navigator as Navigator | undefined;
        if (nav?.share) await nav.share({ text });
        else {
          await nav?.clipboard?.writeText(text);
          setShared('Copied — paste it anywhere.');
        }
      } else {
        await Share.share({ message: text });
      }
    } catch {
      setShared('Could not share — here is your result:\n' + text);
    }
  };

  if (done) {
    const streak = dailyStreak(history, date);
    return (
      <Screen>
        <H1>Daily Gauntlet</H1>
        <Muted>
          {weekdayName(date)} {date} · {difficultyName(date)}
        </Muted>
        <ScoreBanner score={total} title="Gauntlet complete">
          <Text style={{ fontSize: 30, letterSpacing: 4, textAlign: 'center', marginVertical: 6 }}>{scores.map(square).join('')}</Text>
          {plan.map((r, i) => (
            <StatLine key={r.index} label={`${i + 1}. ${ROUND_LABEL[r.game]} · tier ${r.tier}`} value={fmt(scores[i], 0)} />
          ))}
          <StatLine label="Daily streak" value={`${streak} day${streak === 1 ? '' : 's'}`} />
        </ScoreBanner>
        <Button title="Share result" onPress={share} />
        {shared ? <Muted style={{ textAlign: 'center' }}>{shared}</Muted> : null}
        <Muted style={{ textAlign: 'center' }}>Everyone gets the same five rounds today. A new gauntlet unlocks at midnight.</Muted>
      </Screen>
    );
  }

  if (!playing)
    return (
      <Screen>
        <H1>Daily Gauntlet</H1>
        <Row>
          <Badge label={weekdayName(date).toUpperCase()} />
          <Badge label={difficultyName(date).toUpperCase()} tone={difficultyName(date) === 'Brutal' ? 'bad' : difficultyName(date) === 'Gentle' ? 'good' : 'amber'} />
        </Row>
        <Body>Five rounds from five different games, the same for everyone today. Each round is harder than the last — and the whole week ramps up: gentle on Monday, brutal at the weekend.</Body>
        <Card>
          {plan.map((r, i) => (
            <View key={r.index} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 }}>
              <Mono style={{ color: colors.accent, width: 18 }}>{i + 1}</Mono>
              <Text style={{ color: i < scores.length ? colors.faint : colors.text, flex: 1, fontSize: 15 }}>
                {ROUND_LABEL[r.game]}
                {r.whodunitLevel ? ` (${r.whodunitLevel})` : ''}
              </Text>
              <Text style={{ color: colors.muted }}>{i < scores.length ? square(scores[i]) : '●'.repeat(r.tier)}</Text>
            </View>
          ))}
        </Card>
        <Button title={scores.length ? `Continue — round ${scores.length + 1} of ${plan.length}` : 'Start the gauntlet'} onPress={() => setPlaying(true)} />
        <Muted>Each round counts once. Your progress is saved if you leave.</Muted>
      </Screen>
    );

  const tag = `ROUND ${round.index + 1}/${plan.length}`;
  const nextLabel = round.index + 1 === plan.length ? 'Finish' : 'Next round →';
  const roundKey = `${round.seed}`;
  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <H2>{ROUND_LABEL[round.game]}</H2>
        <Text style={{ fontSize: 16, letterSpacing: 2 }}>
          {scores.map(square).join('')}
          <Text style={{ color: colors.faint }}>{'⬜'.repeat(plan.length - scores.length)}</Text>
        </Text>
      </Row>
      {round.game === 'sequence' && <SequenceRound key={roundKey} seed={round.seed} tier={round.tier} onFinish={finishRound(round)} onNext={next} nextLabel={nextLabel} tag={tag} />}
      {round.game === 'visual' && <VisualRound key={roundKey} seed={round.seed} tier={round.tier} onFinish={finishRound(round)} onNext={next} nextLabel={nextLabel} tag={tag} />}
      {round.game === 'signal' && <SignalRound key={roundKey} seed={round.seed} tier={round.tier} onFinish={finishRound(round)} onNext={next} nextLabel={nextLabel} tag={tag} />}
      {round.game === 'anomaly' && <AnomalyRound key={roundKey} seed={round.seed} tier={round.tier} onFinish={finishRound(round)} onNext={next} nextLabel={nextLabel} tag={tag} />}
      {round.game === 'rsquared' && <RSquaredRound key={roundKey} seed={round.seed} tier={round.tier} onFinish={finishRound(round)} onNext={next} nextLabel={nextLabel} tag={tag} />}
      {round.game === 'whodunit' && <WhodunitPlay key={roundKey} level={round.whodunitLevel ?? 'medium'} seed={round.seed} onFinish={finishRound(round)} onNext={next} nextLabel={nextLabel} tag={tag} />}
    </Screen>
  );
}
