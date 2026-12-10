/**
 * Daily Gauntlet — five rounds from different games, the same for everyone on
 * a given date. Difficulty climbs round by round and across the week
 * (gentle on Monday, brutal at the weekend).
 */
import { Rng } from './rng';
import type { Difficulty } from './whodunit';

export type RoundGame = 'sequence' | 'visual' | 'rsquared' | 'signal' | 'anomaly' | 'whodunit';

export const ROUND_LABEL: Record<RoundGame, string> = {
  sequence: 'Number sequence',
  visual: 'Visual matrix',
  rsquared: 'Guess the (√r²)²',
  signal: 'Signal or Noise',
  anomaly: 'Find the anomaly',
  whodunit: 'Whodunit',
};

export interface GauntletRound {
  index: number;
  game: RoundGame;
  tier: number; // 1–5
  seed: string;
  whodunitLevel?: Difficulty;
}

const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** Difficulty shift by weekday (0 = Sunday). */
const WEEK_SHIFT = [1, -1, -1, 0, 0, 0, 1];

export function weekdayOf(dateKey: string): number {
  return new Date(`${dateKey}T12:00:00`).getDay();
}

export function weekdayName(dateKey: string): string {
  return WEEKDAY[weekdayOf(dateKey)];
}

export function gauntletFor(dateKey: string): GauntletRound[] {
  const rng = new Rng(`gauntlet:${dateKey}`);
  const shift = WEEK_SHIFT[weekdayOf(dateKey)];
  const pool: RoundGame[] = rng.shuffle(['sequence', 'visual', 'rsquared', 'signal', 'anomaly']);
  const games: RoundGame[] = [...pool.slice(0, 4), 'whodunit'];
  return games.map((game, i) => {
    const tier = Math.max(1, Math.min(5, i + 1 + shift));
    const round: GauntletRound = { index: i, game, tier, seed: `gauntlet-${dateKey}-${i}` };
    if (game === 'whodunit') round.whodunitLevel = shift < 0 ? 'easy' : shift > 0 ? 'hard' : 'medium';
    return round;
  });
}

export function difficultyName(dateKey: string): string {
  const s = WEEK_SHIFT[weekdayOf(dateKey)];
  return s < 0 ? 'Gentle' : s > 0 ? 'Brutal' : 'Standard';
}

export function square(score: number): string {
  return score >= 80 ? '🟩' : score >= 40 ? '🟨' : '🟥';
}

export function shareText(dateKey: string, scores: number[], url: string): string {
  const total = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
  return `PRESTIGMA Daily · ${weekdayName(dateKey).slice(0, 3)} ${dateKey}\n${scores.map(square).join('')}  ${total}/100\n${url}`;
}

export const SHARE_URL = 'https://sanila274.github.io/PRESTIGMA/';
