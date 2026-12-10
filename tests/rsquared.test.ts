import { arcadePoints, arcadeRound, betPoints, classicPoints, duelRound, plotFor, roundTarget } from '../src/engine/rsquared';
import { correlationTest, mean, regression } from '../src/engine/stats';

test('reported R² is the R² of the plotted points', () => {
  for (let i = 0; i < 40; i++) {
    const p = plotFor(`s${i}`, i / 40);
    const reg = regression(p.y, { x: p.x });
    expect(p.r2).toBeCloseTo(reg.r2, 10);
    expect(p.r).toBeCloseTo(correlationTest(p.x, p.y).r, 12);
    expect(p.r2).toBeGreaterThanOrEqual(0);
    expect(p.r2).toBeLessThanOrEqual(1);
  }
});

test('plots track their target on average', () => {
  for (const target of [0.1, 0.5, 0.9]) {
    const vals = Array.from({ length: 200 }, (_, i) => plotFor(`t${target}-${i}`, target, 100).r2);
    expect(Math.abs(mean(vals) - target)).toBeLessThan(0.05);
  }
});

test('deterministic per seed', () => {
  expect(plotFor('a', 0.4)).toEqual(plotFor('a', 0.4));
  expect(roundTarget('a', 3)).toBe(roundTarget('a', 3));
  expect(arcadeRound('a', 2)).toEqual(arcadeRound('a', 2));
});

test('duel plots differ by roughly the gap, and the gap shrinks', () => {
  let lastGap = 1;
  for (let r = 0; r < 20; r++) {
    const d = duelRound('duel', r);
    expect(Math.abs(d.top.r2 - d.bottom.r2)).toBeGreaterThanOrEqual(d.gap * 0.8);
    expect(d.gap).toBeLessThanOrEqual(lastGap);
    lastGap = d.gap;
  }
});

test('scoring', () => {
  expect(classicPoints(0.5, 0.5)).toBe(100);
  expect(classicPoints(0.5, 0.75)).toBe(0);
  expect(arcadePoints(0.5, 0.7, 3)).toBe(0);
  expect(arcadePoints(0.5, 0.5, 0)).toBe(100);
  expect(betPoints(0.5, 0.05, 0.53)).toBe(81);
  expect(betPoints(0.5, 0.05, 0.56)).toBe(0);
  expect(betPoints(0.5, 0.2, 0.31)).toBe(36);
});
