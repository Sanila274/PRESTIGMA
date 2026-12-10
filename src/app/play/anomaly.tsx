import { useMemo, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { diagnoseAnomaly, generateAnomaly, scoreAnomaly } from '@/engine/anomaly';
import { fmt } from '@/engine/stats';
import { SelectableSeries } from '@/ui/charts';
import { Badge, Body, Button, Card, H2, Muted, Row, ScoreBanner, Screen, SimulatedBadge, StatLine } from '@/ui/components';
import type { RoundProps } from '@/ui/round';
import { usePlaySession } from '@/ui/usePlaySession';

export default function AnomalyScreen() {
  const s = usePlaySession('anomaly');
  return (
    <Screen>
      <AnomalyRound key={s.seed} seed={s.seed} tier={s.tier} onFinish={s.finish} onNext={s.next} nextLabel="Next series" />
    </Screen>
  );
}

export function AnomalyRound({ seed, tier, onFinish: finish, onNext: next, nextLabel, tag }: RoundProps) {
  const puzzle = useMemo(() => generateAnomaly(tier, seed), [tier, seed]);
  const diag = useMemo(() => diagnoseAnomaly(puzzle.values), [puzzle]);
  const { width } = useWindowDimensions();
  const chartW = Math.min(width, 720) - 32 - 16;
  const [selected, setSelected] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);


  const toggle = (i: number) => setSelected((s) => (s.includes(i) ? s.filter((v) => v !== i) : [...s, i].sort((a, b) => a - b)));
  const score = scoreAnomaly(puzzle, selected);
  const submit = () => {
    setSubmitted(true);
    finish(score, score >= 80);
  };

  return (
    <>
      <Row>
        <Badge label={`TIER ${puzzle.tier}`} />
        {tag ? <Badge label={tag} tone="teal" /> : null}
        <SimulatedBadge />
      </Row>
      <Body>
        {puzzle.label}. Tap any readings you think are anomalous — or none, if nothing stands out. {puzzle.tier >= 3 ? 'There may be zero, one or two.' : ''}
      </Body>
      <Card style={{ paddingHorizontal: 0 }}>
        <SelectableSeries values={puzzle.values} selected={selected} onToggle={submitted ? undefined : toggle} width={chartW} reveal={submitted ? puzzle.anomalies : undefined} fences={submitted ? diag.fences : undefined} />
      </Card>
      {!submitted && (
        <>
          <Muted>{selected.length ? `Flagged: ${selected.map((i) => `#${i + 1}`).join(', ')}` : 'Nothing flagged.'}</Muted>
          <Button title={selected.length ? 'Submit flags' : 'Submit: no anomalies'} onPress={submit} />
        </>
      )}
      {submitted && (
        <>
          <ScoreBanner score={score}>
            <Body>{puzzle.explanation}</Body>
            <Muted>Green = injected anomaly · red = your flag that was ordinary · dashed lines = IQR fences.</Muted>
          </ScoreBanner>
          <Card>
            <H2>What the methods say</H2>
            <StatLine label="Mean ± SD" value={`${fmt(diag.mean, 1)} ± ${fmt(diag.sd, 1)}`} />
            <StatLine label="IQR fences (Q1 − 1.5·IQR, Q3 + 1.5·IQR)" value={`${fmt(diag.fences.lower, 1)} – ${fmt(diag.fences.upper, 1)}`} />
            <StatLine label="Outside fences" value={diag.iqrFlags.length ? diag.iqrFlags.map((i) => `#${i + 1}`).join(', ') : 'none'} />
            <StatLine label="|z| > 3" value={diag.zFlags.length ? diag.zFlags.map((i) => `#${i + 1}`).join(', ') : 'none'} />
            <Muted>z-scores use the mean and SD, which an outlier itself inflates — so extreme points can hide each other. IQR fences use quartiles and are more robust. Neither rule tells you whether a reading is an error: that needs context.</Muted>
          </Card>
          <Button title={nextLabel} onPress={next} />
        </>
      )}
    </>
  );
}
