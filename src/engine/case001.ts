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

export const CASE_REVEAL =
  'These data were simulated. Waiting time was generated as 35 + 0.6 × (patients − 80) − 2 × (nurses − 12) + a seasonal rise of 8 minutes from September to November, plus random noise. This year’s patient numbers started higher and rose faster; staffing was generated identically in both years.';
