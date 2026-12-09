/**
 * Investigation framework. A case is pure data + functions:
 *  - evidence and tools return display "blocks" computed by the stats engine
 *  - questions have fixed answer keys
 *  - checks() prove the simulated data really support those keys (run in tests)
 */

export type Category = 'crime' | 'medicine' | 'markets' | 'society' | 'biology' | 'physics';

export const CATEGORY_INFO: Record<Category, { label: string; color: string }> = {
  crime: { label: 'Crime & forensics', color: '#F87171' },
  medicine: { label: 'Medicine & health', color: '#2DD4BF' },
  markets: { label: 'Markets & money', color: '#F5B84B' },
  society: { label: 'Society & behaviour', color: '#F472B6' },
  biology: { label: 'Biology', color: '#34D399' },
  physics: { label: 'Physics', color: '#60A5FA' },
};

export const CATEGORY_ORDER: Category[] = ['crime', 'medicine', 'markets', 'society', 'biology', 'physics'];

export type Block =
  | { type: 'text'; text: string }
  | { type: 'note'; text: string }
  | { type: 'stats'; rows: [string, string][] }
  | { type: 'table'; head: string[]; rows: string[][] }
  | { type: 'line'; series: { label: string; values: number[]; color?: string }[]; xTicks?: { at: number; label: string }[]; yLabel?: string }
  | { type: 'scatter'; x: number[]; y: number[]; xLabel: string; yLabel: string; fit?: { slope: number; intercept: number } }
  | { type: 'bars'; labels: string[]; series: { label: string; values: number[]; color?: string }[]; percent?: boolean; yLabel?: string };

export interface Item {
  id: string;
  title: string;
  description: string;
  blocks: () => Block[];
}

export interface Question {
  id: string;
  prompt: string;
  options: { id: string; label: string }[];
  /** single answer id, or array of correct ids for multi-select */
  answer: string | string[];
  multi?: boolean;
  points: number;
  /** shown after submitting — why the right answer is right */
  explain: string;
}

export interface Check {
  label: string;
  pass: boolean;
}

export interface CaseDef {
  id: string;
  number: string; // e.g. "001"
  title: string;
  category: Category;
  difficulty: 1 | 2 | 3;
  teaser: string;
  brief: string[];
  concept: string; // the statistical idea the case teaches
  evidence: Item[];
  tools: Item[];
  questions: Question[];
  /** ids ("evidence:x" / "tool:y") a careful investigator should inspect */
  keyItems: string[];
  reveal: string;
  inspiredBy?: string;
  checks: () => Check[];
}

export const DIFFICULTY_LABEL = { 1: 'Foundation', 2: 'Intermediate', 3: 'Advanced' } as const;

export type Answers = Record<string, string | string[] | undefined>;

export interface CaseScore {
  total: number;
  conclusions: number; // out of 75
  method: number; // out of 25
  perQuestion: { id: string; earned: number; max: number }[];
}

export function questionScore(q: Question, given: string | string[] | undefined): number {
  if (given === undefined) return 0;
  if (!q.multi) return given === q.answer ? q.points : 0;
  const correct = new Set(q.answer as string[]);
  const sel = (given as string[]) ?? [];
  const right = sel.filter((s) => correct.has(s)).length;
  const wrong = sel.length - right;
  return Math.max(0, (q.points * (right - wrong)) / correct.size);
}

/** Conclusions are worth 75 points, method (inspecting the key evidence/tools) 25. */
export function scoreCase(c: CaseDef, answers: Answers, inspected: Set<string>): CaseScore {
  const maxPts = c.questions.reduce((s, q) => s + q.points, 0);
  const perQuestion = c.questions.map((q) => ({ id: q.id, earned: questionScore(q, answers[q.id]), max: q.points }));
  const conclusions = Math.round((75 * perQuestion.reduce((s, q) => s + q.earned, 0)) / maxPts);
  const seen = c.keyItems.filter((k) => inspected.has(k)).length;
  const method = Math.round((25 * seen) / Math.max(1, c.keyItems.length));
  return { total: conclusions + method, conclusions, method, perQuestion };
}

/** Memoise a data generator so each case's simulated data is built once. */
export function once<T>(f: () => T): () => T {
  let v: T | undefined;
  return () => (v === undefined ? (v = f()) : v);
}

export const yesNo = (yes: string, no: string) => [
  { id: 'yes', label: yes },
  { id: 'no', label: no },
];
