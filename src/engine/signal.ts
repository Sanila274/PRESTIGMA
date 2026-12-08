/**
 * Signal or Noise — scatter-plot judgement.
 * The generating process is known, so the "truth" is the process, not the
 * p-value. That lets the game show honestly when a test misleads
 * (e.g. small samples, outliers, curved relationships).
 */
import { Rng } from './rng';
import { correlationTest, CorrelationTest, spearman } from './stats';

export type SignalScenario = 'linear' | 'none' | 'weak' | 'nonlinear' | 'outlier-driven';

export interface SignalPuzzle {
  kind: 'signal';
  id: string;
  tier: number;
  scenario: SignalScenario;
  truth: 'signal' | 'noise';
  /** Full pool; the player sees the first `initialN` and may request more in batches. */
  x: number[];
  y: number[];
  initialN: number;
  batch: number;
  maxExtraBatches: number;
  context: { xLabel: string; yLabel: string; story: string };
  explanation: string;
}

const CONTEXTS = [
  { xLabel: 'Hours of sleep', yLabel: 'Reaction score', story: 'A small study recorded sleep and reaction-test scores.' },
  { xLabel: 'Daily temperature', yLabel: 'Ice-cream sales', story: 'A kiosk logged temperature and sales.' },
  { xLabel: 'Practice minutes', yLabel: 'Puzzle score', story: 'Players logged practice time and puzzle results.' },
  { xLabel: 'Shoe size', yLabel: 'Exam score', story: 'Someone collected shoe sizes and exam scores from adults.' },
  { xLabel: 'Fertiliser (g)', yLabel: 'Plant height (cm)', story: 'A greenhouse experiment varied fertiliser.' },
  { xLabel: 'Coffee cups', yLabel: 'Typing speed', story: 'Office workers reported coffee intake and typing speed.' },
];

function scenarioFor(tier: number, rng: Rng): SignalScenario {
  const pools: Record<number, SignalScenario[]> = {
    1: ['linear', 'none'],
    2: ['linear', 'none', 'weak'],
    3: ['weak', 'none', 'nonlinear', 'linear'],
    4: ['weak', 'none', 'nonlinear', 'outlier-driven'],
    5: ['weak', 'none', 'nonlinear', 'outlier-driven'],
  };
  return rng.pick(pools[tier]);
}

export function generateSignal(tier: number, seed: string): SignalPuzzle {
  const t = Math.max(1, Math.min(5, Math.round(tier)));
  const rng = new Rng(`sig:${seed}:${t}`);
  const scenario = scenarioFor(t, rng);
  const ctx = rng.pick(CONTEXTS);
  const initialN = [40, 30, 25, 20, 15][t - 1];
  const batch = 15;
  const maxExtraBatches = 2;
  const total = initialN + batch * maxExtraBatches;

  const x: number[] = [];
  const y: number[] = [];
  let truth: 'signal' | 'noise' = 'signal';
  let explanation = '';

  for (let i = 0; i < total; i++) {
    const xi = rng.normal();
    const e = rng.normal();
    let yi = e;
    if (scenario === 'linear') yi = 0.75 * xi + Math.sqrt(1 - 0.75 ** 2) * e;
    if (scenario === 'weak') yi = 0.35 * xi + Math.sqrt(1 - 0.35 ** 2) * e;
    if (scenario === 'nonlinear') yi = 0.9 * (xi * xi - 1) + 0.45 * e;
    x.push(xi);
    y.push(yi);
  }

  switch (scenario) {
    case 'linear':
      explanation = 'The data were generated with a genuine linear relationship (true correlation 0.75).';
      break;
    case 'weak':
      explanation = 'A genuine but weak relationship (true correlation 0.35). With few points it is easy to miss — more data increases power.';
      break;
    case 'none':
      truth = 'noise';
      explanation = 'The two variables were generated independently: any visible trend is chance.';
      break;
    case 'nonlinear':
      explanation = 'A real U-shaped relationship. Pearson correlation measures straight-line association, so it can be near zero even though y clearly depends on x.';
      break;
    case 'outlier-driven': {
      truth = 'noise';
      // Inject one extreme point inside the initially visible set.
      const k = rng.int(0, initialN - 1);
      x[k] = 4.2 + rng.next();
      y[k] = 4.0 + rng.next();
      explanation = 'The variables are independent, but one extreme point creates an apparent correlation. Check whether the result survives without it (Spearman rank correlation is less sensitive).';
      break;
    }
  }

  // Rescale to friendly units for the context labels.
  const sx = x.map((v) => +(50 + 12 * v).toFixed(1));
  const sy = y.map((v) => +(60 + 10 * v).toFixed(1));

  return { kind: 'signal', id: `sig-${t}-${seed}`, tier: t, scenario, truth, x: sx, y: sy, initialN, batch, maxExtraBatches, context: ctx, explanation };
}

export interface SignalAnalysis extends CorrelationTest {
  spearman: number;
}

export function analyseSignal(x: number[], y: number[]): SignalAnalysis {
  return { ...correlationTest(x, y), spearman: spearman(x, y) };
}

/** 100 for a correct call, −15 for each extra batch requested; 0 if wrong. */
export function scoreSignal(p: SignalPuzzle, answer: 'signal' | 'noise', extraBatches: number): number {
  if (answer !== p.truth) return 0;
  return Math.max(40, 100 - 15 * extraBatches);
}
