import { generateSequence, checkSequence, _templatesForTest } from '../src/engine/sequences';
import { generateVisual, sameGlyph } from '../src/engine/visual';
import { generateSignal, scoreSignal, analyseSignal } from '../src/engine/signal';
import { generateAnomaly, scoreAnomaly } from '../src/engine/anomaly';
import { EXPERIMENTS, runSimulation } from '../src/engine/probability';
import { getCase001Data } from '../src/engine/case001';
import { mean, regression, welchTTest } from '../src/engine/stats';
import { Rng } from '../src/engine/rng';

const seeds = Array.from({ length: 60 }, (_, i) => `s${i}`);

describe('sequences', () => {
  test('every template yields integer, finite, moderately sized terms', () => {
    for (const [tier, tpls] of Object.entries(_templatesForTest)) {
      for (const tpl of tpls) {
        for (const s of seeds) {
          const { terms } = tpl(new Rng(`${tier}${s}`));
          for (const v of terms) {
            expect(Number.isInteger(v)).toBe(true);
            expect(Math.abs(v)).toBeLessThan(100000);
          }
        }
      }
    }
  });

  test('generation is deterministic and the answer validates', () => {
    for (let t = 1; t <= 5; t++) {
      for (const s of seeds) {
        const a = generateSequence(t, s);
        const b = generateSequence(t, s);
        expect(a).toEqual(b);
        expect(a.shown.length).toBeGreaterThanOrEqual(5);
        expect(checkSequence(a, String(a.answer))).toBe(true);
        expect(checkSequence(a, String(a.answer + 1))).toBe(false);
      }
    }
  });

  test('concept example 3, 7, 15, 31, 63 → 127 is the 2a+1 rule', () => {
    const terms = [3];
    while (terms.length < 6) terms.push(2 * terms[terms.length - 1] + 1);
    expect(terms).toEqual([3, 7, 15, 31, 63, 127]);
  });
});

describe('visual matrices', () => {
  test('4 distinct options, exactly one correct', () => {
    for (let t = 1; t <= 5; t++) {
      for (const s of seeds) {
        const p = generateVisual(t, s);
        expect(p.options).toHaveLength(4);
        expect(p.grid[8]).toBeNull();
        for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) expect(sameGlyph(p.options[i], p.options[j])).toBe(false);
        expect(p.answerIndex).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

describe('signal or noise', () => {
  test('linear scenarios with n=40 show strong correlation; scoring rules', () => {
    let checked = 0;
    for (const s of seeds) {
      const p = generateSignal(1, s);
      if (p.scenario !== 'linear') continue;
      const a = analyseSignal(p.x.slice(0, p.initialN), p.y.slice(0, p.initialN));
      expect(a.r).toBeGreaterThan(0.4);
      checked++;
    }
    expect(checked).toBeGreaterThan(5);
    const p = generateSignal(1, 'x');
    expect(scoreSignal(p, p.truth, 0)).toBe(100);
    expect(scoreSignal(p, p.truth, 2)).toBe(70);
    expect(scoreSignal(p, p.truth === 'signal' ? 'noise' : 'signal', 0)).toBe(0);
  });

  test('outlier-driven cases: Pearson inflated relative to Spearman', () => {
    let seen = 0;
    for (const s of seeds) {
      const p = generateSignal(4, s);
      if (p.scenario !== 'outlier-driven') continue;
      const a = analyseSignal(p.x.slice(0, p.initialN), p.y.slice(0, p.initialN));
      expect(a.r).toBeGreaterThan(a.spearman);
      seen++;
    }
    expect(seen).toBeGreaterThan(3);
  });
});

describe('anomaly', () => {
  test('scoring', () => {
    for (const s of seeds) {
      const p = generateAnomaly(3, s);
      expect(scoreAnomaly(p, p.anomalies)).toBe(100);
    }
    const p = generateAnomaly(1, 'a');
    expect(p.anomalies).toHaveLength(1);
    expect(scoreAnomaly(p, [])).toBe(0);
  });
});

test('probability lab: theoretical probabilities sum to 1 and simulations converge', () => {
  for (const e of EXPERIMENTS) {
    expect(e.outcomes.reduce((s, o) => s + o.p, 0)).toBeCloseTo(1, 10);
    const n = 40000;
    const counts = runSimulation(e, n, 'test');
    counts.forEach((c, i) => expect(Math.abs(c / n - e.outcomes[i].p)).toBeLessThan(0.015));
  }
});

describe('CASE 001 — data support the answer key', () => {
  const { thisYear, lastYear } = getCase001Data();
  const col = (d: typeof thisYear, k: 'wait' | 'patients' | 'nurses') => d.map((r) => r[k]);

  test('waiting time increased vs last year', () => {
    const t = welchTTest(col(thisYear, 'wait'), col(lastYear, 'wait'));
    expect(t.meanDiff).toBeGreaterThan(3);
    expect(t.p).toBeLessThan(0.001);
  });
  test('H1 not supported: staffing did not fall', () => {
    const t = welchTTest(col(thisYear, 'nurses'), col(lastYear, 'nurses'));
    expect(Math.abs(t.meanDiff)).toBeLessThan(0.4);
    expect(t.p).toBeGreaterThan(0.05);
  });
  test('H2 supported: volume higher and associated with waits holding staffing constant', () => {
    const t = welchTTest(col(thisYear, 'patients'), col(lastYear, 'patients'));
    expect(t.meanDiff).toBeGreaterThan(5);
    expect(t.p).toBeLessThan(0.001);
    const reg = regression(col(thisYear, 'wait'), { patients: col(thisYear, 'patients'), nurses: col(thisYear, 'nurses') });
    const vol = reg.coefficients.find((c) => c.name === 'patients')!;
    expect(vol.estimate).toBeGreaterThan(0);
    expect(vol.p).toBeLessThan(0.001);
  });
  test('H3 supported: last year also rose Sep → Nov', () => {
    const sep = lastYear.filter((d) => d.month === 'Sep').map((d) => d.wait);
    const nov = lastYear.filter((d) => d.month === 'Nov').map((d) => d.wait);
    expect(mean(nov) - mean(sep)).toBeGreaterThan(3);
    expect(welchTTest(nov, sep).p).toBeLessThan(0.01);
  });
});

describe('daily gauntlet', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { gauntletFor, shareText, weekdayOf } = require('../src/engine/daily');
  test('5 rounds, distinct games, whodunit last, difficulty never drops', () => {
    for (let d = 1; d <= 28; d++) {
      const key = `2026-02-${String(d).padStart(2, '0')}`;
      const g = gauntletFor(key);
      expect(g).toHaveLength(5);
      expect(new Set(g.map((r: { game: string }) => r.game)).size).toBe(5);
      expect(g[4].game).toBe('whodunit');
      for (let i = 1; i < 5; i++) expect(g[i].tier).toBeGreaterThanOrEqual(g[i - 1].tier);
      expect(gauntletFor(key)).toEqual(g);
    }
  });
  test('weekends are harder than Mondays', () => {
    const mon = '2026-12-07';
    const sun = '2026-12-13';
    expect(weekdayOf(mon)).toBe(1);
    expect(weekdayOf(sun)).toBe(0);
    const sum = (k: string) => gauntletFor(k).reduce((s: number, r: { tier: number }) => s + r.tier, 0);
    expect(sum(sun)).toBeGreaterThan(sum(mon));
    expect(gauntletFor(sun)[4].whodunitLevel).toBe('hard');
    expect(gauntletFor(mon)[4].whodunitLevel).toBe('easy');
    expect(gauntletFor('2026-12-09')[4].whodunitLevel).toBe('medium');
  });
  test('share text', () => {
    expect(shareText('2026-12-10', [90, 50, 10, 80, 100], 'u')).toBe('PRESTIGMA Daily · Thu 2026-12-10\n🟩🟨🟥🟩🟩  66/100\nu');
  });
});
