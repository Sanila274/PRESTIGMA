import { useMemo, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { analyseSignal, generateSignal, scoreSignal } from '@/engine/signal';
import { fmt, fmtP, regression } from '@/engine/stats';
import { ScatterPlot } from '@/ui/charts';
import { Badge, Body, Button, Card, H2, Muted, Row, ScoreBanner, Screen, SimulatedBadge, StatLine } from '@/ui/components';
import type { RoundProps } from '@/ui/round';
import { usePlaySession } from '@/ui/usePlaySession';

export default function SignalScreen() {
  const s = usePlaySession('signal');
  return (
    <Screen>
      <SignalRound key={s.seed} seed={s.seed} tier={s.tier} onFinish={s.finish} onNext={s.next} nextLabel="Next dataset" />
    </Screen>
  );
}

export function SignalRound({ seed, tier, onFinish: finish, onNext: next, nextLabel, tag }: RoundProps) {
  const puzzle = useMemo(() => generateSignal(tier, seed), [tier, seed]);
  const { width } = useWindowDimensions();
  const chartW = Math.min(width, 720) - 32 - 32;
  const [extra, setExtra] = useState(0);
  const [tested, setTested] = useState(false);
  const [answer, setAnswer] = useState<'signal' | 'noise' | null>(null);


  const n = puzzle.initialN + extra * puzzle.batch;
  const x = puzzle.x.slice(0, n);
  const y = puzzle.y.slice(0, n);
  const stats = useMemo(() => analyseSignal(x, y), [puzzle, n]); // eslint-disable-line react-hooks/exhaustive-deps
  const fit = useMemo(() => {
    const c = regression(y, { x }).coefficients;
    return { intercept: c[0].estimate, slope: c[1].estimate };
  }, [puzzle, n]); // eslint-disable-line react-hooks/exhaustive-deps

  const decide = (a: 'signal' | 'noise') => {
    setAnswer(a);
    const score = scoreSignal(puzzle, a, extra);
    finish(score, a === puzzle.truth);
  };
  const score = answer ? scoreSignal(puzzle, answer, extra) : 0;

  return (
    <>
      <Row>
        <Badge label={`TIER ${puzzle.tier}`} />
        {tag ? <Badge label={tag} tone="teal" /> : null}
        <SimulatedBadge />
      </Row>
      <Body>{puzzle.context.story} Is there a genuine relationship, or is any pattern just noise?</Body>
      <Card style={{ paddingHorizontal: 8 }}>
        <ScatterPlot x={x} y={y} width={chartW + 16} xLabel={puzzle.context.xLabel} yLabel={puzzle.context.yLabel} fitLine={answer || tested ? fit : undefined} />
        <Muted style={{ paddingHorizontal: 8 }}>n = {n} observations</Muted>
      </Card>

      {(tested || answer) && (
        <Card>
          <H2>Correlation test</H2>
          <StatLine label="Pearson r" value={fmt(stats.r)} />
          <StatLine label="95% CI for r" value={`${fmt(stats.ci.lower)} to ${fmt(stats.ci.upper)}`} />
          <StatLine label="p-value (H₀: no linear correlation)" value={fmtP(stats.p)} />
          {answer && <StatLine label="Spearman rank correlation" value={fmt(stats.spearman)} />}
          <Muted>A small p-value means data this correlated would be unusual if there were truly no linear relationship. It does not measure the size or importance of an effect, and it misses curved patterns.</Muted>
        </Card>
      )}

      {!answer && (
        <>
          <Row>
            {extra < puzzle.maxExtraBatches && <Button title={`+${puzzle.batch} observations (−15)`} variant="secondary" onPress={() => setExtra((e) => e + 1)} style={{ flex: 1 }} />}
            {!tested && <Button title="Run correlation test" variant="secondary" onPress={() => setTested(true)} style={{ flex: 1 }} />}
          </Row>
          <Row>
            <Button title="Signal" onPress={() => decide('signal')} style={{ flex: 1 }} />
            <Button title="Noise" onPress={() => decide('noise')} style={{ flex: 1 }} />
          </Row>
        </>
      )}

      {answer && (
        <>
          <ScoreBanner score={score} title={answer === puzzle.truth ? `Correct — it was ${puzzle.truth}` : `It was ${puzzle.truth}`}>
            <Body>{puzzle.explanation}</Body>
            {answer === puzzle.truth && puzzle.truth === 'signal' && stats.p > 0.05 && <Body>Notice: the test alone was not significant here — your judgement went beyond the p-value.</Body>}
            {puzzle.truth === 'noise' && stats.p < 0.05 && <Body>The test gave p &lt; 0.05 even though there is no real relationship. False positives happen — about 1 in 20 times by chance alone, more with outliers.</Body>}
          </ScoreBanner>
          <Button title={nextLabel} onPress={next} />
        </>
      )}
    </>
  );
}
