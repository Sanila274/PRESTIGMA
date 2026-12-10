/**
 * Progress & adaptive difficulty. Pure functions over the stored result
 * history, so behaviour is predictable and testable.
 * Scores describe performance inside the game only — not intelligence.
 */
import { Rng } from './rng';

export type Mode = 'sequence' | 'visual' | 'signal' | 'anomaly' | 'lab' | 'case' | 'whodunit' | 'rsquared';

export const MODE_INFO: Record<Mode, { title: string; skill: Skill }> = {
  sequence: { title: 'Number sequences', skill: 'numerical' },
  visual: { title: 'Visual matrices', skill: 'pattern' },
  signal: { title: 'Signal or Noise', skill: 'statistical' },
  anomaly: { title: 'Find the anomaly', skill: 'statistical' },
  lab: { title: 'Probability Lab', skill: 'probability' },
  case: { title: 'Investigations', skill: 'evidence' },
  whodunit: { title: 'Whodunit', skill: 'deduction' },
  rsquared: { title: 'Guess the (√r²)²', skill: 'statistical' },
};

export type Skill = 'numerical' | 'pattern' | 'statistical' | 'probability' | 'evidence' | 'deduction';
export const SKILL_LABEL: Record<Skill, string> = {
  numerical: 'Numerical reasoning',
  pattern: 'Pattern recognition',
  statistical: 'Statistical reasoning',
  probability: 'Probability',
  evidence: 'Evidence interpretation',
  deduction: 'Logical deduction',
};

export interface ResultRecord {
  id?: number;
  mode: Mode;
  tier: number;
  score: number; // 0–100
  correct: boolean;
  createdAt: number; // epoch ms
  daily: string | null; // YYYY-MM-DD when part of the daily challenge
  ref?: string | null; // e.g. investigation case id
}

/**
 * Replays history: three consecutive scores ≥ 80 → tier up; two consecutive
 * scores < 40 → tier down. Tiers range 1–5.
 */
export function currentTier(history: ResultRecord[], mode: Mode): number {
  let tier = 1;
  let good = 0;
  let bad = 0;
  const rows = history.filter((r) => r.mode === mode).sort((a, b) => a.createdAt - b.createdAt);
  for (const r of rows) {
    if (r.tier !== tier) {
      // result recorded at a different tier (e.g. daily) — still counts but streaks restart
      good = 0;
      bad = 0;
    }
    if (r.score >= 80) {
      good++;
      bad = 0;
    } else if (r.score < 40) {
      bad++;
      good = 0;
    } else {
      good = 0;
      bad = 0;
    }
    if (good >= 3 && tier < 5) {
      tier++;
      good = 0;
    }
    if (bad >= 2 && tier > 1) {
      tier--;
      bad = 0;
    }
  }
  return tier;
}

export function localDateKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const DAILY_MODES: Mode[] = ['sequence', 'visual', 'signal', 'anomaly'];

export function dailyMode(dateKey: string): Mode {
  return new Rng(`daily-mode:${dateKey}`).pick(DAILY_MODES);
}

export function dailyStreak(history: ResultRecord[], today: string): number {
  const days = new Set(history.filter((r) => r.daily).map((r) => r.daily as string));
  let streak = 0;
  const d = new Date(`${today}T12:00:00`);
  if (!days.has(today)) d.setDate(d.getDate() - 1); // streak still alive if today not yet played
  while (days.has(localDateKey(d))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

export interface SkillStat {
  skill: Skill;
  attempts: number;
  avgScore: number;
}

export function skillStats(history: ResultRecord[]): SkillStat[] {
  return (Object.keys(SKILL_LABEL) as Skill[]).map((skill) => {
    const rows = history.filter((r) => MODE_INFO[r.mode].skill === skill);
    const avg = rows.length ? rows.reduce((s, r) => s + r.score, 0) / rows.length : 0;
    return { skill, attempts: rows.length, avgScore: avg };
  });
}
