/**
 * Signal or Noise — Find the anomaly.
 * A sensor-style series with 0–2 injected anomalies (known to the engine).
 * Teaches z-scores and IQR fences, and that "flagged" does not mean "error".
 */
import { Rng } from './rng';
import { iqrFences, mean, sd, zScores } from './stats';

export interface AnomalyPuzzle {
  kind: 'anomaly';
  id: string;
  tier: number;
  values: number[];
  anomalies: number[]; // indices that were injected
  heavyTailed: boolean;
  label: string;
  explanation: string;
}

const LABELS = ['Daily server response time (ms)', 'Hourly water-meter reading (L)', 'Lab thermometer (°C)', 'Factory part weight (g)', 'Daily step count (hundreds)'];

export function generateAnomaly(tier: number, seed: string): AnomalyPuzzle {
  const t = Math.max(1, Math.min(5, Math.round(tier)));
  const rng = new Rng(`ano:${seed}:${t}`);
  const n = 30;
  const heavyTailed = t >= 4 && rng.bool(0.5);
  const base = rng.int(40, 120);
  const spread = base * 0.06;
  const values: number[] = [];
  for (let i = 0; i < n; i++) {
    let e = rng.normal();
    if (heavyTailed) {
      // Student t with 4 df (heavier tails than normal), scaled to unit-ish spread.
      const chi = rng.normal() ** 2 + rng.normal() ** 2 + rng.normal() ** 2 + rng.normal() ** 2;
      e = (rng.normal() / Math.sqrt(chi / 4)) * 0.7;
    }
    values.push(base + spread * e);
  }
  // Number of anomalies: tier 1–2 always 1; higher tiers 0–2.
  const count = t <= 2 ? 1 : rng.pick([0, 1, 1, 2]);
  const magnitude = [6, 5, 4.5, 4, 3.5][t - 1];
  const anomalies: number[] = [];
  while (anomalies.length < count) {
    const i = rng.int(2, n - 3);
    if (anomalies.includes(i)) continue;
    anomalies.push(i);
    values[i] = base + (rng.bool() ? 1 : -1) * spread * (magnitude + rng.next());
  }
  anomalies.sort((a, b) => a - b);
  const rounded = values.map((v) => +v.toFixed(1));

  const explanation =
    count === 0
      ? 'No anomalies were injected. Any point that looked unusual was ordinary variation' + (heavyTailed ? ' — this process has heavy tails, so large deviations happen naturally.' : '.')
      : `${count} reading${count > 1 ? 's were' : ' was'} injected as anomalous.` + (heavyTailed ? ' The background process is heavy-tailed, so some genuine readings also sit far from the centre — being unusual is not the same as being an error.' : '');

  return { kind: 'anomaly', id: `ano-${t}-${seed}`, tier: t, values: rounded, anomalies, heavyTailed, label: rng.pick(LABELS), explanation };
}

export interface AnomalyDiagnostics {
  mean: number;
  sd: number;
  z: number[];
  fences: { lower: number; upper: number };
  zFlags: number[]; // |z| > 3
  iqrFlags: number[];
}

export function diagnoseAnomaly(values: number[]): AnomalyDiagnostics {
  const z = zScores(values);
  const fences = iqrFences(values);
  return {
    mean: mean(values),
    sd: sd(values),
    z,
    fences,
    zFlags: z.map((v, i) => (Math.abs(v) > 3 ? i : -1)).filter((i) => i >= 0),
    iqrFlags: values.map((v, i) => (v < fences.lower || v > fences.upper ? i : -1)).filter((i) => i >= 0),
  };
}

/** F1-style score: rewards finding injected anomalies and penalises false alarms. */
export function scoreAnomaly(p: AnomalyPuzzle, selected: number[]): number {
  const truth = new Set(p.anomalies);
  if (truth.size === 0) return selected.length === 0 ? 100 : Math.max(0, 100 - 50 * selected.length);
  const tp = selected.filter((i) => truth.has(i)).length;
  if (tp === 0) return 0;
  const precision = tp / selected.length;
  const recall = tp / truth.size;
  return Math.round((100 * 2 * precision * recall) / (precision + recall));
}
