import { Rng } from '../rng';
import { chiSquareGoodness, correlationTest, fmt, mean, pairedTTest, regression, welchTTest } from '../stats';
import { correlationRows, fitLine, goodnessBlocks, histogram, pairedBlocks, proportionBlocks, regressionBlocks, summaryBlock, welchBlocks } from './blocks';
import { CaseDef, once, yesNo } from './types';

/* ───────────────────────── 002 The Ice-Cream Crime Wave ───────────────────────── */

const ice = once(() => {
  const rng = new Rng('case-icecream-v1');
  const temp: number[] = [];
  const sales: number[] = [];
  const assaults: number[] = [];
  for (let d = 0; d < 365; d++) {
    const t = 13 + 9 * Math.sin((2 * Math.PI * (d - 105)) / 365) + rng.normal(0, 3);
    temp.push(+t.toFixed(1));
    sales.push(Math.max(0, Math.round(150 + 22 * t + rng.normal(0, 70))));
    assaults.push(rng.poisson(Math.max(0.5, 2 + 0.25 * t)));
  }
  return { temp, sales, assaults };
});

const MONTHS = [
  { at: 0, label: 'Jan' },
  { at: 90, label: 'Apr' },
  { at: 181, label: 'Jul' },
  { at: 273, label: 'Oct' },
];

export const icecreamCase: CaseDef = {
  id: 'icecream',
  number: '002',
  title: 'The Ice-Cream Crime Wave',
  category: 'crime',
  difficulty: 1,
  teaser: 'A councillor wants to ban late-night ice-cream sales to cut violent crime.',
  concept: 'Confounding variables',
  brief: [
    'A local paper ran the headline “ICE CREAM LINKED TO VIOLENCE”. A councillor now proposes banning ice-cream sales after 6 pm to reduce assaults.',
    'You have a year of daily data for the town (simulated): ice-cream sales, police-recorded assaults and weather records.',
  ],
  evidence: [
    { id: 'headline', title: 'The newspaper story', description: 'What the paper claimed.', blocks: () => [{ type: 'text', text: '“Days with high ice-cream sales see significantly more assaults, our analysis of police data shows. Correlation: ' + fmt(correlationTest(ice().sales, ice().assaults).r) + '.”' }] },
    {
      id: 'daily',
      title: 'Daily sales & assaults',
      description: 'Both series across the year.',
      blocks: () => [
        { type: 'line', series: [{ label: 'Ice-cream sales (units)', values: ice().sales }], xTicks: MONTHS },
        { type: 'line', series: [{ label: 'Assaults recorded', values: ice().assaults, color: '#F87171' }], xTicks: MONTHS },
      ],
    },
    { id: 'weather', title: 'Weather records', description: 'Daily maximum temperature.', blocks: () => [{ type: 'line', series: [{ label: 'Max temperature (°C)', values: ice().temp, color: '#F5B84B' }], xTicks: MONTHS }] },
  ],
  tools: [
    {
      id: 'corr',
      title: 'Correlation matrix',
      description: 'Pairwise correlations between all three variables.',
      blocks: () => [
        correlationRows([
          { label: 'Sales ↔ assaults', x: ice().sales, y: ice().assaults },
          { label: 'Temperature ↔ assaults', x: ice().temp, y: ice().assaults },
          { label: 'Temperature ↔ sales', x: ice().temp, y: ice().sales },
        ]),
        { type: 'scatter', x: ice().sales, y: ice().assaults, xLabel: 'Ice-cream sales', yLabel: 'Assaults', fit: fitLine(ice().assaults, ice().sales) },
      ],
    },
    {
      id: 'reg',
      title: 'Regression with temperature',
      description: 'assaults ~ sales + temperature.',
      blocks: () => [...regressionBlocks(ice().assaults, { sales: ice().sales, temperature: ice().temp }, 4), { type: 'note', text: 'Each estimate is the association holding the other variable fixed.' }],
    },
  ],
  questions: [
    { id: 'corr', prompt: 'Are ice-cream sales and assaults correlated?', options: yesNo('Yes, positively', 'No'), answer: 'yes', points: 10, explain: 'Yes — days with more sales do have more assaults.' },
    {
      id: 'why',
      prompt: 'What best explains the correlation?',
      options: [
        { id: 'temp', label: 'Hot weather increases both ice-cream sales and assaults.' },
        { id: 'cause', label: 'Eating ice cream makes people aggressive.' },
        { id: 'reverse', label: 'Committing assaults makes people buy ice cream.' },
      ],
      answer: 'temp',
      points: 25,
      explain: 'Temperature drives both. More people are outside and interacting on hot days.',
    },
    {
      id: 'adjusted',
      prompt: 'Once temperature is included in the regression, the association between sales and assaults…',
      options: [
        { id: 'vanishes', label: 'Becomes small and not statistically clear (CI includes zero).' },
        { id: 'stronger', label: 'Becomes stronger.' },
        { id: 'same', label: 'Stays the same.' },
      ],
      answer: 'vanishes',
      points: 20,
      explain: 'Holding temperature fixed, sales add essentially nothing.',
    },
    { id: 'ban', prompt: 'Would banning evening ice-cream sales likely reduce assaults?', options: yesNo('Yes', 'No'), answer: 'no', points: 10, explain: 'Sales are a symptom of hot weather, not a cause of violence.' },
    {
      id: 'term',
      prompt: 'Temperature here is an example of a…',
      options: [
        { id: 'confounder', label: 'Confounding variable' },
        { id: 'outlier', label: 'Outlier' },
        { id: 'sample', label: 'Sampling bias' },
      ],
      answer: 'confounder',
      points: 10,
      explain: 'A confounder influences both the supposed cause and the outcome, creating a misleading association.',
    },
  ],
  keyItems: ['evidence:daily', 'evidence:weather', 'tool:corr', 'tool:reg'],
  reveal: 'Assaults were generated from temperature alone (Poisson with mean 2 + 0.25 × temperature). Ice-cream sales also depend only on temperature. There is no direct link between them.',
  checks: () => {
    const c = correlationTest(ice().sales, ice().assaults);
    const r = regression(ice().assaults, { sales: ice().sales, temperature: ice().temp });
    return [
      { label: 'sales–assaults correlated', pass: c.r > 0.3 && c.p < 0.001 },
      { label: 'sales not significant given temp', pass: r.coefficients[1].p > 0.05 && r.coefficients[1].ci.lower < 0 && r.coefficients[1].ci.upper > 0 },
      { label: 'temperature significant', pass: r.coefficients[2].p < 0.001 },
    ];
  },
};

/* ───────────────────────── 003 The DNA Match ───────────────────────── */

const DISTRICTS = [
  ['Old Town', 38000],
  ['Harbour', 52000],
  ['Northgate', 61000],
  ['Millbrook', 44000],
  ['Riverside', 70000],
  ['Eastfield', 58000],
  ['Kingsway', 47000],
  ['Southmere', 66000],
  ['Westcliff', 35000],
  ['Hillcrest', 29000],
] as const;

const dna = once(() => {
  const rng = new Rng('case-dna-v1');
  const matches = DISTRICTS.map(([, pop]) => rng.binomial(pop, 1 / 10000));
  matches[2] = Math.max(1, matches[2]); // the true source lives in Northgate
  return { matches, total: matches.reduce((a, b) => a + b, 0) };
});

export const dnaCase: CaseDef = {
  id: 'dna',
  number: '003',
  title: 'The One-in-Ten-Thousand Match',
  category: 'crime',
  difficulty: 2,
  teaser: 'The prosecutor says the DNA proves guilt "beyond 99.99%". Does it?',
  concept: 'The prosecutor’s fallacy',
  brief: [
    'A burglary was committed in a city of 500,000 adults. Blood left at the scene was profiled. The police searched a DNA register covering the whole adult population and found a match: Daniel Reeve (fictional), who lives in Northgate.',
    'There is no other evidence linking Reeve to the crime. In court, the prosecutor says: “The chance of a random match is 1 in 10,000, so there is a 99.99% chance the defendant is guilty.”',
  ],
  evidence: [
    { id: 'lab', title: 'Forensic lab report', description: 'The match statistic.', blocks: () => [{ type: 'stats', rows: [['Random match probability', '1 in 10,000'], ['Meaning', 'P(profile matches | person is NOT the source)']] }] },
    { id: 'statement', title: 'Prosecutor’s statement', description: 'The claim made to the jury.', blocks: () => [{ type: 'text', text: '“There is only a 1 in 10,000 chance that an innocent person would match. Therefore there is a 99.99% chance the defendant is guilty.”' }] },
    {
      id: 'search',
      title: 'Full register search results',
      description: 'Every adult whose profile matches the crime-scene sample.',
      blocks: () => [
        { type: 'table', head: ['District', 'Adults', 'Matching profiles'], rows: DISTRICTS.map(([n, p], i) => [n, p.toLocaleString(), String(dna().matches[i])]) },
        { type: 'stats', rows: [['Total matches in the city', String(dna().total)]] },
        { type: 'note', text: 'Only Reeve was arrested — he was the first name the search returned.' },
      ],
    },
  ],
  tools: [
    {
      id: 'freq',
      title: 'Natural-frequency reasoning',
      description: 'How many innocent people would match by chance?',
      blocks: () => [
        {
          type: 'stats',
          rows: [
            ['Adults in the city', '500,000'],
            ['Expected coincidental matches (500,000 ÷ 10,000)', '≈ 50'],
            ['Matches actually found', String(dna().total)],
            ['P(Reeve is the source | DNA only)', `≈ 1 / ${dna().total} = ${fmt((100 * 1) / dna().total, 1)}%`],
          ],
        },
        { type: 'note', text: 'If only one of the matching people is the true source and nothing else distinguishes them, each is equally likely to be the source.' },
      ],
    },
    {
      id: 'database',
      title: 'What if the database were smaller?',
      description: 'Expected coincidental matches for different search sizes.',
      blocks: () => [{ type: 'table', head: ['People searched', 'Expected coincidental matches'], rows: [['1,000 known offenders', '0.1'], ['50,000 (one district)', '5'], ['500,000 (whole city)', '50']] }],
    },
  ],
  questions: [
    {
      id: 'prob',
      prompt: 'Based on the DNA alone, roughly how likely is it that Reeve is the source?',
      options: [
        { id: '9999', label: '99.99%' },
        { id: '98', label: 'About 98%' },
        { id: '2', label: 'About 2%' },
        { id: '001', label: '0.01%' },
      ],
      answer: '2',
      points: 25,
      explain: 'About 50 people in the city match. With nothing else to separate them, Reeve is one of ~50 candidates.',
    },
    {
      id: 'error',
      prompt: 'What is wrong with the prosecutor’s reasoning?',
      options: [
        { id: 'correct', label: 'Nothing — it is correct.' },
        { id: 'fallacy', label: 'It confuses P(match | innocent) with P(innocent | match).' },
        { id: 'lab', label: 'The lab probably made an error.' },
      ],
      answer: 'fallacy',
      points: 20,
      explain: 'This is the prosecutor’s fallacy: a small chance of matching if innocent is not a small chance of being innocent given a match.',
    },
    {
      id: 'strengthen',
      prompt: 'What would most strengthen the case against Reeve?',
      options: [
        { id: 'retest', label: 'Re-running the same DNA test.' },
        { id: 'independent', label: 'Independent evidence, e.g. phone location or CCTV placing him at the scene.' },
        { id: 'bigger', label: 'Searching an even bigger DNA database.' },
      ],
      answer: 'independent',
      points: 15,
      explain: 'Re-testing rules out lab error but not coincidence. Independent evidence separates him from the other ~49 matches.',
    },
    {
      id: 'small',
      prompt: 'If police had searched only 1,000 known offenders and found one match, how many coincidental matches would we expect in that search?',
      options: [
        { id: '50', label: 'About 50' },
        { id: 'tenth', label: 'About 0.1' },
        { id: 'one', label: 'Exactly 1' },
      ],
      answer: 'tenth',
      points: 10,
      explain: '1,000 ÷ 10,000 = 0.1. The more people you search, the more coincidental matches you should expect.',
    },
  ],
  keyItems: ['evidence:lab', 'evidence:statement', 'evidence:search', 'tool:freq'],
  reveal: 'In the simulation, each of 500,000 adults independently had a 1-in-10,000 chance of matching the crime-scene profile, and one true source lived in Northgate. The register search found every match — the true source is just one of them.',
  inspiredBy: 'The prosecutor’s fallacy has featured in real appeals, including R v Deen (1994) in the UK.',
  checks: () => [{ label: 'about 50 matches', pass: dna().total >= 35 && dna().total <= 70 }],
};

/* ───────────────────────── 007 Hot-Spot Patrols ───────────────────────── */

const hot = once(() => {
  const rng = new Rng('case-hotspot-v1');
  const weeks = 17; // −8 … +8, selection at index 8
  const streets = Array.from({ length: 200 }, (_, i) => {
    const rate = Math.exp(rng.normal(1.2, 0.45));
    return { id: i, rate, counts: Array.from({ length: weeks }, () => rng.poisson(rate)) };
  });
  const ranked = streets.slice().sort((a, b) => b.counts[8] - a.counts[8] || a.id - b.id);
  const treated = ranked.slice(0, 10);
  const control = ranked.slice(10, 20);
  const base = (s: (typeof streets)[number]) => mean(s.counts.slice(0, 8));
  const after = (s: (typeof streets)[number]) => mean(s.counts.slice(9));
  const sel = (s: (typeof streets)[number]) => s.counts[8];
  const avgSeries = (g: typeof streets) => Array.from({ length: weeks }, (_, w) => mean(g.map((s) => s.counts[w])));
  return { treated, control, base, after, sel, avgSeries };
});

const WEEK_TICKS = [
  { at: 0, label: '−8' },
  { at: 4, label: '−4' },
  { at: 8, label: '0' },
  { at: 12, label: '+4' },
  { at: 16, label: '+8' },
];

export const hotspotCase: CaseDef = {
  id: 'hotspot',
  number: '007',
  title: 'Hot-Spot Patrols',
  category: 'crime',
  difficulty: 3,
  teaser: 'Crime fell 40% on the streets that got extra patrols. Case closed?',
  concept: 'Regression to the mean in policy evaluation',
  brief: [
    'After a bad week (week 0), the police picked the 10 streets with the most recorded crimes that week and doubled patrols there for 8 weeks. The press release says crime on those streets “plummeted”.',
    'Budget only allowed 10 streets, so the next 10 highest streets that week got no extra patrols. You have weekly crime counts for all 20 streets, 8 weeks before and after (simulated).',
  ],
  evidence: [
    {
      id: 'press',
      title: 'Police press release',
      description: 'The headline result.',
      blocks: () => {
        const h = hot();
        return [
          { type: 'bars', labels: ['Week 0', 'Average after'], series: [{ label: 'Crimes per patrolled street', values: [mean(h.treated.map(h.sel)), mean(h.treated.map(h.after))] }] },
          { type: 'text', text: '“Targeted patrols cut crime dramatically.”' },
        ];
      },
    },
    { id: 'selection', title: 'How streets were chosen', description: 'Selection memo.', blocks: () => [{ type: 'text', text: 'Streets were ranked by crimes recorded in week 0 only. Ranks 1–10 received patrols; ranks 11–20 did not (budget).' }] },
    {
      id: 'timeline',
      title: 'Weekly crime, all 20 streets',
      description: 'Average crimes per street, patrolled vs not.',
      blocks: () => [
        {
          type: 'line',
          series: [
            { label: 'Patrolled (ranks 1–10)', values: hot().avgSeries(hot().treated) },
            { label: 'Not patrolled (ranks 11–20)', values: hot().avgSeries(hot().control), color: '#F5B84B' },
          ],
          xTicks: WEEK_TICKS,
          yLabel: 'Crimes / street',
        },
      ],
    },
  ],
  tools: [
    {
      id: 'baseline',
      title: 'Was week 0 typical?',
      description: 'Week-0 counts vs the 8 weeks before.',
      blocks: () => [
        summaryBlock([
          { label: 'Patrolled — weeks −8…−1', values: hot().treated.map(hot().base) },
          { label: 'Patrolled — week 0', values: hot().treated.map(hot().sel) },
          { label: 'Not patrolled — weeks −8…−1', values: hot().control.map(hot().base) },
          { label: 'Not patrolled — week 0', values: hot().control.map(hot().sel) },
        ]),
      ],
    },
    { id: 'pairedT', title: 'Drop on patrolled streets', description: 'After vs week 0 (paired).', blocks: () => pairedBlocks('after − week 0', hot().treated.map(hot().after), hot().treated.map(hot().sel), ' crimes') },
    { id: 'pairedC', title: 'Drop on non-patrolled streets', description: 'After vs week 0 (paired).', blocks: () => pairedBlocks('after − week 0', hot().control.map(hot().after), hot().control.map(hot().sel), ' crimes') },
    {
      id: 'diff',
      title: 'Compare the drops',
      description: 'Did patrolled streets fall more? (Welch t-test on change)',
      blocks: () => welchBlocks('patrolled', hot().treated.map((s) => hot().after(s) - hot().sel(s)), 'not patrolled', hot().control.map((s) => hot().after(s) - hot().sel(s)), ' crimes'),
    },
  ],
  questions: [
    { id: 'fell', prompt: 'Did crime fall on the patrolled streets?', options: yesNo('Yes', 'No'), answer: 'yes', points: 10, explain: 'Yes — the press release numbers are correct.' },
    { id: 'control', prompt: 'Did crime also fall on the comparable streets that got no patrols?', options: yesNo('Yes, by a similar amount', 'No'), answer: 'yes', points: 20, explain: 'The unpatrolled streets dropped by a similar amount.' },
    {
      id: 'why',
      prompt: 'What best explains the drop?',
      options: [
        { id: 'rtm', label: 'Streets were picked in an unusually bad week; next weeks naturally drift back toward their normal level.' },
        { id: 'patrol', label: 'The patrols deterred criminals.' },
        { id: 'displace', label: 'Crime moved to neighbouring streets.' },
      ],
      answer: 'rtm',
      points: 25,
      explain: 'Week 0 was well above both groups’ usual level — partly bad luck — so a fall was expected regardless.',
    },
    {
      id: 'effect',
      prompt: 'What does this evidence say about the patrols’ effect?',
      options: [
        { id: 'strong', label: 'Strong evidence they work.' },
        { id: 'none', label: 'No clear evidence of an effect — the drop matches the unpatrolled streets.' },
        { id: 'harm', label: 'They increased crime.' },
      ],
      answer: 'none',
      points: 10,
      explain: 'Absence of evidence is not evidence of absence, but this design cannot show a benefit.',
    },
    {
      id: 'design',
      prompt: 'How should the next evaluation be designed?',
      options: [
        { id: 'random', label: 'Randomly choose which high-crime streets get patrols, and compare.' },
        { id: 'worse', label: 'Pick the streets with the single worst week again.' },
        { id: 'survey', label: 'Ask residents if they feel safer.' },
      ],
      answer: 'random',
      points: 10,
      explain: 'Random allocation makes the two groups comparable, so differences can be attributed to the patrols.',
    },
  ],
  keyItems: ['evidence:press', 'evidence:selection', 'evidence:timeline', 'tool:baseline', 'tool:pairedC', 'tool:diff'],
  reveal: 'Each street had a fixed underlying crime rate, and weekly counts were random (Poisson). Patrols had zero effect in the simulation. Streets ranked highest in one week were mostly having an unlucky week.',
  inspiredBy: 'Regression to the mean is a known pitfall in evaluating speed cameras and crime hot-spot policing.',
  checks: () => {
    const h = hot();
    const pt = pairedTTest(h.treated.map(h.after), h.treated.map(h.sel));
    const pc = pairedTTest(h.control.map(h.after), h.control.map(h.sel));
    const w = welchTTest(h.treated.map((s) => h.after(s) - h.sel(s)), h.control.map((s) => h.after(s) - h.sel(s)));
    return [
      { label: 'patrolled streets fell', pass: pt.p < 0.01 && pt.meanDiff < 0 },
      { label: 'control streets fell', pass: pc.p < 0.05 && pc.meanDiff < 0 },
      { label: 'drops not different', pass: w.p > 0.05 },
      { label: 'week 0 unusually high', pass: mean(h.treated.map(h.sel)) - mean(h.treated.map(h.base)) > 2 },
    ];
  },
};

/* ───────────────────────── 008 The Expense Claims ───────────────────────── */

const BENFORD = Array.from({ length: 9 }, (_, i) => Math.log10(1 + 1 / (i + 1)));
const firstDigit = (x: number) => +String(Math.floor(x)).replace(/^0+/, '')[0];

const claims = once(() => {
  const rng = new Rng('case-benford-v7');
  const genuine = () => +(10 ** (1 + rng.next() * 2.7)).toFixed(2);
  const A = Array.from({ length: 300 }, genuine);
  const B = Array.from({ length: 300 }, genuine);
  const C = Array.from({ length: 300 }, (_, i) => {
    if (i < 120) return genuine();
    if (rng.next() < 0.45) return +(450 + rng.next() * 49.99).toFixed(2);
    return +(rng.int(1, 9) * 10 ** rng.int(1, 2) * (1 + rng.next() * 0.99)).toFixed(2);
  });
  return { A, B, C };
});
const digits = (xs: number[]) => Array.from({ length: 9 }, (_, d) => xs.filter((x) => firstDigit(x) === d + 1).length);
const nearLimit = (xs: number[]) => xs.filter((x) => x >= 450 && x < 500).length;

export const benfordCase: CaseDef = {
  id: 'benford',
  number: '008',
  title: 'The Suspicious Expense Claims',
  category: 'crime',
  difficulty: 2,
  teaser: 'An auditor has a hunch about one of three sales reps. Can the digits give it away?',
  concept: 'Benford’s law and forensic accounting',
  brief: [
    'A company’s internal auditor received an anonymous tip that a sales rep is inventing expense claims. Three reps — A, B and C — each filed 300 claims this year (simulated).',
    'Claims of €500 or more need a manager’s signature. Smaller claims are paid automatically.',
  ],
  evidence: [
    { id: 'policy', title: 'Expenses policy', description: 'Approval rules.', blocks: () => [{ type: 'text', text: 'Claims under €500 are approved automatically. Claims of €500 or more require manager sign-off and receipts.' }] },
    {
      id: 'ledger',
      title: 'Claims ledger summary',
      description: 'Totals per rep.',
      blocks: () => [summaryBlock((['A', 'B', 'C'] as const).map((k) => ({ label: `Rep ${k}`, values: claims()[k] })), 0), { type: 'note', text: 'Amounts in euros.' }],
    },
    {
      id: 'amounts',
      title: 'Claims between €300 and €700',
      description: 'Distribution near the approval limit.',
      blocks: () => {
        const edges = [300, 350, 400, 450, 500, 550, 600, 650, 700];
        return [
          {
            type: 'bars',
            labels: edges.slice(0, -1).map(String),
            series: (['A', 'B', 'C'] as const).map((k, i) => ({ label: `Rep ${k}`, values: histogram(claims()[k], edges).counts, color: ['#8B7CF6', '#2DD4BF', '#F87171'][i] })),
          },
        ];
      },
    },
  ],
  tools: [
    {
      id: 'benfordA',
      title: 'Benford test: Rep A',
      description: 'First digits vs Benford’s law.',
      blocks: () => goodnessBlocks(['1', '2', '3', '4', '5', '6', '7', '8', '9'], digits(claims().A), BENFORD, 'Benford'),
    },
    { id: 'benfordB', title: 'Benford test: Rep B', description: 'First digits vs Benford’s law.', blocks: () => goodnessBlocks(['1', '2', '3', '4', '5', '6', '7', '8', '9'], digits(claims().B), BENFORD, 'Benford') },
    { id: 'benfordC', title: 'Benford test: Rep C', description: 'First digits vs Benford’s law.', blocks: () => goodnessBlocks(['1', '2', '3', '4', '5', '6', '7', '8', '9'], digits(claims().C), BENFORD, 'Benford') },
    {
      id: 'limit',
      title: 'Claims just under the limit',
      description: 'Share of claims between €450 and €499.99.',
      blocks: () => proportionBlocks((['A', 'B', 'C'] as const).map((k) => ({ label: `Rep ${k}`, successes: nearLimit(claims()[k]), n: 300 })), '€450–499'),
    },
  ],
  questions: [
    {
      id: 'who',
      prompt: 'Whose first digits clearly depart from Benford’s law?',
      options: [
        { id: 'A', label: 'Rep A' },
        { id: 'B', label: 'Rep B' },
        { id: 'C', label: 'Rep C' },
        { id: 'none', label: 'Nobody' },
      ],
      answer: 'C',
      points: 25,
      explain: 'Rep C’s first digits are far from the Benford pattern; A and B fit it well.',
    },
    {
      id: 'flag',
      prompt: 'What second red flag appears in Rep C’s claims?',
      options: [
        { id: 'round', label: 'Lots of round numbers.' },
        { id: 'limit', label: 'A pile-up of claims just below the €500 approval limit.' },
        { id: 'weekend', label: 'Claims filed at weekends.' },
      ],
      answer: 'limit',
      points: 20,
      explain: 'Keeping claims just under the threshold avoids scrutiny — a classic pattern.',
    },
    {
      id: 'proof',
      prompt: 'Does this prove Rep C committed fraud?',
      options: [
        { id: 'yes', label: 'Yes — the statistics prove it.' },
        { id: 'audit', label: 'No — it is a strong warning sign that justifies checking the receipts.' },
        { id: 'nothing', label: 'No — nothing is unusual.' },
      ],
      answer: 'audit',
      points: 15,
      explain: 'Statistical anomalies direct an investigation; evidence such as fake receipts establishes fraud.',
    },
    {
      id: 'benford',
      prompt: 'Why do genuine amounts follow Benford’s law?',
      options: [
        { id: 'scale', label: 'Amounts that span several orders of magnitude start with 1 about 30% of the time.' },
        { id: 'law', label: 'It is a legal accounting requirement.' },
        { id: 'uniform', label: 'All first digits are equally likely.' },
      ],
      answer: 'scale',
      points: 10,
      explain: 'On a logarithmic scale, the stretch from 1 to 2 is wider than from 8 to 9, so leading 1s are most common.',
    },
  ],
  keyItems: ['evidence:policy', 'evidence:amounts', 'tool:benfordA', 'tool:benfordB', 'tool:benfordC', 'tool:limit'],
  reveal: 'Reps A and B: all 300 claims were drawn log-uniformly from €10 to ~€5,000, which produces Benford digits. Rep C: 120 genuine claims; the other 180 were invented — about 45% placed between €450 and €500, the rest with first digits chosen evenly.',
  inspiredBy: 'Benford’s law is used by auditors and tax authorities to flag suspicious figures.',
  checks: () => {
    const c = claims();
    return [
      { label: 'A fits Benford', pass: chiSquareGoodness(digits(c.A), BENFORD).p > 0.2 },
      { label: 'B fits Benford', pass: chiSquareGoodness(digits(c.B), BENFORD).p > 0.2 },
      { label: 'C departs from Benford', pass: chiSquareGoodness(digits(c.C), BENFORD).p < 0.001 },
      { label: 'C piles up under limit', pass: nearLimit(c.C) / 300 > 0.15 && nearLimit(c.A) / 300 < 0.05 && nearLimit(c.B) / 300 < 0.05 },
    ];
  },
};

export const crimeCases = [icecreamCase, dnaCase, hotspotCase, benfordCase];
