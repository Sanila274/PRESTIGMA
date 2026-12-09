import fx from './fixtures/stats.json';
import * as D from '../src/engine/distributions';
import * as S from '../src/engine/stats';
import { Rng } from '../src/engine/rng';

const close = (a: number, b: number, tol = 1e-8) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tol * Math.max(1, Math.abs(b)));

describe('descriptive statistics match NumPy/SciPy', () => {
  for (const [name, d] of Object.entries(fx.datasets)) {
    test(name, () => {
      close(S.mean(d.values), d.mean);
      close(S.median(d.values), d.median);
      close(S.sd(d.values), d.sd);
      close(S.quantile(d.values, 0.25), d.q1);
      close(S.quantile(d.values, 0.75), d.q3);
      close(S.quantile(d.values, 0.1), d.q10);
      const ci = S.meanCI(d.values);
      close(ci.lower, d.ci95[0], 1e-7);
      close(ci.upper, d.ci95[1], 1e-7);
    });
  }
});

test('Pearson correlation, p-value, Fisher CI and Spearman', () => {
  const c = fx.pairs.corr;
  const res = S.correlationTest(c.x, c.y);
  close(res.r, c.r);
  close(res.p, c.p, 1e-7);
  close(res.ci.lower, c.ci[0], 1e-7);
  close(res.ci.upper, c.ci[1], 1e-7);
  close(S.spearman(c.x, c.y), c.spearman);
});

test('Welch t-test', () => {
  const w = fx.pairs.welch;
  const res = S.welchTTest(w.a, w.b);
  close(res.t, w.t);
  close(res.df, w.df, 1e-7);
  close(res.p, w.p, 1e-7);
});

test('multiple regression', () => {
  const r = fx.pairs.regression;
  const res = S.regression(r.y, { x: r.x, z: r.z });
  res.coefficients.forEach((c, i) => {
    close(c.estimate, r.beta[i], 1e-7);
    close(c.se, r.se[i], 1e-7);
    close(c.p, r.p[i], 1e-6);
  });
  close(res.r2, r.r2, 1e-9);
});

describe('distributions', () => {
  test('t CDF', () => fx.distributions.tcdf.forEach(([t, df, v]) => close(D.tCdf(t, df), v, 1e-9)));
  test('t quantile', () => fx.distributions.tppf.forEach(([p, df, v]) => close(D.tQuantile(p, df), v, 1e-8)));
  test('normal CDF', () => fx.distributions.ncdf.forEach(([x, v]) => close(D.normalCdf(x), v, 1e-9)));
  test('normal quantile', () => fx.distributions.nppf.forEach(([p, v]) => close(D.normalQuantile(p), v, 1e-8)));
  test('chi-square CDF', () => fx.distributions.chi2cdf.forEach(([x, df, v]) => close(D.chiSquareCdf(x, df), v, 1e-9)));
  test('binomial pmf', () => fx.distributions.binom.forEach(([k, n, p, v]) => close(D.binomialPmf(k, n, p), v, 1e-9)));
  test('log gamma', () => fx.distributions.gammaln.forEach(([x, v]) => close(D.logGamma(x), v, 1e-10)));
  test('incomplete beta', () => fx.distributions.betainc.forEach(([x, a, b, v]) => close(D.incompleteBeta(x, a, b), v, 1e-9)));
});

test('RNG is deterministic per seed and roughly uniform/normal', () => {
  const a = new Rng('seed');
  const b = new Rng('seed');
  for (let i = 0; i < 10; i++) expect(a.next()).toBe(b.next());
  const r = new Rng(42);
  const u = Array.from({ length: 20000 }, () => r.next());
  close(S.mean(u), 0.5, 0.02);
  const n = Array.from({ length: 20000 }, () => r.normal());
  close(S.mean(n), 0, 0.03);
  close(S.sd(n), 1, 0.03);
});

describe('tests added for investigation cases', () => {
  test('paired t-test matches scipy.stats.ttest_rel', () => {
    const f = fx.pairs.paired;
    const r = S.pairedTTest(f.a, f.b);
    close(r.t, f.t);
    close(r.p, f.p, 1e-7);
    close(r.ci.lower, f.ci[0], 1e-7);
    close(r.ci.upper, f.ci[1], 1e-7);
  });
  test('chi-square independence matches chi2_contingency(correction=False)', () => {
    const r = S.chiSquareIndependence(fx.chi2.table);
    close(r.chi2, fx.chi2.chi2);
    close(r.p, fx.chi2.p, 1e-8);
    expect(r.df).toBe(fx.chi2.df);
  });
  test('chi-square goodness of fit matches scipy.stats.chisquare', () => {
    const r = S.chiSquareGoodness(fx.gof.observed, fx.gof.props);
    close(r.chi2, fx.gof.chi2);
    close(r.p, fx.gof.p, 1e-8);
  });
  test('Wilson interval', () => {
    for (const [x, n, ci] of fx.wilson as [number, number, number[]][]) {
      const r = S.wilsonCI(x, n);
      close(r.lower, ci[0], 1e-9);
      close(r.upper, ci[1], 1e-9);
    }
  });
  test('two-proportion z-test equals chi-square on the 2×2 table', () => {
    const r = S.twoProportionTest(60, 1000, 45, 1000);
    const c = S.chiSquareIndependence([
      [60, 940],
      [45, 955],
    ]);
    close(r.z * r.z, c.chi2, 1e-9);
    close(r.p, c.p, 1e-8);
  });
});
