/**
 * Pattern Hunter — numerical sequences.
 * Each puzzle is produced from a known rule template, so the intended answer is
 * computed (never guessed) and the explanation describes the true rule.
 */
import { Rng } from './rng';

export interface SequencePuzzle {
  kind: 'sequence';
  id: string;
  tier: number;
  shown: number[];
  answer: number;
  rule: string; // formula-style statement of the rule
  explanation: string;
  hint: string;
}

type Template = (rng: Rng) => { terms: number[]; rule: string; explanation: string; hint: string };

const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97];

const take = (len: number, f: (n: number) => number) => Array.from({ length: len }, (_, i) => f(i));

function recurrence(len: number, start: number[], step: (prev: number[]) => number): number[] {
  const out = start.slice();
  while (out.length < len) out.push(step(out));
  return out.slice(0, len);
}

const TEMPLATES: Record<number, Template[]> = {
  1: [
    (r) => {
      const a = r.int(1, 20);
      const d = r.pick([2, 3, 4, 5, 6, 7, 9, 11, -3, -4]);
      return { terms: take(6, (n) => a + n * d), rule: `a(n+1) = a(n) ${d > 0 ? '+' : '−'} ${Math.abs(d)}`, explanation: `Each term ${d > 0 ? 'adds' : 'subtracts'} ${Math.abs(d)} — an arithmetic sequence with constant difference ${d}.`, hint: 'Look at the difference between neighbouring terms.' };
    },
    (r) => {
      const a = r.int(1, 5);
      const q = r.pick([2, 3]);
      return { terms: take(6, (n) => a * q ** n), rule: `a(n+1) = ${q} × a(n)`, explanation: `Each term is multiplied by ${q} — a geometric sequence with ratio ${q}.`, hint: 'Try dividing each term by the one before it.' };
    },
    (r) => {
      const k = r.int(1, 4);
      return { terms: take(6, (n) => (n + k) ** 2), rule: 'a(n) = n²', explanation: `These are consecutive square numbers starting from ${k}² = ${k * k}.`, hint: 'Do any of these numbers look like perfect squares?' };
    },
    (r) => {
      const a = r.int(2, 15);
      const d1 = r.int(2, 6);
      const d2 = r.int(1, 3);
      return { terms: recurrence(7, [a], (p) => p[p.length - 1] + (p.length % 2 === 1 ? d1 : -d2)), rule: `alternately +${d1}, −${d2}`, explanation: `The steps alternate: add ${d1}, then subtract ${d2}, and repeat.`, hint: 'The differences follow a repeating cycle.' };
    },
  ],
  2: [
    (r) => {
      const a = r.int(1, 4);
      const d0 = r.int(1, 4);
      const dd = r.int(1, 3);
      return { terms: take(6, (n) => a + d0 * n + (dd * n * (n - 1)) / 2), rule: `differences grow by ${dd}`, explanation: `The differences are ${d0}, ${d0 + dd}, ${d0 + 2 * dd}, … — they increase by ${dd} each time (a quadratic sequence).`, hint: 'Write down the differences, then the differences of the differences.' };
    },
    (r) => {
      const a = r.int(1, 5);
      const b = r.int(1, 6);
      return { terms: recurrence(7, [a, b], (p) => p[p.length - 1] + p[p.length - 2]), rule: 'a(n+1) = a(n) + a(n−1)', explanation: 'Each term is the sum of the previous two (a Fibonacci-type sequence).', hint: 'Compare each term with the two before it.' };
    },
    (r) => {
      const k = r.pick([2, 3]);
      const c = r.pick([1, 2, -1]);
      const a = r.int(1, 4);
      return { terms: recurrence(6, [a], (p) => k * p[p.length - 1] + c), rule: `a(n+1) = ${k}·a(n) ${c >= 0 ? '+' : '−'} ${Math.abs(c)}`, explanation: `Multiply the previous term by ${k}, then ${c >= 0 ? 'add' : 'subtract'} ${Math.abs(c)}.`, hint: 'The terms roughly double or triple — check what is added after multiplying.' };
    },
    (r) => {
      const k = r.int(1, 3);
      return { terms: take(6, (n) => ((n + k) * (n + k + 1)) / 2), rule: 'triangular numbers n(n+1)/2', explanation: `These are triangular numbers: 1, 3, 6, 10, 15, … starting from position ${k}.`, hint: 'The gaps go up by one each time.' };
    },
  ],
  3: [
    (r) => {
      const s = r.int(0, 8);
      return { terms: PRIMES.slice(s, s + 6), rule: 'consecutive primes', explanation: 'These are consecutive prime numbers — each has no divisors other than 1 and itself.', hint: 'None of these numbers (beyond 2) can be split into equal groups.' };
    },
    (r) => {
      const k = r.int(1, 3);
      return { terms: take(6, (n) => (n + k) ** 3), rule: 'a(n) = n³', explanation: `Consecutive cube numbers from ${k}³.`, hint: 'Think about powers higher than squares.' };
    },
    (r) => {
      const a = r.int(1, 9);
      const d = r.int(2, 5);
      const b = r.int(20, 40);
      const e = r.int(1, 3);
      // two interleaved arithmetic sequences
      return { terms: take(8, (n) => (n % 2 === 0 ? a + (n / 2) * d : b - ((n - 1) / 2) * e)), rule: 'two interleaved sequences', explanation: `Odd positions rise by ${d} (${a}, ${a + d}, …); even positions fall by ${e} (${b}, ${b - e}, …).`, hint: 'Look at every second term separately.' };
    },
    (r) => {
      const k = r.int(1, 3);
      return { terms: take(6, (n) => (n + k) ** 2 + (n + k)), rule: 'a(n) = n² + n', explanation: `Each term is n² + n = n(n+1), for n = ${k}, ${k + 1}, …`, hint: 'Each term is a product of two consecutive integers.' };
    },
  ],
  4: [
    (r) => {
      const a = r.int(2, 9);
      return { terms: recurrence(7, [a], (p) => p[p.length - 1] + PRIMES[p.length - 1]), rule: 'add consecutive primes', explanation: 'The differences are the primes 2, 3, 5, 7, 11, …', hint: 'The differences are special numbers.' };
    },
    (r) => {
      const a = r.int(1, 3);
      return { terms: recurrence(6, [a], (p) => p[p.length - 1] * (p.length + 1)), rule: 'a(n+1) = (n+1)·a(n)', explanation: 'Multiply by 2, then 3, then 4, … (a factorial-type growth).', hint: 'Find the ratio between terms — it changes steadily.' };
    },
    (r) => {
      const m = r.pick([5, 7, 9, 11]);
      const k = m === 9 ? r.pick([2, 4]) : r.int(2, 4);
      const a = r.int(1, m - 1);
      return { terms: recurrence(8, [a], (p) => (p[p.length - 1] * k) % m), rule: `a(n+1) = ${k}·a(n) mod ${m}`, explanation: `Multiply by ${k} and keep the remainder after dividing by ${m} (modular arithmetic).`, hint: `All values stay below ${m}.` };
    },
  ],
  5: [
    (r) => {
      const a = r.int(1, 3);
      const b = r.int(1, 3);
      const c = r.int(1, 3);
      return { terms: recurrence(8, [a, b, c], (p) => p[p.length - 1] + p[p.length - 2] + p[p.length - 3]), rule: 'a(n+1) = a(n) + a(n−1) + a(n−2)', explanation: 'Each term is the sum of the previous three (a "tribonacci" sequence).', hint: 'Two previous terms are not enough this time.' };
    },
    (r) => {
      const k = r.int(1, 2);
      return { terms: take(6, (n) => 2 ** (n + k) - (n + k)), rule: 'a(n) = 2ⁿ − n', explanation: `Each term is 2ⁿ − n for n = ${k}, ${k + 1}, …`, hint: 'Compare the terms with powers of two.' };
    },
    (r) => {
      const s = r.int(0, 4);
      return { terms: take(6, (n) => PRIMES[s + n] * PRIMES[s + n + 1]), rule: 'products of consecutive primes', explanation: 'Each term multiplies two consecutive primes (e.g. 2×3, 3×5, 5×7…).', hint: 'Try factorising each number.' };
    },
  ],
};

export function generateSequence(tier: number, seed: string): SequencePuzzle {
  const t = Math.max(1, Math.min(5, Math.round(tier)));
  const rng = new Rng(`seq:${seed}:${t}`);
  const tpl = rng.pick(TEMPLATES[t]);
  const { terms, rule, explanation, hint } = tpl(rng);
  return { kind: 'sequence', id: `seq-${t}-${seed}`, tier: t, shown: terms.slice(0, -1), answer: terms[terms.length - 1], rule, explanation, hint };
}

export function checkSequence(p: SequencePuzzle, input: string): boolean {
  const v = Number(input.trim().replace('−', '-'));
  return Number.isFinite(v) && v === p.answer;
}

export const SEQUENCE_TEMPLATE_COUNT = Object.values(TEMPLATES).reduce((s, a) => s + a.length, 0);
export const _templatesForTest = TEMPLATES;
