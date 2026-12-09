import { CASES, scoreCase } from '../src/engine/cases';

describe('every investigation case', () => {
  test('ids and numbers are unique', () => {
    expect(new Set(CASES.map((c) => c.id)).size).toBe(CASES.length);
    expect(new Set(CASES.map((c) => c.number)).size).toBe(CASES.length);
  });

  for (const c of CASES) {
    describe(`${c.number} ${c.title}`, () => {
      test('simulated data support the answer key', () => {
        for (const chk of c.checks()) expect([chk.label, chk.pass]).toEqual([chk.label, true]);
      });

      test('every evidence item and tool renders blocks without NaN', () => {
        for (const item of [...c.evidence, ...c.tools]) {
          const blocks = item.blocks();
          expect(blocks.length).toBeGreaterThan(0);
          expect(JSON.stringify(blocks)).not.toMatch(/NaN|Infinity/);
        }
      });

      test('answer keys reference real options; key items exist', () => {
        for (const q of c.questions) {
          const ids = q.options.map((o) => o.id);
          const ans = Array.isArray(q.answer) ? q.answer : [q.answer];
          for (const a of ans) expect(ids).toContain(a);
          expect(Array.isArray(q.answer)).toBe(!!q.multi);
        }
        const all = new Set([...c.evidence.map((e) => `evidence:${e.id}`), ...c.tools.map((t) => `tool:${t.id}`)]);
        for (const k of c.keyItems) expect(all.has(k)).toBe(true);
      });

      test('perfect report scores 100, empty report scores 0', () => {
        const answers = Object.fromEntries(c.questions.map((q) => [q.id, q.answer]));
        expect(scoreCase(c, answers, new Set(c.keyItems)).total).toBe(100);
        expect(scoreCase(c, {}, new Set()).total).toBe(0);
      });
    });
  }
});
