/**
 * Statistics engine. Pure, deterministic functions; no AI involved.
 * Conventions match SciPy / NumPy defaults so results can be cross-checked:
 *  - variance / sd use the sample (n - 1) denominator
 *  - quantiles use linear interpolation (NumPy "linear", R type 7)
 */
import { chiSquareCdf, normalCdf, normalQuantile, tQuantile, tTwoSidedP } from './distributions';

export function sum(xs: readonly number[]): number {
  let s = 0;
  for (const x of xs) s += x;
  return s;
}

export function mean(xs: readonly number[]): number {
  if (xs.length === 0) return NaN;
  return sum(xs) / xs.length;
}

export function sorted(xs: readonly number[]): number[] {
  return xs.slice().sort((a, b) => a - b);
}

export function quantile(xs: readonly number[], q: number): number {
  if (xs.length === 0) return NaN;
  const s = sorted(xs);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

export function median(xs: readonly number[]): number {
  return quantile(xs, 0.5);
}

export function variance(xs: readonly number[]): number {
  const n = xs.length;
  if (n < 2) return NaN;
  const m = mean(xs);
  let ss = 0;
  for (const x of xs) ss += (x - m) * (x - m);
  return ss / (n - 1);
}

export function sd(xs: readonly number[]): number {
  return Math.sqrt(variance(xs));
}

export function min(xs: readonly number[]): number {
  return Math.min(...xs);
}

export function max(xs: readonly number[]): number {
  return Math.max(...xs);
}

export function iqr(xs: readonly number[]): number {
  return quantile(xs, 0.75) - quantile(xs, 0.25);
}

export function zScores(xs: readonly number[]): number[] {
  const m = mean(xs);
  const s = sd(xs);
  return xs.map((x) => (x - m) / s);
}

/** Tukey fences: values beyond Q1 - k*IQR or Q3 + k*IQR. */
export function iqrFences(xs: readonly number[], k = 1.5): { lower: number; upper: number } {
  const q1 = quantile(xs, 0.25);
  const q3 = quantile(xs, 0.75);
  const r = q3 - q1;
  return { lower: q1 - k * r, upper: q3 + k * r };
}

export interface Summary {
  n: number;
  mean: number;
  median: number;
  sd: number;
  min: number;
  max: number;
  q1: number;
  q3: number;
}

export function summarize(xs: readonly number[]): Summary {
  return {
    n: xs.length,
    mean: mean(xs),
    median: median(xs),
    sd: sd(xs),
    min: min(xs),
    max: max(xs),
    q1: quantile(xs, 0.25),
    q3: quantile(xs, 0.75),
  };
}

export interface Interval {
  lower: number;
  upper: number;
  level: number;
}

/** t-based confidence interval for a mean. */
export function meanCI(xs: readonly number[], level = 0.95): Interval {
  const n = xs.length;
  const m = mean(xs);
  const se = sd(xs) / Math.sqrt(n);
  const t = tQuantile(1 - (1 - level) / 2, n - 1);
  return { lower: m - t * se, upper: m + t * se, level };
}

export function pearson(xs: readonly number[], ys: readonly number[]): number {
  if (xs.length !== ys.length) throw new Error('pearson: length mismatch');
  const mx = mean(xs);
  const my = mean(ys);
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < xs.length; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  return sxy / Math.sqrt(sxx * syy);
}

export interface CorrelationTest {
  r: number;
  n: number;
  t: number;
  df: number;
  p: number;
  ci: Interval;
}

/** Pearson correlation with two-sided t-test (H0: rho = 0) and Fisher-z CI. */
export function correlationTest(xs: readonly number[], ys: readonly number[], level = 0.95): CorrelationTest {
  const n = xs.length;
  const r = pearson(xs, ys);
  const df = n - 2;
  const rc = Math.max(-0.9999999999, Math.min(0.9999999999, r));
  const t = (rc * Math.sqrt(df)) / Math.sqrt(1 - rc * rc);
  const p = tTwoSidedP(t, df);
  const z = Math.atanh(rc);
  const se = 1 / Math.sqrt(n - 3);
  const zc = normalQuantile(1 - (1 - level) / 2);
  return { r, n, t, df, p, ci: { lower: Math.tanh(z - zc * se), upper: Math.tanh(z + zc * se), level } };
}

/** Spearman rank correlation (average ranks for ties). */
export function ranks(xs: readonly number[]): number[] {
  const idx = xs.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0]);
  const r = new Array<number>(xs.length);
  let i = 0;
  while (i < idx.length) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) r[idx[k][1]] = avg;
    i = j + 1;
  }
  return r;
}

export function spearman(xs: readonly number[], ys: readonly number[]): number {
  return pearson(ranks(xs), ranks(ys));
}

export interface WelchTest {
  meanDiff: number;
  t: number;
  df: number;
  p: number;
  ci: Interval;
}

/** Welch's two-sample t-test (unequal variances), difference = mean(a) - mean(b). */
export function welchTTest(a: readonly number[], b: readonly number[], level = 0.95): WelchTest {
  const va = variance(a) / a.length;
  const vb = variance(b) / b.length;
  const diff = mean(a) - mean(b);
  const se = Math.sqrt(va + vb);
  const t = diff / se;
  const df = (va + vb) ** 2 / (va ** 2 / (a.length - 1) + vb ** 2 / (b.length - 1));
  const p = tTwoSidedP(t, df);
  const tc = tQuantile(1 - (1 - level) / 2, df);
  return { meanDiff: diff, t, df, p, ci: { lower: diff - tc * se, upper: diff + tc * se, level } };
}

/* ---------- Linear regression (ordinary least squares) ---------- */

function solveSymmetric(A: number[][]): number[][] {
  // Gauss–Jordan inverse with partial pivoting.
  const n = A.length;
  const M = A.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-14) throw new Error('Singular matrix in regression');
    [M[c], M[p]] = [M[p], M[c]];
    const piv = M[c][c];
    for (let j = 0; j < 2 * n; j++) M[c][j] /= piv;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c];
      if (f === 0) continue;
      for (let j = 0; j < 2 * n; j++) M[r][j] -= f * M[c][j];
    }
  }
  return M.map((row) => row.slice(n));
}

export interface Coefficient {
  name: string;
  estimate: number;
  se: number;
  t: number;
  p: number;
  ci: Interval;
}

export interface RegressionResult {
  coefficients: Coefficient[];
  r2: number;
  adjR2: number;
  n: number;
  df: number;
  residualSE: number;
}

/**
 * OLS regression y ~ intercept + predictors.
 * @param predictors map of name -> values (all same length as y)
 */
export function regression(y: readonly number[], predictors: Record<string, readonly number[]>, level = 0.95): RegressionResult {
  const names = ['(Intercept)', ...Object.keys(predictors)];
  const n = y.length;
  const k = names.length;
  const X = Array.from({ length: n }, (_, i) => [1, ...Object.values(predictors).map((v) => v[i])]);
  const XtX = Array.from({ length: k }, (_, a) =>
    Array.from({ length: k }, (_, b) => {
      let s = 0;
      for (let i = 0; i < n; i++) s += X[i][a] * X[i][b];
      return s;
    }),
  );
  const Xty = Array.from({ length: k }, (_, a) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += X[i][a] * y[i];
    return s;
  });
  const inv = solveSymmetric(XtX);
  const beta = inv.map((row) => row.reduce((s, v, j) => s + v * Xty[j], 0));
  let sse = 0;
  const my = mean(y);
  let sst = 0;
  for (let i = 0; i < n; i++) {
    const fit = X[i].reduce((s, v, j) => s + v * beta[j], 0);
    sse += (y[i] - fit) ** 2;
    sst += (y[i] - my) ** 2;
  }
  const df = n - k;
  const sigma2 = sse / df;
  const tc = tQuantile(1 - (1 - level) / 2, df);
  const coefficients = names.map((name, j) => {
    const se = Math.sqrt(sigma2 * inv[j][j]);
    const t = beta[j] / se;
    return { name, estimate: beta[j], se, t, p: tTwoSidedP(t, df), ci: { lower: beta[j] - tc * se, upper: beta[j] + tc * se, level } };
  });
  const r2 = 1 - sse / sst;
  return { coefficients, r2, adjR2: 1 - ((1 - r2) * (n - 1)) / df, n, df, residualSE: Math.sqrt(sigma2) };
}

/* ---------- Formatting helpers ---------- */

export function fmt(x: number, digits = 2): string {
  if (!Number.isFinite(x)) return '—';
  return x.toFixed(digits);
}

export function fmtP(p: number): string {
  if (!Number.isFinite(p)) return '—';
  if (p < 0.001) return '< 0.001';
  return p.toFixed(3);
}

/* ---------- Paired comparisons ---------- */

export interface PairedTest {
  meanDiff: number;
  sdDiff: number;
  n: number;
  t: number;
  df: number;
  p: number;
  ci: Interval;
}

/** Paired t-test on differences a[i] − b[i]. */
export function pairedTTest(a: readonly number[], b: readonly number[], level = 0.95): PairedTest {
  if (a.length !== b.length) throw new Error('pairedTTest: length mismatch');
  const d = a.map((v, i) => v - b[i]);
  const n = d.length;
  const m = mean(d);
  const s = sd(d);
  const se = s / Math.sqrt(n);
  const t = m / se;
  const df = n - 1;
  const tc = tQuantile(1 - (1 - level) / 2, df);
  return { meanDiff: m, sdDiff: s, n, t, df, p: tTwoSidedP(t, df), ci: { lower: m - tc * se, upper: m + tc * se, level } };
}

/* ---------- Proportions ---------- */

/** Wilson score interval for a proportion. */
export function wilsonCI(successes: number, n: number, level = 0.95): Interval {
  const z = normalQuantile(1 - (1 - level) / 2);
  const p = successes / n;
  const denom = 1 + (z * z) / n;
  const centre = (p + (z * z) / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denom;
  return { lower: centre - half, upper: centre + half, level };
}

export interface TwoProportionTest {
  p1: number;
  p2: number;
  diff: number; // p1 − p2
  z: number;
  p: number;
  ci: Interval; // Wald CI for the difference
}

/** Two-proportion z-test (pooled SE for the test, unpooled SE for the CI). */
export function twoProportionTest(x1: number, n1: number, x2: number, n2: number, level = 0.95): TwoProportionTest {
  const p1 = x1 / n1;
  const p2 = x2 / n2;
  const pool = (x1 + x2) / (n1 + n2);
  const sePool = Math.sqrt(pool * (1 - pool) * (1 / n1 + 1 / n2));
  const z = (p1 - p2) / sePool;
  const p = 2 * (1 - normalCdf(Math.abs(z)));
  const se = Math.sqrt((p1 * (1 - p1)) / n1 + (p2 * (1 - p2)) / n2);
  const zc = normalQuantile(1 - (1 - level) / 2);
  return { p1, p2, diff: p1 - p2, z, p, ci: { lower: p1 - p2 - zc * se, upper: p1 - p2 + zc * se, level } };
}

/* ---------- Chi-square tests ---------- */

export interface ChiSquareResult {
  chi2: number;
  df: number;
  p: number;
  expected: number[] | number[][];
}

/** Pearson chi-square test of independence (no continuity correction). */
export function chiSquareIndependence(table: readonly (readonly number[])[]): ChiSquareResult {
  const rows = table.map((r) => sum(r));
  const cols = table[0].map((_, j) => sum(table.map((r) => r[j])));
  const total = sum(rows);
  let chi2 = 0;
  const expected = table.map((r, i) =>
    r.map((o, j) => {
      const e = (rows[i] * cols[j]) / total;
      chi2 += (o - e) ** 2 / e;
      return e;
    }),
  );
  const df = (table.length - 1) * (table[0].length - 1);
  return { chi2, df, p: 1 - chiSquareCdf(chi2, df), expected };
}

/** Chi-square goodness-of-fit against expected proportions. */
export function chiSquareGoodness(observed: readonly number[], expectedProps: readonly number[]): ChiSquareResult {
  const total = sum(observed);
  const ps = sum(expectedProps);
  const expected = expectedProps.map((p) => (p / ps) * total);
  const chi2 = observed.reduce((s, o, i) => s + (o - expected[i]) ** 2 / expected[i], 0);
  const df = observed.length - 1;
  return { chi2, df, p: 1 - chiSquareCdf(chi2, df), expected };
}

export function fmtPct(x: number, digits = 1): string {
  if (!Number.isFinite(x)) return '—';
  // keep small non-zero rates visible (e.g. 0.04% rather than 0.0%)
  const d = x !== 0 && Math.abs(x) < 0.01 ? Math.max(digits, 2) : digits;
  return `${(x * 100).toFixed(d)}%`;
}
