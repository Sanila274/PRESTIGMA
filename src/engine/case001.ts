/**
 * Investigation CASE 001 — The Unusual Hospital Ward (fictional, SIMULATED data).
 *
 * Generating process (hidden from the player, revealed at the end):
 *   wait = 35 + 0.6·(patients − 80) − 2.0·(nurses − 12) + 8·season + noise
 * where season rises from 0 (1 Sep) to 1 (30 Nov) in BOTH years.
 * This year patient volume is higher and rises faster; staffing is unchanged.
 * So: volume is the main driver of the increase, seasonality contributes,
 * and there was no staffing shortage. Tests confirm the data support this key.
 */
import { Rng } from './rng';

export const CASE_DAYS = 91; // 1 Sep – 30 Nov
const MONTH_STARTS = [0, 30, 61]; // Sep 1, Oct 1, Nov 1 (day index)
export const MONTHS = ['Sep', 'Oct', 'Nov'] as const;

export interface WardDay {
  day: number;
  month: (typeof MONTHS)[number];
  patients: number;
  nurses: number;
  wait: number; // mean waiting time (minutes)
}

export interface CaseData {
  thisYear: WardDay[];
  lastYear: WardDay[];
}

export function monthOf(day: number): (typeof MONTHS)[number] {
  return day >= MONTH_STARTS[2] ? 'Nov' : day >= MONTH_STARTS[1] ? 'Oct' : 'Sep';
}

function generateYear(rng: Rng, volBase: number, volRise: number): WardDay[] {
  return Array.from({ length: CASE_DAYS }, (_, day) => {
    const season = day / (CASE_DAYS - 1);
    const patients = Math.round(volBase + volRise * season + rng.normal(0, 6));
    const nurses = Math.max(9, Math.min(15, Math.round(12 + rng.normal(0, 1))));
    const wait = 35 + 0.6 * (patients - 80) - 2.0 * (nurses - 12) + 8 * season + rng.normal(0, 5);
    return { day, month: monthOf(day), patients, nurses, wait: +wait.toFixed(1) };
  });
}

let cached: CaseData | null = null;
export function getCase001Data(): CaseData {
  if (cached) return cached;
  const rng = new Rng('CASE-001-hospital-ward-v1');
  const lastYear = generateYear(rng, 80, 10);
  const thisYear = generateYear(rng, 88, 18);
  cached = { thisYear, lastYear };
  return cached;
}

export type Variable = 'wait' | 'patients' | 'nurses';
export const VARIABLE_LABEL: Record<Variable, string> = {
  wait: 'Mean waiting time (min)',
  patients: 'Patients per day',
  nurses: 'Nurses on shift',
};

/* ---------- Evidence & report structure ---------- */

export const EVIDENCE = [
  { id: 'wait', title: 'Waiting-time records', description: 'Daily mean waiting time, Sep–Nov this year.' },
  { id: 'nurses', title: 'Staffing schedules', description: 'Nurses on shift each day.' },
  { id: 'patients', title: 'Patient volumes', description: 'Patients seen each day.' },
  { id: 'lastYear', title: 'Previous-year records', description: 'The same three measures for Sep–Nov last year.' },
] as const;

export type EvidenceId = (typeof EVIDENCE)[number]['id'];

export const TOOLS = [
  { id: 'summary', title: 'Mean, median & spread', skill: 'Describe typical values and variability by month.' },
  { id: 'compare', title: 'Compare years (t-test)', skill: 'Is this year different from last year? Welch two-sample t-test.' },
  { id: 'correlation', title: 'Correlation', skill: 'Strength and direction of association with waiting time.' },
  { id: 'regression', title: 'Regression', skill: 'Waiting time modelled on patients and nurses together.' },
] as const;
export type ToolId = (typeof TOOLS)[number]['id'];

export type Verdict = 'supported' | 'not-supported' | 'unclear';

export interface ReportQuestion {
  id: string;
  prompt: string;
  options: { id: string; label: string }[];
  multi?: boolean;
}

export const HYPOTHESES = [
  { id: 'H1', text: 'Staffing shortages contributed to longer waiting times.' },
  { id: 'H2', text: 'Increased patient volume contributed to longer waiting times.' },
  { id: 'H3', text: 'Seasonal variation explains some of the increase.' },
] as const;

export const VERDICT_OPTIONS: { id: Verdict; label: string }[] = [
  { id: 'supported', label: 'Supported' },
  { id: 'not-supported', label: 'Not supported' },
  { id: 'unclear', label: 'Unclear' },
];

export const OVERALL_OPTIONS = [
  { id: 'A', label: 'Staff shortages caused the increase.' },
  { id: 'B', label: 'Higher patient volume is the main factor, with a seasonal rise also contributing; staffing did not change.' },
  { id: 'C', label: 'It is purely seasonal — the same thing happens every autumn.' },
  { id: 'D', label: 'Nothing can be concluded from these data.' },
];

export const CAUSATION_OPTIONS = [
  { id: 'proven', label: 'Yes — the regression proves volume caused it.' },
  { id: 'consistent', label: 'No — the evidence is observational. The association is strong and consistent with a causal effect, but unmeasured factors could contribute.' },
  { id: 'none', label: 'No — there is no relationship between volume and waiting time.' },
];

export const FURTHER_DATA_OPTIONS = [
  { id: 'acuity', label: 'Patient severity / triage mix', useful: true },
  { id: 'hourly', label: 'Arrival times by hour', useful: true },
  { id: 'skill', label: 'Staff experience and sickness absence', useful: true },
  { id: 'beds', label: 'Bed availability / discharge delays', useful: true },
  { id: 'parking', label: 'Car-park revenue', useful: false },
  { id: 'paint', label: 'Colour of the waiting-room walls', useful: false },
];

export interface Report {
  verdicts: Record<string, Verdict | undefined>;
  overall?: string;
  causation?: string;
  further: string[];
}

export const ANSWER_KEY = {
  verdicts: { H1: 'not-supported', H2: 'supported', H3: 'supported' } as Record<string, Verdict>,
  overall: 'B',
  causation: 'consistent',
};

export interface CaseScore {
  total: number;
  conclusion: number; // out of 60
  method: number; // out of 25
  reasoning: number; // out of 15
  feedback: string[];
}

/** Deterministic scoring: conclusions 60, method 25, causal reasoning & further data 15. */
export function scoreCase(report: Report, inspected: Set<string>): CaseScore {
  const feedback: string[] = [];
  let conclusion = 0;
  for (const h of HYPOTHESES) {
    const v = report.verdicts[h.id];
    if (v === ANSWER_KEY.verdicts[h.id]) conclusion += 12;
    else if (v === 'unclear') conclusion += 4;
  }
  if (report.overall === ANSWER_KEY.overall) conclusion += 24;

  if (report.verdicts.H1 !== 'not-supported')
    feedback.push('Staffing: nurses per shift were about the same as last year, so a shortage cannot explain the increase — even though, day to day, fewer nurses does mean slightly longer waits.');
  if (report.verdicts.H2 !== 'supported') feedback.push('Volume: patient numbers were clearly higher than last year and strongly associated with waiting time, even after accounting for staffing.');
  if (report.verdicts.H3 !== 'supported') feedback.push('Season: waiting times also rose from September to November last year, so part of the rise is a recurring autumn pattern.');

  const evidenceIds = ['wait', 'nurses', 'patients', 'lastYear'];
  const toolIds = ['summary', 'compare', 'correlation', 'regression'];
  const ev = evidenceIds.filter((e) => inspected.has(`evidence:${e}`)).length;
  const tl = toolIds.filter((t) => inspected.has(`tool:${t}`)).length;
  const method = Math.round((ev / evidenceIds.length) * 13 + (tl / toolIds.length) * 12);
  if (!inspected.has('evidence:lastYear')) feedback.push('Comparing with last year is key: without a baseline you cannot separate a seasonal pattern from a genuine change.');
  if (!inspected.has('tool:regression')) feedback.push('A regression with both patients and nurses shows each factor’s association while holding the other constant.');

  let reasoning = 0;
  if (report.causation === ANSWER_KEY.causation) reasoning += 9;
  else feedback.push('Observational data can show strong, consistent associations, but cannot by themselves prove cause and effect.');
  const useful = report.further.filter((id) => FURTHER_DATA_OPTIONS.find((o) => o.id === id)?.useful).length;
  const useless = report.further.filter((id) => !FURTHER_DATA_OPTIONS.find((o) => o.id === id)?.useful).length;
  reasoning += Math.max(0, Math.min(6, useful * 2 - useless * 3));

  return { total: conclusion + method + reasoning, conclusion, method, reasoning, feedback };
}

export const CASE_REVEAL =
  'These data were simulated. Waiting time was generated as 35 + 0.6 × (patients − 80) − 2 × (nurses − 12) + a seasonal rise of 8 minutes from September to November, plus random noise. This year’s patient numbers started higher and rose faster; staffing was generated identically in both years.';
