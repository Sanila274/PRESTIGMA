import { Rng } from '../rng';
import { chiSquareGoodness, fmt, mean, pairedTTest, regression, sd, welchTTest } from '../stats';
import { correlationRows, fitLine, goodnessBlocks, histogram, pairedBlocks, regressionBlocks, summaryBlock, welchBlocks } from './blocks';
import { CaseDef, once, yesNo } from './types';

/* ───────────────────────── 014 The Pea Plant Puzzle ───────────────────────── */

const peas = once(() => {
  const rng = new Rng('case-peas-v1');
  const g1 = rng.binomial(556, 0.75);
  const g2 = rng.binomial(480, 0.5);
  return { g1: [g1, 556 - g1], g2: [g2, 480 - g2] };
});

export const peasCase: CaseDef = {
  id: 'peas',
  number: '014',
  title: 'The Pea Plant Puzzle',
  category: 'biology',
  difficulty: 1,
  teaser: 'Two greenhouses ran the "same" genetic cross. Their flowers disagree.',
  concept: 'Mendelian ratios and χ² goodness of fit',
  brief: [
    'A plant-genetics lab crossed purple-flowered pea plants that should both carry one purple (dominant, A) and one white (recessive, a) allele: Aa × Aa. Mendel’s laws predict 3 purple : 1 white offspring.',
    'The cross was grown in two greenhouses. You have the flower counts (simulated).',
  ],
  evidence: [
    { id: 'notes', title: 'Breeder’s notes', description: 'The intended cross.', blocks: () => [{ type: 'text', text: 'Both greenhouses: parent 1 = purple (Aa), parent 2 = purple (Aa). Seed packets labelled by a summer intern.' }, { type: 'table', head: ['', 'A', 'a'], rows: [['A', 'AA (purple)', 'Aa (purple)'], ['a', 'Aa (purple)', 'aa (white)']] }] },
    {
      id: 'counts',
      title: 'Flower counts',
      description: 'Offspring in each greenhouse.',
      blocks: () => [{ type: 'table', head: ['Greenhouse', 'Purple', 'White', 'Purple share'], rows: [['1', String(peas().g1[0]), String(peas().g1[1]), `${fmt((100 * peas().g1[0]) / 556, 1)}%`], ['2', String(peas().g2[0]), String(peas().g2[1]), `${fmt((100 * peas().g2[0]) / 480, 1)}%`]] }],
    },
  ],
  tools: [
    { id: 'g1', title: 'Greenhouse 1 vs 3 : 1', description: 'χ² goodness of fit.', blocks: () => goodnessBlocks(['Purple', 'White'], peas().g1, [3, 1], 'Expected 3:1') },
    { id: 'g2', title: 'Greenhouse 2 vs 3 : 1', description: 'χ² goodness of fit.', blocks: () => goodnessBlocks(['Purple', 'White'], peas().g2, [3, 1], 'Expected 3:1') },
    { id: 'g2b', title: 'Greenhouse 2 vs 1 : 1', description: 'χ² goodness of fit to an Aa × aa cross.', blocks: () => goodnessBlocks(['Purple', 'White'], peas().g2, [1, 1], 'Expected 1:1') },
  ],
  questions: [
    { id: 'g1', prompt: 'Is greenhouse 1 consistent with the 3 : 1 prediction?', options: yesNo('Yes', 'No'), answer: 'yes', points: 15, explain: 'Its counts are close to 3 : 1 and the test finds no significant departure.' },
    { id: 'g2', prompt: 'Is greenhouse 2 consistent with 3 : 1?', options: yesNo('Yes', 'No'), answer: 'no', points: 20, explain: 'Far too many white flowers — the departure is overwhelming.' },
    {
      id: 'why',
      prompt: 'What most likely happened in greenhouse 2?',
      options: [
        { id: 'testcross', label: 'One parent was actually white (aa) — a labelling mix-up — giving a 1 : 1 test cross.' },
        { id: 'mutation', label: 'A burst of mutations.' },
        { id: 'chance', label: 'Just chance.' },
      ],
      answer: 'testcross',
      points: 25,
      explain: 'Greenhouse 2 fits 1 : 1 almost perfectly — exactly what Aa × aa produces.',
    },
    {
      id: 'prove',
      prompt: 'Does greenhouse 1’s non-significant test prove Mendel’s 3 : 1 model is true?',
      options: yesNo('Yes', 'No — it shows the data are consistent with it'),
      answer: 'no',
      points: 10,
      explain: 'A non-significant goodness-of-fit test means no evidence against the model, not proof of it.',
    },
  ],
  keyItems: ['evidence:notes', 'evidence:counts', 'tool:g1', 'tool:g2', 'tool:g2b'],
  reveal: 'Greenhouse 1 offspring were purple with probability 0.75 (Aa × Aa). Greenhouse 2 was simulated as Aa × aa: purple with probability 0.5.',
  inspiredBy: 'Gregor Mendel’s pea experiments (1856–1863).',
  checks: () => [
    { label: 'G1 fits 3:1', pass: chiSquareGoodness(peas().g1, [3, 1]).p > 0.05 },
    { label: 'G2 rejects 3:1', pass: chiSquareGoodness(peas().g2, [3, 1]).p < 0.001 },
    { label: 'G2 fits 1:1', pass: chiSquareGoodness(peas().g2, [1, 1]).p > 0.05 },
  ],
};

/* ───────────────────────── 015 The Drought Finches ───────────────────────── */

const finch = once(() => {
  const rng = new Rng('case-finches-v1');
  const before = Array.from({ length: 800 }, () => +rng.normal(9.2, 0.9).toFixed(2));
  const survived = before.map((d) => rng.next() < 1 / (1 + Math.exp(-(-1.5 + 1.3 * (d - 9.2)))));
  const surv = before.filter((_, i) => survived[i]);
  const died = before.filter((_, i) => !survived[i]);
  const offspring = Array.from({ length: 300 }, () => {
    const mid = (rng.pick(surv) + rng.pick(surv)) / 2;
    return +(9.2 + 0.7 * (mid - 9.2) + rng.normal(0, 0.7)).toFixed(2);
  });
  return { before, surv, died, offspring };
});

export const finchCase: CaseDef = {
  id: 'finches',
  number: '015',
  title: 'The Drought Finches',
  category: 'biology',
  difficulty: 2,
  teaser: 'A drought killed most of an island’s finches. The survivors looked different.',
  concept: 'Natural selection and heritability, measured',
  brief: [
    'Biologists measure every finch on a small island each year. Then a severe drought struck: small, soft seeds ran out, leaving mainly large, hard seeds. Most birds died.',
    'You have beak depths (mm) for all 800 birds before the drought, which ones survived, and their offspring the following year (simulated).',
  ],
  evidence: [
    { id: 'field', title: 'Field notes', description: 'What happened on the island.', blocks: () => [{ type: 'text', text: 'Drought year: rainfall 90% below normal. Small seeds exhausted by mid-season. Remaining food: large, hard seeds that need a strong, deep beak to crack.' }] },
    {
      id: 'beaks',
      title: 'Beak depths: survivors vs. non-survivors',
      description: 'Distribution of beak depth before the drought.',
      blocks: () => {
        const edges = [6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11, 11.5, 12];
        return [
          { type: 'bars', labels: edges.slice(0, -1).map(String), series: [{ label: 'Died', values: histogram(finch().died, edges).counts, color: '#5C6684' }, { label: 'Survived', values: histogram(finch().surv, edges).counts }], yLabel: 'Birds' },
          { type: 'stats', rows: [['Birds before drought', '800'], ['Survivors', String(finch().surv.length)]] },
        ];
      },
    },
    { id: 'offspring', title: 'Next generation', description: 'Beak depths of chicks hatched after the drought.', blocks: () => [summaryBlock([{ label: 'Population before drought', values: finch().before }, { label: 'Offspring of survivors', values: finch().offspring }], 2)] },
  ],
  tools: [
    { id: 'selection', title: 'Survivors vs non-survivors', description: 'Welch t-test on beak depth.', blocks: () => welchBlocks('survived', finch().surv, 'died', finch().died, ' mm') },
    { id: 'response', title: 'Offspring vs pre-drought population', description: 'Welch t-test on beak depth.', blocks: () => welchBlocks('offspring', finch().offspring, 'before', finch().before, ' mm') },
    {
      id: 'breeder',
      title: 'Selection vs response',
      description: 'How much of the survivors’ difference was passed on?',
      blocks: () => {
        const S = mean(finch().surv) - mean(finch().before);
        const R = mean(finch().offspring) - mean(finch().before);
        return [{ type: 'stats', rows: [['Selection differential S (survivors − population)', `${fmt(S)} mm`], ['Response R (offspring − population)', `${fmt(R)} mm`], ['Realised heritability R ÷ S', fmt(R / S)]] }, { type: 'note', text: 'The breeder’s equation: R = h² × S.' }];
      },
    },
  ],
  questions: [
    { id: 'differ', prompt: 'Did survivors have deeper beaks than birds that died?', options: yesNo('Yes', 'No'), answer: 'yes', points: 15, explain: 'Survivors’ beaks were clearly deeper on average.' },
    {
      id: 'why',
      prompt: 'Best explanation?',
      options: [
        { id: 'selection', label: 'Natural selection: deeper beaks could crack the hard seeds, so those birds survived.' },
        { id: 'growth', label: 'Beaks grew deeper during the drought.' },
        { id: 'chance', label: 'Chance — who died was random.' },
      ],
      answer: 'selection',
      points: 25,
      explain: 'Measurements were taken before the drought, so the beaks didn’t change — the population did.',
    },
    { id: 'offspring', prompt: 'Compared with the pre-drought population, the offspring’s beaks were…', options: [{ id: 'deeper', label: 'Deeper' }, { id: 'same', label: 'The same' }, { id: 'shallower', label: 'Shallower' }], answer: 'deeper', points: 15, explain: 'The next generation shifted toward deeper beaks.' },
    {
      id: 'herit',
      prompt: 'Why is the offspring shift smaller than the survivors’ difference?',
      options: [
        { id: 'partial', label: 'Beak depth is only partly inherited; environment and chance also matter.' },
        { id: 'error', label: 'Measurement error in the chicks.' },
        { id: 'reverse', label: 'Selection reversed.' },
      ],
      answer: 'partial',
      points: 15,
      explain: 'Only the heritable part of the survivors’ advantage passes to offspring (R = h²S).',
    },
  ],
  keyItems: ['evidence:field', 'evidence:beaks', 'evidence:offspring', 'tool:selection', 'tool:response'],
  reveal: 'Each bird’s survival chance rose with beak depth (logistic model). Offspring beak depth = population mean + 0.7 × (mid-parent deviation) + random variation, i.e. heritability 0.7.',
  inspiredBy: 'Peter and Rosemary Grant’s long-term study of Darwin’s finches on Daphne Major, Galápagos (1977 drought).',
  checks: () => {
    const f = finch();
    const sel = welchTTest(f.surv, f.died);
    const resp = welchTTest(f.offspring, f.before);
    return [
      { label: 'survivors deeper', pass: sel.p < 0.001 && sel.meanDiff > 0.2 },
      { label: 'offspring deeper', pass: resp.p < 0.001 && resp.meanDiff > 0 },
      { label: 'response < selection', pass: mean(f.offspring) - mean(f.before) < mean(f.surv) - mean(f.before) },
    ];
  },
};

/* ───────────────────────── 016 The Pendulum Argument ───────────────────────── */

const LENGTHS = [0.2, 0.4, 0.6, 0.8, 1.0, 1.2];
const MASSES = [50, 100, 200, 500];

const pend = once(() => {
  const rng = new Rng('case-pendulum-v1');
  const rows: { L: number; m: number; T: number }[] = [];
  for (const L of LENGTHS) for (const m of MASSES) for (let r = 0; r < 3; r++) rows.push({ L, m, T: +(2 * Math.PI * Math.sqrt(L / 9.81) + rng.normal(0, 0.02)).toFixed(3) });
  return rows;
});
const col = <K extends 'L' | 'm' | 'T'>(k: K) => pend().map((r) => r[k]);

export const pendulumCase: CaseDef = {
  id: 'pendulum',
  number: '016',
  title: 'The Pendulum Argument',
  category: 'physics',
  difficulty: 1,
  teaser: 'Two lab partners disagree: does a heavier pendulum swing more slowly?',
  concept: 'Testing a claim with a controlled experiment and a log–log fit',
  brief: [
    'In a school lab, Priya says a heavier pendulum bob swings more slowly. Tom says only the string length matters. They timed the period (one full swing) for 6 lengths × 4 masses, 3 times each (simulated).',
  ],
  evidence: [
    { id: 'claim', title: 'The argument', description: 'Each partner’s claim.', blocks: () => [{ type: 'text', text: 'Priya: “Heavier things have more inertia, so they must swing slower.”  Tom: “Mass cancels out. Only length and gravity matter.”' }] },
    {
      id: 'sheet',
      title: 'Lab sheet',
      description: 'Mean period (s) for each length and mass.',
      blocks: () => [{ type: 'table', head: ['Length (m)', ...MASSES.map((m) => `${m} g`)], rows: LENGTHS.map((L) => [String(L), ...MASSES.map((m) => fmt(mean(pend().filter((r) => r.L === L && r.m === m).map((r) => r.T)), 3))]) }],
    },
    { id: 'plot', title: 'Period vs length', description: 'All 72 timings.', blocks: () => [{ type: 'scatter', x: col('L'), y: col('T'), xLabel: 'Length (m)', yLabel: 'Period (s)' }] },
  ],
  tools: [
    { id: 'corr', title: 'Correlations', description: 'Period vs mass and vs length.', blocks: () => [correlationRows([{ label: 'Mass ↔ period', x: col('m'), y: col('T') }, { label: 'Length ↔ period', x: col('L'), y: col('T') }]), { type: 'scatter', x: col('m'), y: col('T'), xLabel: 'Mass (g)', yLabel: 'Period (s)' }] },
    { id: 'reg', title: 'Regression: period ~ length + mass', description: 'Each factor holding the other fixed.', blocks: () => regressionBlocks(col('T'), { length: col('L'), mass: col('m') }, 4) },
    {
      id: 'loglog',
      title: 'Log–log fit',
      description: 'log(period) vs log(length): the slope is the power law exponent.',
      blocks: () => {
        const lx = col('L').map(Math.log);
        const ly = col('T').map(Math.log);
        const r = regression(ly, { 'log length': lx });
        const b0 = r.coefficients[0];
        const b1 = r.coefficients[1];
        const g = (b: number) => (2 * Math.PI / Math.exp(b)) ** 2;
        return [
          { type: 'scatter', x: lx, y: ly, xLabel: 'log length', yLabel: 'log period', fit: fitLine(ly, lx) },
          { type: 'stats', rows: [['Slope (exponent)', `${fmt(b1.estimate, 3)} (95% CI ${fmt(b1.ci.lower, 3)} to ${fmt(b1.ci.upper, 3)})`], ['Estimated g from intercept', `${fmt(g(b0.estimate), 2)} m/s² (95% CI ${fmt(g(b0.ci.upper), 2)} to ${fmt(g(b0.ci.lower), 2)})`]] },
          { type: 'note', text: 'Theory: T = 2π√(L/g), so log T = log(2π) − ½ log g + ½ log L.' },
        ];
      },
    },
  ],
  questions: [
    { id: 'mass', prompt: 'Does the mass of the bob affect the period?', options: yesNo('Yes', 'No — no detectable effect'), answer: 'no', points: 20, explain: 'Holding length fixed, mass has no detectable association with period.' },
    {
      id: 'law',
      prompt: 'How does the period depend on length?',
      options: [
        { id: 'linear', label: 'T ∝ L (doubling L doubles T)' },
        { id: 'sqrt', label: 'T ∝ √L (the log–log slope is about ½)' },
        { id: 'square', label: 'T ∝ L²' },
      ],
      answer: 'sqrt',
      points: 25,
      explain: 'The log–log slope is close to 0.5: the period grows with the square root of length.',
    },
    { id: 'g', prompt: 'What value of g do the data imply?', options: [{ id: '4.9', label: 'About 4.9 m/s²' }, { id: '9.8', label: 'About 9.8 m/s²' }, { id: '19.6', label: 'About 19.6 m/s²' }], answer: '9.8', points: 15, explain: 'The intercept of the log–log fit gives g ≈ 9.8 m/s², Earth’s gravity.' },
    { id: 'repeat', prompt: 'Why time each setting three times?', options: [{ id: 'random', label: 'Averaging repeats reduces random timing error.' }, { id: 'bias', label: 'It removes systematic error.' }, { id: 'rules', label: 'It doesn’t help.' }], answer: 'random', points: 10, explain: 'Repeats shrink random error; they cannot remove a consistent bias (e.g. always starting the stopwatch late).' },
  ],
  keyItems: ['evidence:sheet', 'evidence:plot', 'tool:corr', 'tool:reg', 'tool:loglog'],
  reveal: 'Periods were generated from T = 2π√(L / 9.81) plus random timing error (SD 0.02 s). Mass was not used at all.',
  checks: () => {
    const reg = regression(col('T'), { length: col('L'), mass: col('m') });
    const ll = regression(col('T').map(Math.log), { lx: col('L').map(Math.log) });
    const g = (2 * Math.PI / Math.exp(ll.coefficients[0].estimate)) ** 2;
    return [
      { label: 'mass not significant', pass: reg.coefficients[2].p > 0.05 },
      { label: 'log–log slope CI contains 0.5', pass: ll.coefficients[1].ci.lower < 0.5 && ll.coefficients[1].ci.upper > 0.5 },
      { label: 'g ≈ 9.8', pass: g > 9.5 && g < 10.1 },
    ];
  },
};

/* ───────────────────────── 017 The Faulty Thermometer ───────────────────────── */

const thermo = once(() => {
  const rng = new Rng('case-thermo-v1');
  const ref = Array.from({ length: 48 }, (_, i) => +(22 + 3 * Math.sin((2 * Math.PI * i) / 48) + rng.normal(0, 0.3)).toFixed(2));
  return {
    ref,
    A: ref.map((t) => +(t + rng.normal(0, 0.15)).toFixed(2)),
    B: ref.map((t) => +(t + 1.5 + rng.normal(0, 0.15)).toFixed(2)),
    C: ref.map((t) => +(t + rng.normal(0, 0.9)).toFixed(2)),
  };
});

export const thermoCase: CaseDef = {
  id: 'thermometer',
  number: '017',
  title: 'The Faulty Thermometer',
  category: 'physics',
  difficulty: 2,
  teaser: 'Three new sensors, one reference. Which one can you trust?',
  concept: 'Bias vs precision: systematic and random error',
  brief: [
    'A lab bought three cheap digital temperature sensors (A, B, C) and logged them every 30 minutes for a day next to a calibrated reference thermometer (simulated). One technician says “they all seem fine on average”.',
  ],
  evidence: [
    { id: 'ticket', title: 'Maintenance ticket', description: 'The complaint.', blocks: () => [{ type: 'text', text: '“Experiments run with sensor B keep coming out a bit warm. Sensor C readings jump around.”' }] },
    {
      id: 'log',
      title: 'Readings over the day',
      description: 'All three sensors and the reference.',
      blocks: () => [
        {
          type: 'line',
          series: [
            { label: 'Reference', values: thermo().ref, color: '#E8EAF2' },
            { label: 'A', values: thermo().A, color: '#8B7CF6' },
            { label: 'B', values: thermo().B, color: '#F87171' },
            { label: 'C', values: thermo().C, color: '#2DD4BF' },
          ],
          xTicks: [{ at: 0, label: '00:00' }, { at: 24, label: '12:00' }, { at: 47, label: '23:30' }],
          yLabel: '°C',
        },
      ],
    },
  ],
  tools: [
    { id: 'pA', title: 'Sensor A vs reference', description: 'Paired comparison.', blocks: () => pairedBlocks('A − reference', thermo().A, thermo().ref, ' °C') },
    { id: 'pB', title: 'Sensor B vs reference', description: 'Paired comparison.', blocks: () => pairedBlocks('B − reference', thermo().B, thermo().ref, ' °C') },
    { id: 'pC', title: 'Sensor C vs reference', description: 'Paired comparison.', blocks: () => pairedBlocks('C − reference', thermo().C, thermo().ref, ' °C') },
    {
      id: 'errors',
      title: 'Error profile',
      description: 'Average error (bias) and scatter of errors (precision) per sensor.',
      blocks: () => [
        {
          type: 'table',
          head: ['Sensor', 'Mean error (bias)', 'SD of error (scatter)'],
          rows: (['A', 'B', 'C'] as const).map((k) => {
            const e = thermo()[k].map((v, i) => v - thermo().ref[i]);
            return [k, `${fmt(mean(e))} °C`, `${fmt(sd(e))} °C`];
          }),
        },
      ],
    },
  ],
  questions: [
    { id: 'bias', prompt: 'Which sensor has a systematic bias?', options: [{ id: 'A', label: 'A' }, { id: 'B', label: 'B' }, { id: 'C', label: 'C' }], answer: 'B', points: 20, explain: 'B reads about 1.5 °C too warm, consistently.' },
    { id: 'precision', prompt: 'Which sensor is least precise (most random error)?', options: [{ id: 'A', label: 'A' }, { id: 'B', label: 'B' }, { id: 'C', label: 'C' }], answer: 'C', points: 15, explain: 'C is right on average but its individual readings scatter widely.' },
    {
      id: 'average',
      prompt: 'Averaging many readings would…',
      options: [
        { id: 'both', label: 'Fix both B and C' },
        { id: 'c', label: 'Help C, but not B' },
        { id: 'b', label: 'Help B, but not C' },
        { id: 'neither', label: 'Fix neither' },
      ],
      answer: 'c',
      points: 20,
      explain: 'Random errors cancel out when averaged; a constant offset does not.',
    },
    { id: 'fix', prompt: 'How should sensor B be fixed?', options: [{ id: 'calibrate', label: 'Calibrate it: subtract its offset.' }, { id: 'more', label: 'Take more readings.' }, { id: 'nothing', label: 'Leave it.' }], answer: 'calibrate', points: 10, explain: 'Calibration against a reference removes systematic error.' },
    { id: 'tech', prompt: 'Was the technician right that “they all seem fine on average”?', options: yesNo('Yes', 'No'), answer: 'no', points: 5, explain: 'A and C are fine on average, but B is not — and “on average” hides C’s poor precision.' },
  ],
  keyItems: ['evidence:log', 'tool:pA', 'tool:pB', 'tool:pC', 'tool:errors'],
  reveal: 'A = reference + small random noise (SD 0.15 °C). B = reference + 1.5 °C + small noise. C = reference + large noise (SD 0.9 °C).',
  checks: () => {
    const t = thermo();
    const a = pairedTTest(t.A, t.ref);
    const b = pairedTTest(t.B, t.ref);
    const c = pairedTTest(t.C, t.ref);
    return [
      { label: 'B biased ~1.5', pass: b.ci.lower > 1.3 && b.ci.upper < 1.7 },
      { label: 'A unbiased', pass: a.ci.lower < 0 && a.ci.upper > 0 },
      { label: 'C unbiased', pass: c.ci.lower < 0 && c.ci.upper > 0 },
      { label: 'C much noisier', pass: c.sdDiff > 3 * a.sdDiff },
    ];
  },
};

export const scienceCases = [peasCase, finchCase, pendulumCase, thermoCase];
