import { CASE_REVEAL, getCase001Data, monthOf } from '../case001';
import { Rng } from '../rng';
import { fmt, fmtPct, mean, pairedTTest, regression, twoProportionTest, welchTTest } from '../stats';
import { correlationRows, fitLine, histogram, pairedBlocks, proportionBlocks, regressionBlocks, summaryBlock, welchBlocks } from './blocks';
import { CaseDef, once, yesNo } from './types';

const VERDICT = [
  { id: 'supported', label: 'Supported' },
  { id: 'not-supported', label: 'Not supported' },
  { id: 'unclear', label: 'Unclear' },
];
const MONTH_TICKS = [
  { at: 0, label: 'Sep' },
  { at: 30, label: 'Oct' },
  { at: 61, label: 'Nov' },
];

/* ───────────────────────── 001 The Unusual Hospital Ward ───────────────────────── */

const ward = () => getCase001Data();
const wcol = (y: 'thisYear' | 'lastYear', k: 'wait' | 'patients' | 'nurses') => ward()[y].map((d) => d[k]);

export const wardCase: CaseDef = {
  id: 'ward',
  number: '001',
  title: 'The Unusual Hospital Ward',
  category: 'medicine',
  difficulty: 2,
  teaser: 'Waiting times are up. Management blames staffing. Are they right?',
  concept: 'Baselines, multiple factors and regression',
  brief: [
    'A hospital department reports that patient waiting times have risen over the last three months (September–November). Management suspects staffing shortages.',
    'Hypotheses: H1 staffing shortages contributed; H2 increased patient volume contributed; H3 seasonal variation explains some of the increase; H4 several factors contributed.',
  ],
  evidence: [
    { id: 'wait', title: 'Waiting-time records', description: 'Daily mean waiting time, Sep–Nov this year.', blocks: () => [{ type: 'line', series: [{ label: 'Wait (min), this year', values: wcol('thisYear', 'wait') }], xTicks: MONTH_TICKS }] },
    { id: 'nurses', title: 'Staffing schedules', description: 'Nurses on shift each day.', blocks: () => [{ type: 'line', series: [{ label: 'Nurses on shift, this year', values: wcol('thisYear', 'nurses') }], xTicks: MONTH_TICKS }] },
    { id: 'patients', title: 'Patient volumes', description: 'Patients seen each day.', blocks: () => [{ type: 'line', series: [{ label: 'Patients per day, this year', values: wcol('thisYear', 'patients') }], xTicks: MONTH_TICKS }] },
    {
      id: 'lastYear',
      title: 'Previous-year records',
      description: 'The same measures for Sep–Nov last year, overlaid on this year.',
      blocks: () =>
        (['wait', 'patients', 'nurses'] as const).map((k) => ({
          type: 'line' as const,
          yLabel: k,
          series: [
            { label: `${k} — last year`, values: wcol('lastYear', k), color: '#5C6684' },
            { label: `${k} — this year`, values: wcol('thisYear', k) },
          ],
          xTicks: MONTH_TICKS,
        })),
    },
  ],
  tools: [
    {
      id: 'summary',
      title: 'Mean, median & spread by month',
      description: 'Typical values and variability for each month, both years.',
      blocks: () =>
        (['wait', 'patients', 'nurses'] as const).flatMap((k) => [
          { type: 'text' as const, text: k === 'wait' ? 'Waiting time (min)' : k === 'patients' ? 'Patients per day' : 'Nurses on shift' },
          summaryBlock((['lastYear', 'thisYear'] as const).flatMap((y) => ['Sep', 'Oct', 'Nov'].map((m) => ({ label: `${y === 'thisYear' ? 'This' : 'Last'} · ${m}`, values: ward()[y].filter((d) => monthOf(d.day) === m).map((d) => d[k]) })))),
        ]),
    },
    {
      id: 'compare',
      title: 'Compare years (t-test)',
      description: 'This year vs last year, Sep–Nov, for each measure.',
      blocks: () => [
        { type: 'text', text: 'Waiting time (min)' },
        ...welchBlocks('this year', wcol('thisYear', 'wait'), 'last year', wcol('lastYear', 'wait'), ' min'),
        { type: 'text', text: 'Patients per day' },
        ...welchBlocks('this year', wcol('thisYear', 'patients'), 'last year', wcol('lastYear', 'patients')),
        { type: 'text', text: 'Nurses on shift' },
        ...welchBlocks('this year', wcol('thisYear', 'nurses'), 'last year', wcol('lastYear', 'nurses')),
        { type: 'note', text: 'Daily values are treated as independent — a simplification, as neighbouring days can be correlated.' },
      ],
    },
    {
      id: 'correlation',
      title: 'Correlation',
      description: 'Association of patients and nurses with waiting time (this year).',
      blocks: () => [
        correlationRows([
          { label: 'Patients ↔ wait', x: wcol('thisYear', 'patients'), y: wcol('thisYear', 'wait') },
          { label: 'Nurses ↔ wait', x: wcol('thisYear', 'nurses'), y: wcol('thisYear', 'wait') },
        ]),
        { type: 'scatter', x: wcol('thisYear', 'patients'), y: wcol('thisYear', 'wait'), xLabel: 'Patients per day', yLabel: 'Wait (min)', fit: fitLine(wcol('thisYear', 'wait'), wcol('thisYear', 'patients')) },
      ],
    },
    {
      id: 'regression',
      title: 'Regression',
      description: 'wait ~ patients + nurses (this year).',
      blocks: () => [
        ...regressionBlocks(wcol('thisYear', 'wait'), { patients: wcol('thisYear', 'patients'), nurses: wcol('thisYear', 'nurses') }),
        { type: 'note', text: 'Each coefficient is the change in mean wait per one-unit change, holding the other fixed. Whether staffing explains the increase depends on whether staffing actually fell.' },
      ],
    },
  ],
  questions: [
    { id: 'H1', prompt: 'H1 — Staffing shortages contributed to longer waits.', options: VERDICT, answer: 'not-supported', points: 12, explain: 'Nurses per shift were about the same as last year, so a shortage cannot explain the increase — even though, day to day, fewer nurses means slightly longer waits.' },
    { id: 'H2', prompt: 'H2 — Increased patient volume contributed.', options: VERDICT, answer: 'supported', points: 12, explain: 'Patient numbers were clearly higher than last year and strongly associated with waiting time, even holding staffing constant.' },
    { id: 'H3', prompt: 'H3 — Seasonal variation explains some of the increase.', options: VERDICT, answer: 'supported', points: 12, explain: 'Waiting times also rose from September to November last year — part of the rise is a recurring autumn pattern.' },
    {
      id: 'overall',
      prompt: 'Overall conclusion',
      options: [
        { id: 'A', label: 'Staff shortages caused the increase.' },
        { id: 'B', label: 'Higher patient volume is the main factor, with a seasonal rise also contributing; staffing did not change.' },
        { id: 'C', label: 'It is purely seasonal.' },
        { id: 'D', label: 'Nothing can be concluded.' },
      ],
      answer: 'B',
      points: 24,
      explain: 'Volume rose and is strongly associated with waits; a seasonal rise appears in both years; staffing was stable.',
    },
    {
      id: 'causation',
      prompt: 'Does this analysis prove that higher volume caused the longer waits?',
      options: [
        { id: 'proven', label: 'Yes — the regression proves it.' },
        { id: 'consistent', label: 'No — it is observational: strong and consistent with a causal effect, but unmeasured factors could contribute.' },
        { id: 'none', label: 'No — there is no relationship.' },
      ],
      answer: 'consistent',
      points: 9,
      explain: 'Observational data can show strong, consistent associations but cannot by themselves prove cause and effect.',
    },
    {
      id: 'further',
      prompt: 'What additional data would help? (choose all that apply)',
      multi: true,
      options: [
        { id: 'acuity', label: 'Patient severity / triage mix' },
        { id: 'beds', label: 'Bed availability / discharge delays' },
        { id: 'skill', label: 'Staff experience and sickness absence' },
        { id: 'parking', label: 'Car-park revenue' },
        { id: 'paint', label: 'Colour of the waiting-room walls' },
      ],
      answer: ['acuity', 'beds', 'skill'],
      points: 6,
      explain: 'Severity mix, bed flow and staff experience are plausible drivers of waiting time; parking revenue and wall colour are not.',
    },
  ],
  keyItems: ['evidence:wait', 'evidence:nurses', 'evidence:patients', 'evidence:lastYear', 'tool:compare', 'tool:correlation', 'tool:regression'],
  reveal: CASE_REVEAL,
  checks: () => {
    const nurses = welchTTest(wcol('thisYear', 'nurses'), wcol('lastYear', 'nurses'));
    const vol = welchTTest(wcol('thisYear', 'patients'), wcol('lastYear', 'patients'));
    const reg = regression(wcol('thisYear', 'wait'), { patients: wcol('thisYear', 'patients'), nurses: wcol('thisYear', 'nurses') });
    const ly = ward().lastYear;
    const sep = ly.filter((d) => d.month === 'Sep').map((d) => d.wait);
    const nov = ly.filter((d) => d.month === 'Nov').map((d) => d.wait);
    return [
      { label: 'waits rose vs last year', pass: welchTTest(wcol('thisYear', 'wait'), wcol('lastYear', 'wait')).p < 0.001 },
      { label: 'staffing unchanged', pass: Math.abs(nurses.meanDiff) < 0.4 && nurses.p > 0.05 },
      { label: 'volume higher', pass: vol.meanDiff > 5 && vol.p < 0.001 },
      { label: 'volume significant holding nurses', pass: reg.coefficients[1].p < 0.001 && reg.coefficients[1].estimate > 0 },
      { label: 'seasonal rise last year', pass: mean(nov) - mean(sep) > 3 && welchTTest(nov, sep).p < 0.01 },
    ];
  },
};

/* ───────────────────────── 004 The Miracle Supplement ───────────────────────── */

const supp = once(() => {
  const rng = new Rng('case-supplement-v1');
  const pool = Array.from({ length: 400 }, () => {
    const ability = rng.normal(100, 10);
    return { ability, screen: ability + rng.normal(0, 8) };
  });
  pool.sort((a, b) => a.screen - b.screen);
  const chosen = rng.shuffle(pool.slice(0, 120));
  const make = (p: (typeof chosen)[number]) => ({ before: +p.screen.toFixed(1), after: +(p.ability + rng.normal(0, 8) + 1.5).toFixed(1) });
  const supplement = chosen.slice(0, 60).map(make);
  const placebo = chosen.slice(60).map(make);
  return { pool: pool.map((p) => p.screen), cutoff: pool[119].screen, supplement, placebo };
});

export const supplementCase: CaseDef = {
  id: 'supplement',
  number: '004',
  title: 'The Miracle Supplement',
  category: 'medicine',
  difficulty: 1,
  teaser: '"Memory scores up after 8 weeks!" says the advert. Should you buy it?',
  concept: 'Regression to the mean and control groups',
  brief: [
    'A company selling the memory supplement "MemoraMax" (fictional) advertises that users’ memory test scores rose significantly after 8 weeks.',
    'An independent group ran the same study but also gave half of the volunteers a placebo (an identical-looking pill with nothing in it). You have both sets of results.',
  ],
  evidence: [
    {
      id: 'advert',
      title: 'The company’s results',
      description: 'Memory scores before and after 8 weeks of MemoraMax.',
      blocks: () => {
        const d = supp().supplement;
        return [
          { type: 'bars', labels: ['Before', 'After 8 weeks'], series: [{ label: 'Mean memory score', values: [mean(d.map((p) => p.before)), mean(d.map((p) => p.after))] }] },
          { type: 'text', text: '“Clinically proven: memory scores rise after just 8 weeks.”' },
        ];
      },
    },
    {
      id: 'recruit',
      title: 'How volunteers were recruited',
      description: 'Recruitment notes and screening scores.',
      blocks: () => {
        const h = histogram(supp().pool, [60, 70, 80, 90, 100, 110, 120, 130, 140]);
        return [
          { type: 'text', text: `400 people took a screening memory test. Only the 120 lowest scorers (score below ${fmt(supp().cutoff, 1)}) were invited — “those who need it most”.` },
          { type: 'bars', labels: h.labels, series: [{ label: 'People screened, by score band', values: h.counts }] },
          { type: 'note', text: 'The screening score was used as the “before” score.' },
        ];
      },
    },
    {
      id: 'placebo',
      title: 'Placebo group results',
      description: 'The 60 volunteers who unknowingly took a dummy pill.',
      blocks: () => {
        const d = supp().placebo;
        return [{ type: 'bars', labels: ['Before', 'After 8 weeks'], series: [{ label: 'Mean memory score (placebo)', values: [mean(d.map((p) => p.before)), mean(d.map((p) => p.after))] }] }];
      },
    },
  ],
  tools: [
    { id: 'pairedSupp', title: 'Before vs after: supplement', description: 'Paired t-test on each person’s change.', blocks: () => pairedBlocks('after − before', supp().supplement.map((p) => p.after), supp().supplement.map((p) => p.before), ' pts') },
    { id: 'pairedPlac', title: 'Before vs after: placebo', description: 'Paired t-test on each person’s change.', blocks: () => pairedBlocks('after − before', supp().placebo.map((p) => p.after), supp().placebo.map((p) => p.before), ' pts') },
    {
      id: 'compareChange',
      title: 'Compare improvement: supplement vs placebo',
      description: 'Welch t-test on the change in score.',
      blocks: () => [
        summaryBlock([
          { label: 'Supplement change', values: supp().supplement.map((p) => p.after - p.before) },
          { label: 'Placebo change', values: supp().placebo.map((p) => p.after - p.before) },
        ]),
        ...welchBlocks(
          'supplement',
          supp().supplement.map((p) => p.after - p.before),
          'placebo',
          supp().placebo.map((p) => p.after - p.before),
          ' pts',
        ),
      ],
    },
  ],
  questions: [
    { id: 'rose', prompt: 'Did the supplement group’s scores rise significantly?', options: yesNo('Yes', 'No'), answer: 'yes', points: 10, explain: 'Yes — the paired test shows a clear rise. The advert is accurate about that.' },
    { id: 'placeboRose', prompt: 'Did the placebo group improve too?', options: yesNo('Yes, by a similar amount', 'No'), answer: 'yes', points: 20, explain: 'People taking a dummy pill improved by about as much.' },
    {
      id: 'why',
      prompt: 'What best explains the rise in both groups?',
      options: [
        { id: 'rtm', label: 'Regression to the mean: people were picked for unusually low scores, which tend to be partly bad luck, so re-tests drift back up (plus practice).' },
        { id: 'works', label: 'The supplement improves memory.' },
        { id: 'fraud', label: 'The data were faked.' },
      ],
      answer: 'rtm',
      points: 20,
      explain: 'Selecting people because they scored low guarantees that, on average, their next score will be higher — no treatment required.',
    },
    {
      id: 'verdict',
      prompt: 'Does the evidence show MemoraMax works?',
      options: [
        { id: 'yes', label: 'Yes — scores went up.' },
        { id: 'no', label: 'No — it did no better than placebo.' },
        { id: 'harm', label: 'No — it makes memory worse.' },
      ],
      answer: 'no',
      points: 15,
      explain: 'The improvement with the supplement is not distinguishable from the placebo improvement.',
    },
    {
      id: 'design',
      prompt: 'What makes the independent study more trustworthy than the advert?',
      options: [
        { id: 'size', label: 'It surveyed more customers.' },
        { id: 'control', label: 'It had a randomised placebo group to compare against.' },
        { id: 'longer', label: 'It ran for longer.' },
      ],
      answer: 'control',
      points: 10,
      explain: 'Without a comparison group, any change over time (regression to the mean, practice, expectations) gets credited to the pill.',
    },
  ],
  keyItems: ['evidence:advert', 'evidence:recruit', 'evidence:placebo', 'tool:pairedSupp', 'tool:pairedPlac', 'tool:compareChange'],
  reveal: 'The supplement had zero effect in the simulation. Each volunteer’s true memory was fixed; test scores add random noise. Picking the 120 lowest screening scores selected people who had an unlucky day, so their next test was higher on average. Both groups also got a 1.5-point practice effect.',
  checks: () => {
    const s = supp();
    const ps = pairedTTest(s.supplement.map((p) => p.after), s.supplement.map((p) => p.before));
    const pp = pairedTTest(s.placebo.map((p) => p.after), s.placebo.map((p) => p.before));
    const w = welchTTest(s.supplement.map((p) => p.after - p.before), s.placebo.map((p) => p.after - p.before));
    return [
      { label: 'supplement group rose', pass: ps.p < 0.01 && ps.meanDiff > 3 },
      { label: 'placebo group rose', pass: pp.p < 0.01 && pp.meanDiff > 3 },
      { label: 'no difference between groups', pass: w.p > 0.05 },
    ];
  },
};

/* ───────────────────────── 005 The Positive Test ───────────────────────── */

const screen = once(() => {
  const rng = new Rng('case-screening-v1');
  let tp = 0;
  let fn = 0;
  let fp = 0;
  let tn = 0;
  for (let i = 0; i < 20000; i++) {
    const sick = rng.next() < 0.01;
    const pos = sick ? rng.next() < 0.95 : rng.next() < 0.05;
    if (sick && pos) tp++;
    else if (sick) fn++;
    else if (pos) fp++;
    else tn++;
  }
  return { tp, fn, fp, tn };
});

export const screeningCase: CaseDef = {
  id: 'screening',
  number: '005',
  title: 'The Positive Test',
  category: 'medicine',
  difficulty: 2,
  teaser: 'A "95% accurate" test says you have a rare disease. How worried should you be?',
  concept: 'Base rates and Bayes’ theorem',
  brief: [
    'A city offered everyone a new screening test for a rare condition. Your friend’s result came back positive and they are panicking: “The test is 95% accurate, so I’m 95% likely to have it.”',
    'You have the manufacturer’s figures, the condition’s prevalence and the full screening results for 20,000 people (simulated).',
  ],
  evidence: [
    { id: 'brochure', title: 'Manufacturer’s brochure', description: 'Claimed accuracy.', blocks: () => [{ type: 'stats', rows: [['Sensitivity (detects people who have it)', '95%'], ['Specificity (clears people who don’t)', '95%']] }, { type: 'note', text: '“95% accurate” in the advert refers to these two numbers.' }] },
    { id: 'prevalence', title: 'Health-department statistics', description: 'How common the condition is.', blocks: () => [{ type: 'text', text: 'About 1 in 100 people in the city has the condition.' }] },
    {
      id: 'results',
      title: 'Screening results (20,000 people)',
      description: 'Test result vs. confirmed diagnosis.',
      blocks: () => {
        const s = screen();
        return [{ type: 'table', head: ['', 'Has condition', 'Does not', 'Total'], rows: [['Test positive', String(s.tp), String(s.fp), String(s.tp + s.fp)], ['Test negative', String(s.fn), String(s.tn), String(s.fn + s.tn)]] }];
      },
    },
  ],
  tools: [
    {
      id: 'frequencies',
      title: 'Natural-frequency tree',
      description: 'Follow 10,000 people through the test, using the stated rates.',
      blocks: () => [
        { type: 'table', head: ['Step', 'People'], rows: [['Start', '10,000'], ['Have the condition (1%)', '100'], ['  …of whom test positive (95%)', '95'], ['Do not have it (99%)', '9,900'], ['  …of whom test positive anyway (5%)', '495'], ['All positives', '590'], ['Positives who truly have it', '95 / 590 ≈ 16%']] },
        { type: 'note', text: 'Thinking in counts of people instead of percentages makes Bayes’ theorem intuitive.' },
      ],
    },
    {
      id: 'ppv',
      title: 'Positive & negative predictive value',
      description: 'From the actual screening results, with 95% CIs.',
      blocks: () => {
        const s = screen();
        return proportionBlocks(
          [
            { label: 'Among positives', successes: s.tp, n: s.tp + s.fp },
            { label: 'Among negatives', successes: s.fn, n: s.fn + s.tn },
          ],
          'Actually have it',
        ).slice(0, 1);
      },
    },
  ],
  questions: [
    {
      id: 'ppv',
      prompt: 'Your friend tested positive. Roughly how likely are they to have the condition?',
      options: [
        { id: '95', label: 'About 95%' },
        { id: '50', label: 'About 50%' },
        { id: '16', label: 'About 16%' },
        { id: '1', label: 'About 1%' },
      ],
      answer: '16',
      points: 25,
      explain: 'Only about 1 in 6 positives truly have the condition.',
    },
    {
      id: 'why',
      prompt: 'Why is that number so much lower than 95%?',
      options: [
        { id: 'faulty', label: 'The test is faulty.' },
        { id: 'base', label: 'The condition is rare, so the 5% false positives among the many healthy people outnumber the true positives.' },
        { id: 'lab', label: 'The lab mixed up samples.' },
      ],
      answer: 'base',
      points: 20,
      explain: '5% of 9,900 healthy people (495) is far more than 95% of 100 sick people (95).',
    },
    {
      id: 'next',
      prompt: 'What is the sensible next step after a positive screen?',
      options: [
        { id: 'treat', label: 'Start treatment immediately.' },
        { id: 'confirm', label: 'Get a confirmatory diagnostic test.' },
        { id: 'ignore', label: 'Ignore it — it is probably wrong.' },
      ],
      answer: 'confirm',
      points: 15,
      explain: 'A positive screen raises the probability from 1% to ~16% — worth checking, not worth panicking or ignoring.',
    },
    {
      id: 'clinic',
      prompt: 'If the same test were used in a specialist clinic where 30% of patients have the condition, a positive result would be…',
      options: [
        { id: 'higher', label: 'More likely to be correct' },
        { id: 'same', label: 'Exactly as likely' },
        { id: 'lower', label: 'Less likely to be correct' },
      ],
      answer: 'higher',
      points: 10,
      explain: 'Predictive value depends on prevalence. At 30% prevalence the PPV is about 89%.',
    },
    {
      id: 'neg',
      prompt: 'If someone tests negative, how likely are they to have it?',
      options: [
        { id: 'vlow', label: 'Very unlikely (well under 1%)' },
        { id: '5', label: 'About 5%' },
        { id: 'half', label: 'About 50%' },
      ],
      answer: 'vlow',
      points: 5,
      explain: 'Among negatives, only about 1 in 2,000 actually have the condition.',
    },
  ],
  keyItems: ['evidence:brochure', 'evidence:prevalence', 'evidence:results', 'tool:frequencies', 'tool:ppv'],
  reveal: 'Each of 20,000 simulated people had a 1% chance of the condition; the test flagged 95% of true cases and 5% of healthy people. The positive predictive value is therefore around 16%, which is what the data show.',
  checks: () => {
    const s = screen();
    const ppv = s.tp / (s.tp + s.fp);
    const npvMiss = s.fn / (s.fn + s.tn);
    return [
      { label: 'PPV about 16%', pass: ppv > 0.12 && ppv < 0.22 },
      { label: 'miss rate among negatives < 0.2%', pass: npvMiss < 0.002 },
    ];
  },
};

/* ───────────────────────── 006 A Tale of Two Hospitals ───────────────────────── */

const hosp = once(() => {
  const rng = new Rng('case-hospitals-v1');
  const gen = (n: number, p: number) => rng.binomial(n, p);
  return {
    A: { mild: { n: 300, s: gen(300, 0.97) }, severe: { n: 1200, s: gen(1200, 0.82) } },
    B: { mild: { n: 1200, s: gen(1200, 0.93) }, severe: { n: 300, s: gen(300, 0.74) } },
  };
});
const hTot = (h: 'A' | 'B') => ({ s: hosp()[h].mild.s + hosp()[h].severe.s, n: hosp()[h].mild.n + hosp()[h].severe.n });

export const hospitalsCase: CaseDef = {
  id: 'hospitals',
  number: '006',
  title: 'A Tale of Two Hospitals',
  category: 'medicine',
  difficulty: 3,
  teaser: 'The league table says Hospital B is safer. Your gran needs major surgery. Where should she go?',
  concept: 'Simpson’s paradox and confounding by case mix',
  brief: [
    'A newspaper league table ranks Riverside (Hospital B) above St Anne’s (Hospital A) for surgical survival. Your grandmother needs a complex, high-risk operation, and both hospitals can do it.',
    'You obtain each hospital’s full outcome data, split by how severe the patient’s condition was (simulated).',
  ],
  evidence: [
    {
      id: 'league',
      title: 'Newspaper league table',
      description: 'Overall 30-day survival.',
      blocks: () => [{ type: 'bars', labels: ['St Anne’s (A)', 'Riverside (B)'], series: [{ label: 'Overall survival', values: [hTot('A').s / hTot('A').n, hTot('B').s / hTot('B').n] }], percent: true }],
    },
    {
      id: 'casemix',
      title: 'Case-mix report',
      description: 'Which patients each hospital treats.',
      blocks: () => [
        { type: 'table', head: ['Hospital', 'Mild cases', 'Severe cases', 'Severe share'], rows: (['A', 'B'] as const).map((h) => [h === 'A' ? 'St Anne’s (A)' : 'Riverside (B)', String(hosp()[h].mild.n), String(hosp()[h].severe.n), fmtPct(hosp()[h].severe.n / hTot(h).n, 0)]) },
        { type: 'note', text: 'St Anne’s is the regional referral centre for complex cases.' },
      ],
    },
    {
      id: 'strata',
      title: 'Outcomes by severity',
      description: 'Survival split by how ill patients were.',
      blocks: () => [
        {
          type: 'bars',
          labels: ['Mild cases', 'Severe cases'],
          series: [
            { label: 'St Anne’s (A)', values: [hosp().A.mild.s / hosp().A.mild.n, hosp().A.severe.s / hosp().A.severe.n] },
            { label: 'Riverside (B)', values: [hosp().B.mild.s / hosp().B.mild.n, hosp().B.severe.s / hosp().B.severe.n], color: '#F5B84B' },
          ],
          percent: true,
        },
      ],
    },
  ],
  tools: [
    { id: 'overall', title: 'Compare overall survival', description: 'Two-proportion test, all patients.', blocks: () => proportionBlocks([{ label: 'A', successes: hTot('A').s, n: hTot('A').n }, { label: 'B', successes: hTot('B').s, n: hTot('B').n }], 'Survived') },
    { id: 'mild', title: 'Compare: mild cases', description: 'Two-proportion test within mild cases.', blocks: () => proportionBlocks([{ label: 'A', successes: hosp().A.mild.s, n: hosp().A.mild.n }, { label: 'B', successes: hosp().B.mild.s, n: hosp().B.mild.n }], 'Survived') },
    { id: 'severe', title: 'Compare: severe cases', description: 'Two-proportion test within severe cases.', blocks: () => proportionBlocks([{ label: 'A', successes: hosp().A.severe.s, n: hosp().A.severe.n }, { label: 'B', successes: hosp().B.severe.s, n: hosp().B.severe.n }], 'Survived') },
  ],
  questions: [
    { id: 'overall', prompt: 'Overall, which hospital has the higher survival rate?', options: [{ id: 'A', label: 'St Anne’s (A)' }, { id: 'B', label: 'Riverside (B)' }], answer: 'B', points: 10, explain: 'Riverside’s overall rate is higher — that part of the league table is true.' },
    { id: 'severe', prompt: 'For severe cases, which hospital does better?', options: [{ id: 'A', label: 'St Anne’s (A)' }, { id: 'B', label: 'Riverside (B)' }], answer: 'A', points: 15, explain: 'St Anne’s survival is higher among severe cases.' },
    { id: 'mild', prompt: 'For mild cases, which hospital does better?', options: [{ id: 'A', label: 'St Anne’s (A)' }, { id: 'B', label: 'Riverside (B)' }], answer: 'A', points: 15, explain: 'St Anne’s is better for mild cases too.' },
    {
      id: 'why',
      prompt: 'How can A be better in every group but worse overall?',
      options: [
        { id: 'chance', label: 'Random chance.' },
        { id: 'mix', label: 'A treats far more severe (high-risk) patients, which drags its overall average down.' },
        { id: 'error', label: 'A data-entry error.' },
      ],
      answer: 'mix',
      points: 20,
      explain: 'Severity affects both which hospital patients go to and their survival — a confounder.',
    },
    {
      id: 'name',
      prompt: 'This reversal is called…',
      options: [
        { id: 'simpson', label: 'Simpson’s paradox' },
        { id: 'base', label: 'Base-rate fallacy' },
        { id: 'rtm', label: 'Regression to the mean' },
      ],
      answer: 'simpson',
      points: 5,
      explain: 'Simpson’s paradox: a trend in every subgroup reverses when the groups are combined.',
    },
    { id: 'gran', prompt: 'Where should your grandmother (a severe case) go, based on this evidence?', options: [{ id: 'A', label: 'St Anne’s (A)' }, { id: 'B', label: 'Riverside (B)' }], answer: 'A', points: 10, explain: 'Compare like with like: for severe cases, St Anne’s has the better record.' },
  ],
  keyItems: ['evidence:league', 'evidence:casemix', 'evidence:strata', 'tool:mild', 'tool:severe'],
  reveal: 'True survival rates were set to: mild — A 97%, B 93%; severe — A 82%, B 74%. A was simulated as better in both groups, but treated 80% severe cases versus B’s 20%.',
  inspiredBy: 'Classic real examples include kidney-stone treatment success rates and UC Berkeley admissions (1973).',
  checks: () => {
    const o = twoProportionTest(hTot('B').s, hTot('B').n, hTot('A').s, hTot('A').n);
    const m = twoProportionTest(hosp().A.mild.s, hosp().A.mild.n, hosp().B.mild.s, hosp().B.mild.n);
    const s = twoProportionTest(hosp().A.severe.s, hosp().A.severe.n, hosp().B.severe.s, hosp().B.severe.n);
    return [
      { label: 'B better overall', pass: o.diff > 0 && o.p < 0.05 },
      { label: 'A better for mild', pass: m.diff > 0 && m.p < 0.05 },
      { label: 'A better for severe', pass: s.diff > 0 && s.p < 0.05 },
    ];
  },
};

export const medicineCases = [wardCase, supplementCase, screeningCase, hospitalsCase];
