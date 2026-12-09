/** Reusable analysis blocks built on the stats engine, shared by all cases. */
import {
  chiSquareGoodness,
  chiSquareIndependence,
  correlationTest,
  fmt,
  fmtP,
  fmtPct,
  pairedTTest,
  regression,
  summarize,
  twoProportionTest,
  welchTTest,
  wilsonCI,
} from '../stats';
import type { Block } from './types';

const ci = (lo: number, hi: number, d = 2) => `${fmt(lo, d)} to ${fmt(hi, d)}`;
/** compact interval for table cells */
const cib = (lo: number, hi: number, d = 2) => `[${fmt(lo, d)}, ${fmt(hi, d)}]`;

export function summaryBlock(groups: { label: string; values: number[] }[], digits = 1): Block {
  return {
    type: 'table',
    head: ['Group', 'n', 'Mean', 'Median', 'SD'],
    rows: groups.map((g) => {
      const s = summarize(g.values);
      return [g.label, String(s.n), fmt(s.mean, digits), fmt(s.median, digits), fmt(s.sd, digits)];
    }),
  };
}

export function welchBlocks(labelA: string, a: number[], labelB: string, b: number[], unit = '', digits = 2): Block[] {
  const t = welchTTest(a, b);
  return [
    {
      type: 'stats',
      rows: [
        [`Mean difference (${labelA} − ${labelB})`, `${fmt(t.meanDiff, digits)}${unit}`],
        ['95% confidence interval', `${ci(t.ci.lower, t.ci.upper, digits)}${unit}`],
        ['Welch t (df)', `${fmt(t.t)} (${fmt(t.df, 1)})`],
        ['p-value', fmtP(t.p)],
      ],
    },
  ];
}

export function pairedBlocks(label: string, after: number[], before: number[], unit = '', digits = 2): Block[] {
  const t = pairedTTest(after, before);
  return [
    {
      type: 'stats',
      rows: [
        [`Mean change (${label})`, `${fmt(t.meanDiff, digits)}${unit}`],
        ['95% confidence interval', `${ci(t.ci.lower, t.ci.upper, digits)}${unit}`],
        ['Paired t (df)', `${fmt(t.t)} (${t.df})`],
        ['p-value', fmtP(t.p)],
      ],
    },
  ];
}

export function correlationRows(pairs: { label: string; x: number[]; y: number[] }[]): Block {
  return {
    type: 'table',
    head: ['Pair', 'r', '95% CI', 'p'],
    rows: pairs.map((p) => {
      const c = correlationTest(p.x, p.y);
      return [p.label, fmt(c.r), cib(c.ci.lower, c.ci.upper), fmtP(c.p)];
    }),
  };
}

export function regressionBlocks(y: number[], xs: Record<string, number[]>, digits = 3): Block[] {
  const r = regression(y, xs);
  return [
    {
      type: 'table',
      head: ['Term', 'Estimate', '95% CI', 'p'],
      rows: r.coefficients.map((c) => [c.name, fmt(c.estimate, digits), cib(c.ci.lower, c.ci.upper, digits), fmtP(c.p)]),
    },
    { type: 'stats', rows: [['R²', fmt(r.r2, 3)], ['n', String(r.n)]] },
  ];
}

export function fitLine(y: number[], x: number[]) {
  const c = regression(y, { x }).coefficients;
  return { intercept: c[0].estimate, slope: c[1].estimate };
}

/** Rates with Wilson CIs per group, plus a chi-square test across groups. */
export function proportionBlocks(groups: { label: string; successes: number; n: number }[], successLabel: string): Block[] {
  const rows = groups.map((g) => {
    const w = wilsonCI(g.successes, g.n);
    return [g.label, `${g.successes} / ${g.n}`, fmtPct(g.successes / g.n), `${fmtPct(w.lower)} – ${fmtPct(w.upper)}`];
  });
  const blocks: Block[] = [{ type: 'table', head: ['Group', successLabel, 'Rate', '95% CI'], rows }];
  if (groups.length === 2) {
    const t = twoProportionTest(groups[0].successes, groups[0].n, groups[1].successes, groups[1].n);
    blocks.push({
      type: 'stats',
      rows: [
        [`Difference (${groups[0].label} − ${groups[1].label})`, `${fmt(t.diff * 100, 1)} pts`],
        ['95% CI for difference', `${fmt(t.ci.lower * 100, 1)} to ${fmt(t.ci.upper * 100, 1)} pts`],
        ['z-test p-value', fmtP(t.p)],
      ],
    });
  } else if (groups.length > 2) {
    const c = chiSquareIndependence(groups.map((g) => [g.successes, g.n - g.successes]));
    blocks.push({ type: 'stats', rows: [['χ² (df)', `${fmt(c.chi2)} (${c.df})`], ['p-value', fmtP(c.p)]] });
  }
  return blocks;
}

export function goodnessBlocks(labels: string[], observed: number[], props: number[], expectedLabel = 'Expected'): Block[] {
  const g = chiSquareGoodness(observed, props);
  const total = observed.reduce((a, b) => a + b, 0);
  const exp = g.expected as number[];
  return [
    { type: 'bars', labels, series: [{ label: expectedLabel, values: exp.map((e) => e / total) }, { label: 'Observed', values: observed.map((o) => o / total) }], percent: true },
    { type: 'table', head: ['Category', 'Observed', expectedLabel], rows: labels.map((l, i) => [l, String(observed[i]), fmt(exp[i], 1)]) },
    { type: 'stats', rows: [['χ² goodness of fit (df)', `${fmt(g.chi2)} (${g.df})`], ['p-value', fmtP(g.p)]] },
  ];
}

export function histogram(values: number[], edges: number[]): { labels: string[]; counts: number[] } {
  const counts = new Array(edges.length - 1).fill(0);
  for (const v of values) {
    for (let i = 0; i < edges.length - 1; i++) {
      const last = i === edges.length - 2;
      if (v >= edges[i] && (v < edges[i + 1] || (last && v <= edges[i + 1]))) {
        counts[i]++;
        break;
      }
    }
  }
  return { labels: edges.slice(0, -1).map((e) => String(+e.toFixed(1))), counts };
}
