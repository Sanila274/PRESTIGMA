/**
 * Probability Lab — experiments with exact theoretical probabilities and
 * seeded simulations, so players can compare theory with observed frequencies.
 */
import { Rng } from './rng';

export interface Outcome {
  label: string;
  p: number; // theoretical probability
}

export interface Experiment {
  id: string;
  title: string;
  description: string;
  outcomes: Outcome[];
  simulate: (rng: Rng) => number; // returns outcome index
  question: { prompt: string; options: string[]; answerIndex: number; explanation: string };
}

function birthdayNoMatch(n: number): number {
  let p = 1;
  for (let i = 0; i < n; i++) p *= (365 - i) / 365;
  return p;
}

const pBday = 1 - birthdayNoMatch(23);

export const EXPERIMENTS: Experiment[] = [
  {
    id: 'coin',
    title: 'Fair coin',
    description: 'Flip a fair coin. Watch how the proportion of heads settles as the number of flips grows (the law of large numbers).',
    outcomes: [
      { label: 'Heads', p: 0.5 },
      { label: 'Tails', p: 0.5 },
    ],
    simulate: (r) => (r.next() < 0.5 ? 0 : 1),
    question: {
      prompt: 'After 5 heads in a row, what is the chance the next flip is heads?',
      options: ['Less than 50%', 'Exactly 50%', 'More than 50%'],
      answerIndex: 1,
      explanation: 'Flips are independent. Expecting tails to be "due" is the gambler’s fallacy.',
    },
  },
  {
    id: 'dice',
    title: 'Sum of two dice',
    description: 'Roll two fair dice and add them. Some totals can be made in more ways than others.',
    outcomes: Array.from({ length: 11 }, (_, i) => {
      const s = i + 2;
      return { label: String(s), p: (6 - Math.abs(s - 7)) / 36 };
    }),
    simulate: (r) => r.int(1, 6) + r.int(1, 6) - 2,
    question: {
      prompt: 'Which total is most likely?',
      options: ['2', '7', '12', 'All equally likely'],
      answerIndex: 1,
      explanation: '7 can be made 6 ways out of 36 (1+6, 2+5, 3+4, 4+3, 5+2, 6+1): probability 1/6.',
    },
  },
  {
    id: 'monty',
    title: 'Monty Hall (switch)',
    description: 'Three doors, one car. You pick a door; the host opens another door with a goat and offers a switch. This simulation always switches.',
    outcomes: [
      { label: 'Win (switch)', p: 2 / 3 },
      { label: 'Lose', p: 1 / 3 },
    ],
    simulate: (r) => {
      const car = r.int(0, 2);
      const pick = r.int(0, 2);
      // Switching wins exactly when the first pick was wrong.
      return pick !== car ? 0 : 1;
    },
    question: {
      prompt: 'If you always switch, how often do you win?',
      options: ['1/3', '1/2', '2/3'],
      answerIndex: 2,
      explanation: 'Your first pick is wrong 2/3 of the time, and in exactly those cases switching wins.',
    },
  },
  {
    id: 'birthday',
    title: 'Birthday problem (23 people)',
    description: 'In a room of 23 people (365 equally likely birthdays), do at least two share a birthday?',
    outcomes: [
      { label: 'Shared birthday', p: pBday },
      { label: 'All different', p: 1 - pBday },
    ],
    simulate: (r) => {
      const seen = new Set<number>();
      for (let i = 0; i < 23; i++) {
        const d = r.int(1, 365);
        if (seen.has(d)) return 0;
        seen.add(d);
      }
      return 1;
    },
    question: {
      prompt: 'Roughly how likely is a shared birthday among 23 people?',
      options: ['About 6%', 'About 25%', 'About 50%', 'About 90%'],
      answerIndex: 2,
      explanation: `The exact probability is ${(pBday * 100).toFixed(1)}%. There are 253 different pairs of people, which is why it is higher than intuition suggests.`,
    },
  },
];

export function runSimulation(exp: Experiment, trials: number, seed: string): number[] {
  const rng = new Rng(`lab:${exp.id}:${seed}`);
  const counts = new Array(exp.outcomes.length).fill(0);
  for (let i = 0; i < trials; i++) counts[exp.simulate(rng)]++;
  return counts;
}
