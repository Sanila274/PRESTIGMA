import { Rng } from '../rng';
import { fmt, fmtPct, quantile, twoProportionTest, welchTTest, wilsonCI } from '../stats';
import { proportionBlocks, summaryBlock, welchBlocks } from './blocks';
import { CaseDef, once, yesNo } from './types';

/* ───────────────────────── 011 The Poll That Lied ───────────────────────── */

const CITY_DRIVER_SHARE = 0.45;
const SUPPORT_DRIVER = 0.7;
const SUPPORT_NONDRIVER = 0.15;
const TRUE_SUPPORT = CITY_DRIVER_SHARE * SUPPORT_DRIVER + (1 - CITY_DRIVER_SHARE) * SUPPORT_NONDRIVER;

const poll = once(() => {
  const rng = new Rng('case-survey-v1');
  const draw = (n: number, driverShare: number) =>
    Array.from({ length: n }, () => {
      const driver = rng.next() < driverShare;
      return { driver, support: rng.next() < (driver ? SUPPORT_DRIVER : SUPPORT_NONDRIVER) };
    });
  return { online: draw(3000, 0.85), random: draw(400, CITY_DRIVER_SHARE) };
});
type Resp = { driver: boolean; support: boolean };
const count = (xs: Resp[], f: (r: Resp) => boolean) => xs.filter(f).length;
const reweighted = () => {
  const o = poll().online;
  const d = o.filter((r) => r.driver);
  const nd = o.filter((r) => !r.driver);
  return CITY_DRIVER_SHARE * (count(d, (r) => r.support) / d.length) + (1 - CITY_DRIVER_SHARE) * (count(nd, (r) => r.support) / nd.length);
};

export const surveyCase: CaseDef = {
  id: 'survey',
  number: '011',
  title: 'The Poll That Lied',
  category: 'society',
  difficulty: 1,
  teaser: '3,000 people voted online. 400 were phoned at random. They disagree completely.',
  concept: 'Sampling bias: who answers matters more than how many',
  brief: [
    'The city council must decide whether a derelict lot becomes a car park or a public garden. A local news site ran an online poll — shared widely on a motoring forum — and 3,000 people voted.',
    'Separately, a polling company phoned 400 residents chosen at random. You have both datasets, including whether each respondent drives (simulated).',
  ],
  evidence: [
    {
      id: 'online',
      title: 'Online poll result',
      description: '3,000 self-selected voters.',
      blocks: () => [{ type: 'bars', labels: ['Car park', 'Garden'], series: [{ label: 'Online poll', values: [count(poll().online, (r) => r.support) / 3000, count(poll().online, (r) => !r.support) / 3000] }], percent: true }],
    },
    {
      id: 'random',
      title: 'Random phone survey',
      description: '400 randomly chosen residents.',
      blocks: () => [{ type: 'bars', labels: ['Car park', 'Garden'], series: [{ label: 'Random sample', values: [count(poll().random, (r) => r.support) / 400, count(poll().random, (r) => !r.support) / 400] }], percent: true }],
    },
    {
      id: 'profile',
      title: 'Who answered?',
      description: 'Share of respondents who drive, vs. the census.',
      blocks: () => [
        { type: 'table', head: ['Source', 'Drivers'], rows: [['Online poll', fmtPct(count(poll().online, (r) => r.driver) / 3000, 0)], ['Random survey', fmtPct(count(poll().random, (r) => r.driver) / 400, 0)], ['City census', fmtPct(CITY_DRIVER_SHARE, 0)]] },
        { type: 'note', text: 'The poll link was posted on a motoring forum.' },
      ],
    },
  ],
  tools: [
    {
      id: 'compare',
      title: 'Compare support: online vs random',
      description: 'Two-proportion test.',
      blocks: () => proportionBlocks([{ label: 'Online', successes: count(poll().online, (r) => r.support), n: 3000 }, { label: 'Random', successes: count(poll().random, (r) => r.support), n: 400 }], 'Support car park'),
    },
    {
      id: 'within',
      title: 'Support within drivers / non-drivers',
      description: 'Does each type of person answer the same way in both samples?',
      blocks: () => {
        const g = (xs: Resp[], d: boolean) => ({ successes: count(xs, (r) => r.driver === d && r.support), n: count(xs, (r) => r.driver === d) });
        return [
          { type: 'text', text: 'Drivers' },
          ...proportionBlocks([{ label: 'Online', ...g(poll().online, true) }, { label: 'Random', ...g(poll().random, true) }], 'Support car park'),
          { type: 'text', text: 'Non-drivers' },
          ...proportionBlocks([{ label: 'Online', ...g(poll().online, false) }, { label: 'Random', ...g(poll().random, false) }], 'Support car park'),
        ];
      },
    },
    {
      id: 'reweight',
      title: 'Reweight the online poll',
      description: 'Adjust the online poll to the census share of drivers.',
      blocks: () => [
        { type: 'stats', rows: [['Online poll (raw)', fmtPct(count(poll().online, (r) => r.support) / 3000)], ['Online poll reweighted to 45% drivers', fmtPct(reweighted())], ['Random survey', fmtPct(count(poll().random, (r) => r.support) / 400)]] },
        { type: 'note', text: 'Reweighting only works when you know the trait that caused the bias. Unknown biases cannot be fixed this way.' },
      ],
    },
  ],
  questions: [
    { id: 'better', prompt: 'Which estimate better reflects the whole city’s opinion?', options: [{ id: 'online', label: 'The online poll (bigger)' }, { id: 'random', label: 'The random phone survey' }], answer: 'random', points: 20, explain: 'A random sample represents the population; a self-selected one represents whoever chose to answer.' },
    {
      id: 'problem',
      prompt: 'What is the main problem with the online poll?',
      options: [
        { id: 'selection', label: 'Self-selection: drivers were heavily over-represented.' },
        { id: 'size', label: 'It was too small.' },
        { id: 'lying', label: 'People lie online.' },
      ],
      answer: 'selection',
      points: 20,
      explain: '85% of online voters drove, versus 45% of residents.',
    },
    { id: 'more', prompt: 'Would 30,000 online votes have fixed the problem?', options: yesNo('Yes', 'No'), answer: 'no', points: 15, explain: 'A bigger biased sample just gives a more precise wrong answer.' },
    {
      id: 'within',
      prompt: 'Within drivers (and within non-drivers), the two samples’ answers are…',
      options: [
        { id: 'similar', label: 'Similar — the gap comes from who answered, not how they answered.' },
        { id: 'different', label: 'Very different.' },
      ],
      answer: 'similar',
      points: 10,
      explain: 'Same kind of person, same answer; the online poll simply had far more drivers.',
    },
    {
      id: 'moe',
      prompt: 'The random survey’s 95% margin of error is roughly…',
      options: [
        { id: '1', label: '± 1 point' },
        { id: '5', label: '± 5 points' },
        { id: '20', label: '± 20 points' },
      ],
      answer: '5',
      points: 10,
      explain: 'With 400 people, a proportion near 40% has a margin of about ± 4.8 points.',
    },
  ],
  keyItems: ['evidence:online', 'evidence:random', 'evidence:profile', 'tool:compare', 'tool:within'],
  reveal: `In the simulated city, 45% of residents drive; 70% of drivers and 15% of non-drivers want the car park, so true support is ${fmtPct(TRUE_SUPPORT)}. The online poll drew 85% drivers.`,
  inspiredBy: 'The 1936 Literary Digest poll had 2.4 million responses and still wrongly predicted the US presidential election.',
  checks: () => {
    const p = poll();
    const on = count(p.online, (r) => r.support);
    const ra = count(p.random, (r) => r.support);
    const t = twoProportionTest(on, 3000, ra, 400);
    const ci = wilsonCI(ra, 400);
    return [
      { label: 'online far above random', pass: t.diff > 0.1 && t.p < 0.001 },
      { label: 'random CI covers truth', pass: ci.lower < TRUE_SUPPORT && ci.upper > TRUE_SUPPORT },
      { label: 'margin about ±5 pts', pass: (ci.upper - ci.lower) / 2 > 0.04 && (ci.upper - ci.lower) / 2 < 0.06 },
      { label: 'reweighting recovers truth', pass: Math.abs(reweighted() - TRUE_SUPPORT) < 0.04 },
    ];
  },
};

/* ───────────────────────── 012 The Hot Hand ───────────────────────── */

const longestRun = (xs: boolean[]) => {
  let best = 0;
  let cur = 0;
  for (const x of xs) {
    cur = x ? cur + 1 : 0;
    best = Math.max(best, cur);
  }
  return best;
};

const shots = once(() => {
  const rng = new Rng('case-hothand-v2');
  const seq = Array.from({ length: 1000 }, () => rng.next() < 0.47);
  const afterMakes = { n: 0, x: 0 };
  const afterMisses = { n: 0, x: 0 };
  for (let i = 3; i < seq.length; i++) {
    if (seq[i - 1] && seq[i - 2] && seq[i - 3]) {
      afterMakes.n++;
      if (seq[i]) afterMakes.x++;
    }
    if (!seq[i - 1] && !seq[i - 2] && !seq[i - 3]) {
      afterMisses.n++;
      if (seq[i]) afterMisses.x++;
    }
  }
  const sims = Array.from({ length: 2000 }, () => longestRun(Array.from({ length: 1000 }, () => rng.next() < 0.47)));
  return { seq, afterMakes, afterMisses, longest: longestRun(seq), sims };
});

export const hothandCase: CaseDef = {
  id: 'hothand',
  number: '012',
  title: 'The Hot Hand',
  category: 'society',
  difficulty: 2,
  teaser: 'Fans swear their star shooter gets "on fire". Do the shot logs agree?',
  concept: 'Streaks in random sequences and conditional probability',
  brief: [
    'Supporters of a basketball team insist their best shooter, Jay Okafor (fictional), gets a “hot hand”: after a few makes in a row, he can’t miss.',
    'You have his last 1,000 shots in order (simulated). Make = scored, miss = didn’t.',
  ],
  evidence: [
    { id: 'fans', title: 'Fan forum', description: 'What supporters say.', blocks: () => [{ type: 'text', text: '“Once Jay hits three in a row, just give him the ball — he’s on fire!”  “I saw him make 9 straight last month. That’s not random.”' }] },
    {
      id: 'log',
      title: 'Shot log summary',
      description: 'Overall accuracy and streaks.',
      blocks: () => [{ type: 'stats', rows: [['Shots', '1,000'], ['Makes', String(shots().seq.filter(Boolean).length)], ['Accuracy', fmtPct(shots().seq.filter(Boolean).length / 1000)], ['Longest run of makes', String(shots().longest)]] }],
    },
  ],
  tools: [
    {
      id: 'conditional',
      title: 'After 3 makes vs after 3 misses',
      description: 'Accuracy on the next shot, conditional on the previous three.',
      blocks: () => proportionBlocks([{ label: 'After 3 makes', successes: shots().afterMakes.x, n: shots().afterMakes.n }, { label: 'After 3 misses', successes: shots().afterMisses.x, n: shots().afterMisses.n }], 'Next shot made'),
    },
    {
      id: 'streak',
      title: 'How long are random streaks?',
      description: '2,000 simulated careers of 1,000 independent shots at the same accuracy.',
      blocks: () => {
        const s = shots().sims;
        const counts = Array.from({ length: 12 }, (_, k) => s.filter((v) => v === k + 4).length);
        return [
          { type: 'bars', labels: Array.from({ length: 12 }, (_, k) => String(k + 4)), series: [{ label: 'Simulated careers with this longest streak', values: counts }] },
          { type: 'stats', rows: [['Typical longest streak (median)', fmt(quantile(s, 0.5), 0)], ['90% of careers fall between', `${fmt(quantile(s, 0.05), 0)} and ${fmt(quantile(s, 0.95), 0)}`], ['Jay’s longest streak', String(shots().longest)]] },
        ];
      },
    },
  ],
  questions: [
    { id: 'after', prompt: 'After three makes in a row, is Jay clearly more likely to score?', options: yesNo('Yes', 'No — no clear difference'), answer: 'no', points: 25, explain: 'His accuracy after streaks of makes is about the same as after streaks of misses.' },
    { id: 'long', prompt: 'Was his longest streak unusually long for random shooting?', options: yesNo('Yes', 'No — it is typical'), answer: 'no', points: 20, explain: 'Streaks of that length are normal in 1,000 random shots at his accuracy.' },
    {
      id: 'why',
      prompt: 'Why do fans see “hot streaks”?',
      options: [
        { id: 'intuition', label: 'Random sequences contain longer streaks than our intuition expects, and we remember them.' },
        { id: 'real', label: 'Because the hot hand is real for this player.' },
        { id: 'refs', label: 'Referee bias.' },
      ],
      answer: 'intuition',
      points: 15,
      explain: 'People expect randomness to alternate more than it does.',
    },
    {
      id: 'general',
      prompt: 'Does this case prove that hot hands never exist in sport?',
      options: yesNo('Yes', 'No — it only shows no evidence for one player in these data'),
      answer: 'no',
      points: 10,
      explain: 'Research on real players is debated; this dataset alone can’t settle the question for everyone.',
    },
  ],
  keyItems: ['evidence:fans', 'evidence:log', 'tool:conditional', 'tool:streak'],
  reveal: 'Every simulated shot had the same 47% chance, completely independent of previous shots. There was no hot hand to find.',
  inspiredBy: 'Gilovich, Vallone & Tversky (1985) studied the hot hand; later work by Miller & Sanjurjo (2018) reopened the debate.',
  checks: () => {
    const s = shots();
    const t = twoProportionTest(s.afterMakes.x, s.afterMakes.n, s.afterMisses.x, s.afterMisses.n);
    return [
      { label: 'no conditional difference', pass: t.p > 0.3 },
      { label: 'longest streak typical', pass: s.longest >= quantile(s.sims, 0.05) && s.longest <= quantile(s.sims, 0.95) },
    ];
  },
};

/* ───────────────────────── 013 The Default Option ───────────────────────── */

const pension = once(() => {
  const rng = new Rng('case-default-v1');
  const person = (optOut: boolean) => {
    const age = Math.round(rng.normal(31, 7));
    const salary = Math.round(rng.normal(38000, 9000) / 100) * 100;
    const p = optOut ? 0.88 : 0.33 + (salary - 38000) / 90000;
    return { age, salary, enrolled: rng.next() < Math.max(0.02, Math.min(0.98, p)) };
  };
  return { optIn: Array.from({ length: 1000 }, () => person(false)), optOut: Array.from({ length: 1000 }, () => person(true)) };
});

export const defaultCase: CaseDef = {
  id: 'default',
  number: '013',
  title: 'The Default Option',
  category: 'society',
  difficulty: 1,
  teaser: 'Same pension, same people — just a different box ticked by default.',
  concept: 'Randomised experiments can show causation',
  brief: [
    'A large employer (fictional) wanted more staff saving for retirement. For one year, every new hire was randomly assigned — by a computer coin flip — to one of two forms:',
    'Opt-in: “Tick this box to join the pension.”  Opt-out: “You’ve been enrolled — tick this box to leave.” The pension was otherwise identical. You have six-month enrolment data (simulated).',
  ],
  evidence: [
    { id: 'memo', title: 'HR memo', description: 'How the forms were assigned.', blocks: () => [{ type: 'text', text: 'Each new hire was assigned form A (opt-in) or form B (opt-out) by a random number generator at the moment their contract was created. Managers could not influence the assignment.' }] },
    {
      id: 'results',
      title: 'Enrolment after six months',
      description: 'Share of staff in the pension.',
      blocks: () => [{ type: 'bars', labels: ['Opt-in form', 'Opt-out form'], series: [{ label: 'Enrolled', values: [count2(pension().optIn) / 1000, count2(pension().optOut) / 1000] }], percent: true }],
    },
    {
      id: 'balance',
      title: 'Who got which form',
      description: 'Age and salary in each group.',
      blocks: () => [summaryBlock([{ label: 'Opt-in · age', values: pension().optIn.map((p) => p.age) }, { label: 'Opt-out · age', values: pension().optOut.map((p) => p.age) }, { label: 'Opt-in · salary', values: pension().optIn.map((p) => p.salary) }, { label: 'Opt-out · salary', values: pension().optOut.map((p) => p.salary) }], 0)],
    },
  ],
  tools: [
    { id: 'effect', title: 'Compare enrolment', description: 'Two-proportion test, opt-out vs opt-in.', blocks: () => proportionBlocks([{ label: 'Opt-out', successes: count2(pension().optOut), n: 1000 }, { label: 'Opt-in', successes: count2(pension().optIn), n: 1000 }], 'Enrolled') },
    {
      id: 'balanceTest',
      title: 'Balance check',
      description: 'Were the groups comparable? (Welch t-tests)',
      blocks: () => [
        { type: 'text', text: 'Age' },
        ...welchBlocks('opt-out', pension().optOut.map((p) => p.age), 'opt-in', pension().optIn.map((p) => p.age), ' yrs'),
        { type: 'text', text: 'Salary' },
        ...welchBlocks('opt-out', pension().optOut.map((p) => p.salary), 'opt-in', pension().optIn.map((p) => p.salary), '', 0),
      ],
    },
  ],
  questions: [
    { id: 'effect', prompt: 'Did the form type change how many people enrolled?', options: yesNo('Yes, hugely', 'No'), answer: 'yes', points: 15, explain: 'Enrolment was far higher with the opt-out form.' },
    {
      id: 'causal',
      prompt: 'Can we conclude the form caused the difference?',
      options: [
        { id: 'yes', label: 'Yes — forms were randomly assigned, so the groups were alike in everything except the form.' },
        { id: 'no', label: 'No — correlation never shows causation.' },
        { id: 'small', label: 'No — the sample is too small.' },
      ],
      answer: 'yes',
      points: 25,
      explain: 'Randomisation is what makes causal conclusions possible: it balances known and unknown factors.',
    },
    {
      id: 'size',
      prompt: 'Roughly how big is the effect?',
      options: [
        { id: '5', label: 'About 5 percentage points' },
        { id: '55', label: 'About 55 percentage points' },
        { id: '90', label: 'About 90 percentage points' },
      ],
      answer: '55',
      points: 10,
      explain: 'Roughly a third enrol when they must opt in, versus nearly nine in ten when enrolled by default.',
    },
    { id: 'balance', prompt: 'Were the two groups similar in age and salary?', options: yesNo('Yes', 'No'), answer: 'yes', points: 10, explain: 'No meaningful differences — as randomisation should produce.' },
    {
      id: 'why',
      prompt: 'Why do defaults have such a strong effect?',
      options: [
        { id: 'inertia', label: 'People tend to stick with whatever is pre-selected — inertia and effort.' },
        { id: 'read', label: 'People read the forms more carefully.' },
        { id: 'pay', label: 'Opt-out staff were paid more.' },
      ],
      answer: 'inertia',
      points: 10,
      explain: 'Changing a default takes effort, and defaults can feel like a recommendation.',
    },
  ],
  keyItems: ['evidence:memo', 'evidence:results', 'evidence:balance', 'tool:effect', 'tool:balanceTest'],
  reveal: 'In the simulation, opt-out staff stayed enrolled with probability 0.88; opt-in staff joined with probability around 0.33 (slightly higher for higher salaries). Age and salary were drawn the same way for both groups.',
  inspiredBy: 'Madrian & Shea (2001) documented this effect in real US 401(k) plans; the UK’s pension auto-enrolment builds on it.',
  checks: () => {
    const p = pension();
    const t = twoProportionTest(count2(p.optOut), 1000, count2(p.optIn), 1000);
    return [
      { label: 'large significant effect', pass: t.p < 0.001 && t.diff > 0.45 && t.diff < 0.65 },
      { label: 'ages balanced', pass: welchTTest(p.optOut.map((x) => x.age), p.optIn.map((x) => x.age)).p > 0.05 },
      { label: 'salaries balanced', pass: welchTTest(p.optOut.map((x) => x.salary), p.optIn.map((x) => x.salary)).p > 0.05 },
    ];
  },
};

function count2(xs: { enrolled: boolean }[]) {
  return xs.filter((x) => x.enrolled).length;
}

export const societyCases = [surveyCase, hothandCase, defaultCase];
