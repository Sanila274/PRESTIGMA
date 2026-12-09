import { normalQuantile } from '../distributions';
import { Rng } from '../rng';
import { chiSquareGoodness, fmtPct, twoProportionTest } from '../stats';
import { goodnessBlocks, proportionBlocks } from './blocks';
import { CaseDef, once } from './types';

/* ───────────────────────── 009 The Ad That Won on Day Two ───────────────────────── */

const TRUE_A = 0.05;
const TRUE_B = 0.056;

const ad = once(() => {
  // Search seeds deterministically until the scenario the story needs appears:
  // an early lead that looks dramatic, but an overall result that is not conclusive.
  for (let k = 1; k < 500; k++) {
    const rng = new Rng(`case-adtest-${k}`);
    const days = Array.from({ length: 14 }, () => {
      const na = rng.int(270, 330);
      const nb = rng.int(270, 330);
      return { na, xa: rng.binomial(na, TRUE_A), nb, xb: rng.binomial(nb, TRUE_B) };
    });
    const cum = (upto: number) => days.slice(0, upto).reduce((s, d) => ({ na: s.na + d.na, xa: s.xa + d.xa, nb: s.nb + d.nb, xb: s.xb + d.xb }), { na: 0, xa: 0, nb: 0, xb: 0 });
    const d2 = cum(2);
    const all = cum(14);
    const t2 = twoProportionTest(d2.xb, d2.nb, d2.xa, d2.na);
    const tAll = twoProportionTest(all.xb, all.nb, all.xa, all.na);
    if (t2.diff > 0.02 && tAll.p > 0.05 && tAll.diff > 0 && t2.diff > 2 * tAll.diff) return { days, cum, seed: k };
  }
  throw new Error('no adtest scenario found');
});

export const adtestCase: CaseDef = {
  id: 'adtest',
  number: '009',
  title: 'The Ad That Won on Day Two',
  category: 'markets',
  difficulty: 2,
  teaser: 'Marketing wants to switch every customer to the new ad after a stunning first two days.',
  concept: 'A/B testing, noise in small samples and "peeking"',
  brief: [
    'An online shop is testing a new advert (B) against its current one (A). Each visitor is randomly shown one version; a “conversion” is a purchase. The test was planned to run for 14 days.',
    'On day 2 the marketing manager emailed: “B is crushing it — let’s switch everyone now!” The full 14 days of data have now arrived (simulated).',
  ],
  evidence: [
    {
      id: 'email',
      title: 'The day-2 email',
      description: 'What the manager saw.',
      blocks: () => {
        const c = ad().cum(2);
        return [{ type: 'stats', rows: [['Ad A conversion (days 1–2)', fmtPct(c.xa / c.na)], ['Ad B conversion (days 1–2)', fmtPct(c.xb / c.nb)], ['Visitors per ad so far', `${c.na} / ${c.nb}`]] }, { type: 'text', text: '“B is crushing it — let’s switch everyone now!”' }];
      },
    },
    {
      id: 'daily',
      title: 'Daily results',
      description: 'Visitors and purchases per day.',
      blocks: () => [{ type: 'table', head: ['Day', 'A visitors', 'A buys', 'B visitors', 'B buys'], rows: ad().days.map((d, i) => [String(i + 1), String(d.na), String(d.xa), String(d.nb), String(d.xb)]) }],
    },
    {
      id: 'cumulative',
      title: 'Running conversion rate',
      description: 'Cumulative rate after each day.',
      blocks: () => {
        const ser = (k: 'a' | 'b') => Array.from({ length: 14 }, (_, i) => {
          const c = ad().cum(i + 1);
          return 100 * (k === 'a' ? c.xa / c.na : c.xb / c.nb);
        });
        return [{ type: 'line', series: [{ label: 'Ad A (%)', values: ser('a'), color: '#5C6684' }, { label: 'Ad B (%)', values: ser('b') }], xTicks: [{ at: 0, label: 'Day 1' }, { at: 6, label: 'Day 7' }, { at: 13, label: 'Day 14' }], yLabel: 'Conversion %' }];
      },
    },
  ],
  tools: [
    {
      id: 'day2',
      title: 'Test: first two days only',
      description: 'Two-proportion z-test on days 1–2.',
      blocks: () => {
        const c = ad().cum(2);
        return proportionBlocks([{ label: 'B', successes: c.xb, n: c.nb }, { label: 'A', successes: c.xa, n: c.na }], 'Purchases');
      },
    },
    {
      id: 'full',
      title: 'Test: all 14 days',
      description: 'Two-proportion z-test on the full planned test.',
      blocks: () => {
        const c = ad().cum(14);
        return proportionBlocks([{ label: 'B', successes: c.xb, n: c.nb }, { label: 'A', successes: c.xa, n: c.na }], 'Purchases');
      },
    },
    {
      id: 'power',
      title: 'Sample-size calculator',
      description: 'Visitors needed per ad to reliably detect a small lift.',
      blocks: () => {
        const z = normalQuantile(0.975) + normalQuantile(0.8);
        const need = (p1: number, p2: number) => Math.ceil((z * z * (p1 * (1 - p1) + p2 * (1 - p2))) / (p2 - p1) ** 2);
        return [
          { type: 'table', head: ['Lift to detect (from 5.0%)', 'Visitors per ad (80% power, α = 0.05)'], rows: [['to 5.6% (+0.6 pts)', need(0.05, 0.056).toLocaleString()], ['to 6.0% (+1 pt)', need(0.05, 0.06).toLocaleString()], ['to 7.0% (+2 pts)', need(0.05, 0.07).toLocaleString()]] },
          { type: 'stats', rows: [['Visitors per ad in this test', ad().cum(14).na.toLocaleString()]] },
        ];
      },
    },
  ],
  questions: [
    {
      id: 'better',
      prompt: 'After all 14 days, is there convincing evidence that ad B is better?',
      options: [
        { id: 'yes', label: 'Yes — B’s rate is higher.' },
        { id: 'no', label: 'No — the difference is small and the 95% CI includes zero.' },
      ],
      answer: 'no',
      points: 20,
      explain: 'B is slightly ahead, but a difference this size is well within what chance produces with these sample sizes.',
    },
    {
      id: 'day2',
      prompt: 'Why did B look so dominant on day 2?',
      options: [
        { id: 'small', label: 'With few visitors, rates bounce around a lot — early leads are often noise.' },
        { id: 'fade', label: 'People got bored of ad B over time.' },
        { id: 'weekend', label: 'Day 2 was a weekend.' },
      ],
      answer: 'small',
      points: 15,
      explain: 'The running rates swing wildly early on and settle as data accumulate.',
    },
    {
      id: 'same',
      prompt: 'Does the non-significant result prove the two ads perform the same?',
      options: [
        { id: 'yes', label: 'Yes.' },
        { id: 'no', label: 'No — the test is too small to detect a modest real difference.' },
      ],
      answer: 'no',
      points: 15,
      explain: 'Absence of evidence is not evidence of absence. The sample-size calculator shows far more visitors are needed to detect a 0.6-point lift.',
    },
    {
      id: 'next',
      prompt: 'What should the shop do next?',
      options: [
        { id: 'switch', label: 'Switch everyone to B now.' },
        { id: 'plan', label: 'Run a larger test with the sample size fixed in advance, and don’t stop early when it looks good.' },
        { id: 'stop', label: 'Stop testing ads altogether.' },
      ],
      answer: 'plan',
      points: 15,
      explain: 'Decide the sample size from a power calculation before you start, then analyse once at the end.',
    },
    {
      id: 'peek',
      prompt: 'Checking every day and stopping as soon as p < 0.05 would…',
      options: [
        { id: 'fp', label: 'Increase the chance of declaring a winner that isn’t really better.' },
        { id: 'nothing', label: 'Make no difference.' },
        { id: 'reduce', label: 'Reduce false alarms.' },
      ],
      answer: 'fp',
      points: 10,
      explain: 'Every extra look is another chance for noise to cross the line — “peeking” inflates false positives.',
    },
  ],
  keyItems: ['evidence:email', 'evidence:cumulative', 'tool:day2', 'tool:full', 'tool:power'],
  reveal: `True conversion rates were set to ${fmtPct(TRUE_A)} (A) and ${fmtPct(TRUE_B)} (B): B really is slightly better, but this test was far too small to show it reliably. The day-2 lead was mostly luck.`,
  checks: () => {
    const all = ad().cum(14);
    const d2 = ad().cum(2);
    const t = twoProportionTest(all.xb, all.nb, all.xa, all.na);
    return [
      { label: 'full test not significant, CI spans 0', pass: t.p > 0.05 && t.ci.lower < 0 && t.ci.upper > 0 },
      { label: 'day-2 lead > 2 pts', pass: d2.xb / d2.nb - d2.xa / d2.na > 0.02 },
    ];
  },
};

/* ───────────────────────── 010 The Star Fund Manager ───────────────────────── */

const fund = once(() => {
  const rng = new Rng('case-fund-v1');
  const managers = Array.from({ length: 1000 }, () => Array.from({ length: 9 }, () => rng.next() < 0.5));
  const wins6 = managers.map((m) => m.slice(0, 6).filter(Boolean).length);
  const starIdx = wins6.findIndex((w) => w === 6);
  return { managers, wins6, starIdx };
});
const binom6 = Array.from({ length: 7 }, (_, k) => [1, 6, 15, 20, 15, 6, 1][k] / 64);

export const fundCase: CaseDef = {
  id: 'fund',
  number: '010',
  title: 'The Star Fund Manager',
  category: 'markets',
  difficulty: 2,
  teaser: 'She beat the market six years in a row. Should you hand her your savings?',
  concept: 'Luck among many: survivorship and multiple comparisons',
  brief: [
    'A finance magazine profiles “the investing genius” Mara Quint (fictional), whose fund beat the stock market six years in a row. Its advert asks: “Could you do that by luck?”',
    'You obtain the yearly records of all 1,000 fund managers in the same industry database (simulated), including the three years after the article.',
  ],
  evidence: [
    { id: 'profile', title: 'Magazine profile', description: 'The claim.', blocks: () => [{ type: 'text', text: '“Six straight years of beating the market. That’s not luck — that’s genius.”' }] },
    {
      id: 'industry',
      title: 'Industry track records',
      description: 'How many of the 1,000 managers beat the market in k of 6 years.',
      blocks: () => {
        const counts = Array.from({ length: 7 }, (_, k) => fund().wins6.filter((w) => w === k).length);
        return [{ type: 'bars', labels: ['0', '1', '2', '3', '4', '5', '6'], series: [{ label: 'Managers', values: counts }], yLabel: 'Managers' }];
      },
    },
    {
      id: 'after',
      title: 'What happened next',
      description: 'Years 7–9 for the strong performers.',
      blocks: () => {
        const f = fund();
        const strong = f.managers.filter((_, i) => f.wins6[i] >= 5);
        const star = f.managers[f.starIdx];
        return [
          { type: 'stats', rows: [['Mara Quint, years 7–9', star.slice(6).map((w) => (w ? 'beat' : 'lost')).join(' · ')]] },
          ...proportionBlocks([{ label: 'Managers with 5–6 wins: year 7', successes: strong.filter((m) => m[6]).length, n: strong.length }], 'Beat market'),
        ];
      },
    },
  ],
  tools: [
    {
      id: 'luck',
      title: 'Luck calculator',
      description: 'If every manager were just flipping a coin each year…',
      blocks: () => [
        {
          type: 'stats',
          rows: [
            ['P(6 wins out of 6 by luck)', '(½)⁶ = 1/64 ≈ 1.6%'],
            ['Expected lucky 6-for-6 managers out of 1,000', '1000 ÷ 64 ≈ 15.6'],
            ['Actually observed', String(fund().wins6.filter((w) => w === 6).length)],
          ],
        },
      ],
    },
    {
      id: 'fit',
      title: 'Compare with pure chance',
      description: 'Win counts vs a Binomial(6, ½) model (χ² goodness of fit).',
      blocks: () =>
        goodnessBlocks(
          ['0', '1', '2', '3', '4', '5', '6'],
          Array.from({ length: 7 }, (_, k) => fund().wins6.filter((w) => w === k).length),
          binom6,
          'Pure chance',
        ),
    },
  ],
  questions: [
    {
      id: 'expected',
      prompt: 'Among 1,000 managers with no skill at all, how many would you expect to beat the market 6 years running?',
      options: [
        { id: '0', label: 'About 0' },
        { id: '2', label: 'About 2' },
        { id: '16', label: 'About 16' },
        { id: '500', label: 'About 500' },
      ],
      answer: '16',
      points: 20,
      explain: '1,000 × (½)⁶ ≈ 15.6 — and that’s roughly what the database shows.',
    },
    {
      id: 'skill',
      prompt: 'Is Quint’s record good evidence of skill?',
      options: [
        { id: 'yes', label: 'Yes — six years is too long to be luck.' },
        { id: 'no', label: 'No — with so many managers, some long streaks are expected by chance.' },
      ],
      answer: 'no',
      points: 20,
      explain: 'Her streak is unusual for one person but expected somewhere among 1,000.',
    },
    {
      id: 'fits',
      prompt: 'How well does the industry’s win distribution match pure chance?',
      options: [
        { id: 'fits', label: 'It is consistent with chance.' },
        { id: 'skill', label: 'Far more top performers than chance predicts.' },
      ],
      answer: 'fits',
      points: 10,
      explain: 'The goodness-of-fit test finds no evidence of departure from coin-flipping.',
    },
    {
      id: 'next',
      prompt: 'In year 7, the managers who won 5–6 of the first 6 years beat the market…',
      options: [
        { id: 'most', label: 'Almost always' },
        { id: 'half', label: 'About half the time' },
        { id: 'never', label: 'Almost never' },
      ],
      answer: 'half',
      points: 15,
      explain: 'Past luck doesn’t predict future luck — the strong performers regressed to 50%.',
    },
    {
      id: 'name',
      prompt: 'Which idea best describes the magazine’s mistake?',
      options: [
        { id: 'many', label: 'Looking only at the winners among many attempts (survivorship / multiple comparisons).' },
        { id: 'insider', label: 'Insider trading.' },
        { id: 'momentum', label: 'Market momentum.' },
      ],
      answer: 'many',
      points: 10,
      explain: 'Profiling the most extreme performer out of many guarantees an impressive-looking story.',
    },
  ],
  keyItems: ['evidence:profile', 'evidence:industry', 'evidence:after', 'tool:luck', 'tool:fit'],
  reveal: 'Every one of the 1,000 simulated managers had exactly a 50% chance of beating the market each year, independently. Nobody had any skill — including Mara Quint.',
  checks: () => {
    const f = fund();
    const six = f.wins6.filter((w) => w === 6).length;
    const strong = f.managers.filter((_, i) => f.wins6[i] >= 5);
    const y7 = strong.filter((m) => m[6]).length / strong.length;
    return [
      { label: 'a 6-for-6 star exists', pass: f.starIdx >= 0 },
      { label: 'about 16 six-for-six', pass: six >= 8 && six <= 26 },
      { label: 'win counts fit binomial', pass: chiSquareGoodness(Array.from({ length: 7 }, (_, k) => f.wins6.filter((w) => w === k).length), binom6).p > 0.05 },
      { label: 'strong performers ~50% in year 7', pass: y7 > 0.38 && y7 < 0.62 },
    ];
  },
};

export const marketCases = [adtestCase, fundCase];
