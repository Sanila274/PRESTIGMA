import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, Text, useWindowDimensions, View } from 'react-native';
import { ARCADE_MISS, arcadePoints, arcadeRound, BET_WIDTHS, betPoints, classicPoints, duelRound, plotFor, roundTarget, RPlot, verdict } from '@/engine/rsquared';
import { fmt } from '@/engine/stats';
import { useProgress } from '@/storage/ProgressContext';
import { ScatterPlot } from '@/ui/charts';
import { Badge, Body, Button, Card, H1, Mono, Muted, Row, ScoreBanner, Screen, StatLine, styles } from '@/ui/components';
import { Slider } from '@/ui/Slider';
import { colors, radius } from '@/ui/theme';

type Variant = 'classic' | 'arcade' | 'bet' | 'duel';
const VARIANTS: { id: Variant; n: number; title: string; desc: string }[] = [
  { id: 'classic', n: 1, title: 'Classic', desc: '10 plots. Slide to your best guess of R². Closer = more points.' },
  { id: 'arcade', n: 2, title: 'Arcade lives', desc: '3 lives and a ticking clock. Miss by more than 0.15 and you lose a life. Plots get noisier and faster.' },
  { id: 'bet', n: 3, title: 'Bet a range', desc: 'Pick a range, not a number. Narrow and right pays big; miss and you get nothing.' },
  { id: 'duel', n: 4, title: 'Higher or lower', desc: 'Which plot has the higher R²? The gap shrinks every round. One wrong tap ends the run.' },
];
const ROUNDS = 10;
const GAME_TITLE = 'Guess the (√r²)²';

function usePlotWidth() {
  const { width } = useWindowDimensions();
  return Math.min(width, 720) - 32 - 16;
}

export default function RSquaredScreen() {
  const [variant, setVariant] = useState<Variant | null>(null);
  const [session] = useState(() => String(Date.now()));
  const [run, setRun] = useState(0);
  const seed = `${session}-${run}`;
  const start = (v: Variant) => {
    setVariant(v);
    setRun((r) => r + 1);
  };
  const back = () => setVariant(null);

  if (!variant)
    return (
      <Screen>
        <H1>{GAME_TITLE}</H1>
        <Body>How tightly do the points hug a straight line? R² runs from 0 (a shapeless cloud) to 1 (a perfect line). Train your eye.</Body>
        {VARIANTS.map((v) => (
          <Pressable key={v.id} accessibilityRole="button" onPress={() => start(v.id)} style={({ pressed }) => [{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 16, gap: 4, flexDirection: 'row', alignItems: 'center' }, pressed && { opacity: 0.8 }]}>
            <Text style={{ color: colors.accent, fontSize: 28, fontWeight: '900', width: 36 }}>{v.n}</Text>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.h2}>{v.title}</Text>
              <Text style={styles.muted}>{v.desc}</Text>
            </View>
          </Pressable>
        ))}
        <Muted>R² here is the squared correlation of the points shown — the share of the spread in y explained by a straight-line fit.</Muted>
      </Screen>
    );

  const props = { seed, onAgain: () => start(variant), onBack: back };
  if (variant === 'classic') return <Classic key={seed} {...props} />;
  if (variant === 'arcade') return <Arcade key={seed} {...props} />;
  if (variant === 'bet') return <Bet key={seed} {...props} />;
  return <Duel key={seed} {...props} />;
}

type P = { seed: string; onAgain: () => void; onBack: () => void };

function Reveal({ plot, guess, children }: { plot: RPlot; guess?: number; children?: React.ReactNode }) {
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Muted>Actual R²</Muted>
        <Mono style={{ fontSize: 26, color: colors.teal }}>{fmt(plot.r2)}</Mono>
      </Row>
      {guess !== undefined && <StatLine label="Your guess" value={fmt(guess)} />}
      <StatLine label="Correlation r" value={fmt(plot.r)} />
      {children}
    </Card>
  );
}

function End({ title, score, lines, onAgain, onBack }: { title: string; score: number; lines: [string, string][]; onAgain: () => void; onBack: () => void }) {
  return (
    <Screen>
      <ScoreBanner score={Math.min(100, score)} title={title}>
        {lines.map(([l, v]) => (
          <StatLine key={l} label={l} value={v} />
        ))}
      </ScoreBanner>
      <Row>
        <Button title="Play again" onPress={onAgain} style={{ flex: 1 }} />
        <Button title="All modes" variant="secondary" onPress={onBack} style={{ flex: 1 }} />
      </Row>
    </Screen>
  );
}

/* ───────── 1 · Classic ───────── */

function Classic({ seed, onAgain, onBack }: P) {
  const { record } = useProgress();
  const w = usePlotWidth();
  const [round, setRound] = useState(0);
  const [guess, setGuess] = useState(0.5);
  const [locked, setLocked] = useState(false);
  const [scores, setScores] = useState<number[]>([]);
  const [errs, setErrs] = useState<number[]>([]);
  const plot = useMemo(() => plotFor(`${seed}:c:${round}`, roundTarget(seed, round)), [seed, round]);

  if (round >= ROUNDS) {
    const avg = scores.reduce((a, b) => a + b, 0) / ROUNDS;
    return <End title="Classic complete" score={avg} lines={[['Average score', fmt(avg, 0)], ['Average miss', fmt(errs.reduce((a, b) => a + b, 0) / ROUNDS)], ['Best guess (miss)', fmt(Math.min(...errs))]]} onAgain={onAgain} onBack={onBack} />;
  }
  const lock = () => {
    const pts = classicPoints(guess, plot.r2);
    setLocked(true);
    const all = [...scores, pts];
    setScores(all);
    setErrs((e) => [...e, Math.abs(guess - plot.r2)]);
    if (all.length === ROUNDS) record({ mode: 'rsquared', tier: 1, score: all.reduce((a, b) => a + b, 0) / ROUNDS, correct: all.reduce((a, b) => a + b, 0) / ROUNDS >= 70, ref: 'rsq-classic' });
  };
  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Badge label={`ROUND ${round + 1} / ${ROUNDS}`} />
        <Muted>Score {scores.reduce((a, b) => a + b, 0)}</Muted>
      </Row>
      <Card style={{ paddingHorizontal: 0 }}>
        <ScatterPlot x={plot.x} y={plot.y} width={w} fitLine={locked ? plot : undefined} />
      </Card>
      <Slider value={guess} onChange={setGuess} disabled={locked} />
      {!locked ? (
        <Button title="Lock in" onPress={lock} />
      ) : (
        <>
          <Reveal plot={plot} guess={guess}>
            <Text style={[styles.h2, { color: colors.accent }]}>
              {verdict(Math.abs(guess - plot.r2))} · +{scores[scores.length - 1]}
            </Text>
          </Reveal>
          <Button title={round + 1 === ROUNDS ? 'See results' : 'Next plot'} onPress={() => { setRound((r) => r + 1); setLocked(false); setGuess(0.5); }} />
        </>
      )}
    </Screen>
  );
}

/* ───────── 2 · Arcade lives ───────── */

function Arcade({ seed, onAgain, onBack }: P) {
  const { record } = useProgress();
  const w = usePlotWidth();
  const [round, setRound] = useState(0);
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [guess, setGuess] = useState(0.5);
  const [result, setResult] = useState<null | { pts: number; err: number; timeout: boolean }>(null);
  const { plot, seconds } = useMemo(() => arcadeRound(seed, round), [seed, round]);
  const [left, setLeft] = useState(seconds);
  const over = lives <= 0;

  const lock = (timeout: boolean, g = guess) => {
    const err = Math.abs(g - plot.r2);
    const miss = timeout || err > ARCADE_MISS;
    const pts = miss ? 0 : arcadePoints(g, plot.r2, streak);
    setResult({ pts, err, timeout });
    setScore((s) => s + pts);
    if (miss) {
      setStreak(0);
      setLives(lives - 1);
      if (lives - 1 <= 0) record({ mode: 'rsquared', tier: 2, score: Math.min(100, (score + pts) / 10), correct: round >= 8, ref: 'rsq-arcade' });
    } else {
      setStreak((s) => s + 1);
      setBest((b) => Math.max(b, streak + 1));
    }
  };

  // Countdown: a timeout counts as a miss.
  const lockRef = useRef(lock);
  useEffect(() => {
    lockRef.current = lock;
  });
  useEffect(() => {
    if (result || over) return;
    const started = Date.now();
    const h = setInterval(() => {
      const rem = Math.max(0, seconds - (Date.now() - started) / 1000);
      setLeft(rem);
      if (rem === 0) {
        clearInterval(h);
        lockRef.current(true);
      }
    }, 100);
    return () => clearInterval(h);
  }, [result, over, round, seconds]);

  if (over && !result)
    return <End title="Game over" score={score / 10} lines={[['Score', String(score)], ['Plots survived', String(round)], ['Best streak', String(best)]]} onAgain={onAgain} onBack={onBack} />;

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 20, color: colors.bad }}>{'♥'.repeat(Math.max(0, lives))}<Text style={{ color: colors.faint }}>{'♥'.repeat(3 - Math.max(0, lives))}</Text></Text>
        <Mono style={{ fontSize: 18 }}>{score}</Mono>
        <Badge label={streak ? `STREAK ${streak}` : `PLOT ${round + 1}`} tone={streak >= 3 ? 'amber' : 'accent'} />
      </Row>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.surfaceAlt }}>
        <View style={{ width: `${(left / seconds) * 100}%`, height: 6, borderRadius: 3, backgroundColor: left < 4 ? colors.bad : colors.teal }} />
      </View>
      <Card style={{ paddingHorizontal: 0 }}>
        <ScatterPlot x={plot.x} y={plot.y} width={w} fitLine={result ? plot : undefined} />
      </Card>
      <Slider value={guess} onChange={setGuess} disabled={!!result} />
      {!result ? (
        <Button title={`Lock in · ${Math.ceil(left)}s`} onPress={() => lock(false)} />
      ) : (
        <>
          <Reveal plot={plot} guess={result.timeout ? undefined : guess}>
            <Text style={[styles.h2, { color: result.pts ? colors.good : colors.bad }]}>{result.timeout ? 'Too slow! −1 life' : result.pts ? `${verdict(result.err)} · +${result.pts}` : `Missed by ${fmt(result.err)} · −1 life`}</Text>
          </Reveal>
          <Button
            title={lives <= 0 ? 'See score' : 'Next plot'}
            onPress={() => {
              setResult(null);
              if (lives > 0) {
                setRound((r) => r + 1);
                setGuess(0.5);
                setLeft(arcadeRound(seed, round + 1).seconds);
              }
            }}
          />
        </>
      )}
    </Screen>
  );
}

/* ───────── 3 · Bet a range ───────── */

function Bet({ seed, onAgain, onBack }: P) {
  const { record } = useProgress();
  const w = usePlotWidth();
  const [round, setRound] = useState(0);
  const [centre, setCentre] = useState(0.5);
  const [half, setHalf] = useState(0.1);
  const [locked, setLocked] = useState(false);
  const [scores, setScores] = useState<number[]>([]);
  const [hits, setHits] = useState(0);
  const plot = useMemo(() => plotFor(`${seed}:b:${round}`, roundTarget(`${seed}b`, round)), [seed, round]);
  const lo = Math.max(0, centre - half);
  const hi = Math.min(1, centre + half);

  if (round >= ROUNDS) {
    const total = scores.reduce((a, b) => a + b, 0);
    return (
      <End
        title="Bets settled"
        score={total / ROUNDS}
        lines={[
          ['Total winnings', String(total)],
          ['Ranges that contained the truth', `${hits} / ${ROUNDS}`],
          ['Calibration tip', hits >= 9 ? 'Try narrower ranges' : hits <= 5 ? 'Your ranges are too narrow' : 'Nicely balanced'],
        ]}
        onAgain={onAgain}
        onBack={onBack}
      />
    );
  }
  const lock = () => {
    const pts = betPoints(centre, half, plot.r2);
    setLocked(true);
    const all = [...scores, pts];
    setScores(all);
    if (pts > 0) setHits((h) => h + 1);
    if (all.length === ROUNDS) record({ mode: 'rsquared', tier: 3, score: all.reduce((a, b) => a + b, 0) / ROUNDS, correct: all.reduce((a, b) => a + b, 0) / ROUNDS >= 50, ref: 'rsq-bet' });
  };
  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Badge label={`BET ${round + 1} / ${ROUNDS}`} />
        <Muted>Winnings {scores.reduce((a, b) => a + b, 0)}</Muted>
      </Row>
      <Card style={{ paddingHorizontal: 0 }}>
        <ScatterPlot x={plot.x} y={plot.y} width={w} fitLine={locked ? plot : undefined} />
      </Card>
      <Slider value={centre} onChange={setCentre} disabled={locked} band={{ lo, hi }} />
      <Text style={[styles.body, { textAlign: 'center' }]}>
        Your range: <Text style={{ color: colors.amber, fontWeight: '800' }}>{fmt(lo)} – {fmt(hi)}</Text>
      </Text>
      <Row>
        {BET_WIDTHS.map((h) => (
          <Button key={h} title={`±${h}`} variant={half === h ? 'primary' : 'secondary'} onPress={() => setHalf(h)} disabled={locked} style={{ flex: 1, paddingHorizontal: 4 }} />
        ))}
      </Row>
      <Muted style={{ textAlign: 'center' }}>Pays {betPoints(0.5, half, 0.5)} if the true R² lands inside, 0 if not.</Muted>
      {!locked ? (
        <Button title="Place bet" onPress={lock} />
      ) : (
        <>
          <Reveal plot={plot}>
            <Text style={[styles.h2, { color: scores[scores.length - 1] ? colors.good : colors.bad }]}>{scores[scores.length - 1] ? `Inside! +${scores[scores.length - 1]}` : 'Outside your range — 0'}</Text>
          </Reveal>
          <Button title={round + 1 === ROUNDS ? 'Settle up' : 'Next bet'} onPress={() => { setRound((r) => r + 1); setLocked(false); setCentre(0.5); }} />
        </>
      )}
    </Screen>
  );
}

/* ───────── 4 · Higher or lower ───────── */

function Duel({ seed, onAgain, onBack }: P) {
  const { record } = useProgress();
  const { width } = useWindowDimensions();
  const w = Math.min(width, 720) - 32 - 16;
  const [round, setRound] = useState(0);
  const [pick, setPick] = useState<'top' | 'bottom' | null>(null);
  const [dead, setDead] = useState(false);
  const d = useMemo(() => duelRound(seed, round), [seed, round]);
  const correct = d.top.r2 > d.bottom.r2 ? 'top' : 'bottom';

  if (dead && pick === null)
    return <End title="Run over" score={Math.min(100, round * 8)} lines={[['Correct in a row', String(round)], ['Smallest gap you beat', round ? fmt(duelRound(seed, round - 1).gap) : '—']]} onAgain={onAgain} onBack={onBack} />;

  const choose = (p: 'top' | 'bottom') => {
    if (pick) return;
    setPick(p);
    if (p !== correct) {
      setDead(true);
      record({ mode: 'rsquared', tier: 4, score: Math.min(100, round * 8), correct: round >= 8, ref: 'rsq-duel' });
    }
  };
  const panel = (k: 'top' | 'bottom', plot: RPlot) => {
    const shown = pick !== null;
    const border = shown ? (k === correct ? colors.good : k === pick ? colors.bad : colors.border) : colors.border;
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`Plot ${k === 'top' ? 'A' : 'B'}`} onPress={() => choose(k)} style={({ pressed }) => [{ borderWidth: 2, borderColor: border, borderRadius: radius.lg, backgroundColor: colors.surface, paddingVertical: 6 }, pressed && !shown && { opacity: 0.8 }]}>
        <Row style={{ justifyContent: 'space-between', paddingHorizontal: 12 }}>
          <Text style={styles.h2}>{k === 'top' ? 'A' : 'B'}</Text>
          {shown && <Mono style={{ color: k === correct ? colors.good : colors.muted }}>R² = {fmt(plot.r2)}</Mono>}
        </Row>
        <ScatterPlot x={plot.x} y={plot.y} width={w} height={190} fitLine={shown ? plot : undefined} />
      </Pressable>
    );
  };
  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Badge label={`STREAK ${round}`} tone={round >= 5 ? 'amber' : 'accent'} />
        <Muted>Gap ≈ {fmt(d.gap)}</Muted>
      </Row>
      <Body>Tap the plot with the higher R².</Body>
      {panel('top', d.top)}
      {panel('bottom', d.bottom)}
      {pick && (
        <Button
          title={pick === correct ? 'Next pair' : 'See result'}
          onPress={() => {
            if (pick === correct) setRound((r) => r + 1);
            setPick(null);
          }}
        />
      )}
    </Screen>
  );
}

/* ───────── Single round (used by the Daily Gauntlet) ───────── */

const ROUND_POINTS = [110, 80, 50, 30, 18];

export function RSquaredRound({ seed, tier, onFinish, onNext, nextLabel, tag }: { seed: string; tier: number; onFinish: (score: number, correct: boolean) => void; onNext: () => void; nextLabel: string; tag?: string }) {
  const w = usePlotWidth();
  const [guess, setGuess] = useState(0.5);
  const [locked, setLocked] = useState(false);
  const plot = useMemo(() => plotFor(`${seed}:rs`, roundTarget(seed, 0), ROUND_POINTS[Math.max(1, Math.min(5, tier)) - 1]), [seed, tier]);
  const pts = classicPoints(guess, plot.r2);
  return (
    <>
      <Row>
        <Badge label={`TIER ${tier}`} />
        {tag ? <Badge label={tag} tone="teal" /> : null}
      </Row>
      <Body>Guess R² for this scatter plot.</Body>
      <Card style={{ paddingHorizontal: 0 }}>
        <ScatterPlot x={plot.x} y={plot.y} width={w} fitLine={locked ? plot : undefined} />
      </Card>
      <Slider value={guess} onChange={setGuess} disabled={locked} />
      {!locked ? (
        <Button
          title="Lock in"
          onPress={() => {
            setLocked(true);
            onFinish(pts, pts >= 80);
          }}
        />
      ) : (
        <>
          <Reveal plot={plot} guess={guess}>
            <Text style={[styles.h2, { color: colors.accent }]}>
              {verdict(Math.abs(guess - plot.r2))} · {pts}
            </Text>
          </Reveal>
          <Button title={nextLabel} onPress={onNext} />
        </>
      )}
    </>
  );
}
