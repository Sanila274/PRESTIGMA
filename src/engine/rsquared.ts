/**
 * Guess the (√r²)² — estimate R² from a scatter plot.
 * The answer is always the R² of the points actually shown (computed by the
 * stats engine), not the value used to generate them.
 */
import { Rng } from './rng';
import { pearson, regression } from './stats';

export interface RPlot {
  x: number[];
  y: number[];
  r: number;
  r2: number;
  slope: number;
  intercept: number;
}

/** Points with a target population R² (random sign, size and scale). */
export function makePlot(rng: Rng, targetR2: number, n?: number): RPlot {
  const size = n ?? rng.int(25, 120);
  const rho = Math.sqrt(Math.max(0, Math.min(0.999, targetR2))) * (rng.bool() ? 1 : -1);
  const sx = rng.pick([1, 5, 12, 40]);
  const sy = rng.pick([1, 3, 10, 25]);
  const mx = rng.int(0, 100);
  const my = rng.int(0, 100);
  const x: number[] = [];
  const y: number[] = [];
  for (let i = 0; i < size; i++) {
    const a = rng.normal();
    const b = rho * a + Math.sqrt(1 - rho * rho) * rng.normal();
    x.push(+(mx + sx * a).toFixed(3));
    y.push(+(my + sy * b).toFixed(3));
  }
  const r = pearson(x, y);
  const c = regression(y, { x }).coefficients;
  return { x, y, r, r2: r * r, slope: c[1].estimate, intercept: c[0].estimate };
}

export function plotFor(seed: string, targetR2: number, n?: number): RPlot {
  return makePlot(new Rng(seed), targetR2, n);
}

/** Classic / bet rounds: targets spread over the full range. */
export function roundTarget(seed: string, round: number): number {
  const rng = new Rng(`${seed}:target:${round}`);
  return rng.next();
}

/** Arcade: later rounds use fewer points (noisier-looking) and a shorter clock. */
export function arcadeRound(seed: string, round: number) {
  const rng = new Rng(`${seed}:arcade:${round}`);
  const n = Math.max(15, 120 - round * 8);
  const seconds = Math.max(6, 20 - round);
  return { plot: makePlot(rng, rng.next(), n), seconds };
}

/** Higher or lower: two plots whose R² differ by a shrinking gap. */
export function duelRound(seed: string, round: number) {
  const rng = new Rng(`${seed}:duel:${round}`);
  const gap = Math.max(0.03, 0.4 * 0.82 ** round);
  for (let k = 0; k < 200; k++) {
    const base = rng.next() * (1 - gap);
    const a = makePlot(rng, base);
    const b = makePlot(rng, base + gap + rng.next() * 0.05);
    if (Math.abs(a.r2 - b.r2) >= gap * 0.8) return rng.bool() ? { top: a, bottom: b, gap } : { top: b, bottom: a, gap };
  }
  throw new Error('duel generation failed');
}

/* ---------- Scoring ---------- */

/** Classic: 100 for exact, 0 once off by 0.25 or more. */
export function classicPoints(guess: number, truth: number): number {
  return Math.max(0, Math.round(100 * (1 - Math.abs(guess - truth) / 0.25)));
}

export const ARCADE_MISS = 0.15;
export function arcadePoints(guess: number, truth: number, streak: number): number {
  const err = Math.abs(guess - truth);
  if (err > ARCADE_MISS) return 0;
  return Math.round(100 * (1 - err / ARCADE_MISS)) + 10 * Math.min(streak, 10);
}

export const BET_WIDTHS = [0.02, 0.05, 0.1, 0.2];
/** Range bet: centre ± half-width. Narrow and right pays most; a miss pays nothing. */
export function betPoints(centre: number, half: number, truth: number): number {
  const lo = Math.max(0, centre - half);
  const hi = Math.min(1, centre + half);
  if (truth < lo || truth > hi) return 0;
  return Math.round(100 * (1 - 2 * half) ** 2);
}

export function verdict(err: number): string {
  if (err <= 0.02) return 'Bullseye!';
  if (err <= 0.05) return 'Very close';
  if (err <= 0.1) return 'Close';
  if (err <= 0.2) return 'In the neighbourhood';
  return 'Way off';
}
