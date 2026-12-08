import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { EXPERIMENTS, runSimulation } from '@/engine/probability';
import { useProgress } from '@/storage/ProgressContext';
import { ProbabilityBars } from '@/ui/charts';
import { Body, Button, Card, H2, Muted, Option, Row, Screen, StatLine } from '@/ui/components';
import { colors } from '@/ui/theme';

export default function LabScreen() {
  const { width } = useWindowDimensions();
  const chartW = Math.min(width, 720) - 32 - 16;
  const { record } = useProgress();
  const [expIdx, setExpIdx] = useState(0);
  const exp = EXPERIMENTS[expIdx];
  const [guess, setGuess] = useState<number | null>(null);
  const [trials, setTrials] = useState(0);
  const [counts, setCounts] = useState<number[] | null>(null);
  const [runs, setRuns] = useState(0);
  const [session] = useState(() => String(Date.now()));

  const selectExp = (i: number) => {
    setExpIdx(i);
    setGuess(null);
    setTrials(0);
    setCounts(null);
  };

  const answer = (i: number) => {
    if (guess !== null) return;
    setGuess(i);
    const ok = i === exp.question.answerIndex;
    record({ mode: 'lab', tier: 1, score: ok ? 100 : 0, correct: ok });
  };

  const run = (n: number) => {
    setRuns((r) => r + 1);
    setTrials(n);
    setCounts(runSimulation(exp, n, `${session}-${runs}`));
  };

  const observed = counts ? counts.map((c) => c / trials) : null;

  return (
    <Screen>
      <Row>
        {EXPERIMENTS.map((e, i) => (
          <Button key={e.id} title={e.title} variant={i === expIdx ? 'primary' : 'secondary'} onPress={() => selectExp(i)} style={{ paddingVertical: 8, paddingHorizontal: 12 }} />
        ))}
      </Row>
      <Card>
        <H2>{exp.title}</H2>
        <Body>{exp.description}</Body>
      </Card>

      <Card>
        <H2>Predict first</H2>
        <Body>{exp.question.prompt}</Body>
        {exp.question.options.map((o, i) => (
          <Option key={o} label={o} onPress={() => answer(i)} disabled={guess !== null} state={guess === null ? undefined : i === exp.question.answerIndex ? 'correct' : i === guess ? 'wrong' : undefined} />
        ))}
        {guess !== null && <Muted>{exp.question.explanation}</Muted>}
      </Card>

      <Card style={{ paddingHorizontal: 0 }}>
        <View style={{ paddingHorizontal: 16 }}>
          <H2>Theory vs simulation</H2>
          <Row style={{ marginVertical: 4 }}>
            <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: colors.accent }} />
            <Muted>Theoretical</Muted>
            <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: colors.teal, marginLeft: 8 }} />
            <Muted>Observed{trials ? ` (${trials.toLocaleString()} trials)` : ''}</Muted>
          </Row>
        </View>
        <ProbabilityBars labels={exp.outcomes.map((o) => o.label)} theoretical={exp.outcomes.map((o) => o.p)} observed={observed} width={chartW} />
      </Card>
      <Row>
        {[10, 100, 1000, 10000].map((n) => (
          <Button key={n} title={`Run ${n.toLocaleString()}`} variant="secondary" onPress={() => run(n)} style={{ flex: 1, paddingHorizontal: 6 }} />
        ))}
      </Row>
      {observed && (
        <Card>
          {exp.outcomes.length <= 4 &&
            exp.outcomes.map((o, i) => <StatLine key={o.label} label={o.label} value={`${(observed[i] * 100).toFixed(1)}% vs ${(o.p * 100).toFixed(1)}%`} />)}
          <Muted>With few trials, observed frequencies wander far from theory; with many, they settle close to it. Run 10 several times, then 10,000.</Muted>
        </Card>
      )}
    </Screen>
  );
}
