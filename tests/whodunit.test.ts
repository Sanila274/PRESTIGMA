import { adjacency, explain, generateWhodunit, isUnique, scoreWhodunit, solve, Difficulty } from '../src/engine/whodunit';

const seeds = Array.from({ length: 25 }, (_, i) => `t${i}`);
const levels: Difficulty[] = ['easy', 'medium', 'hard'];

describe('whodunit generator', () => {
  for (const d of levels) {
    test(`${d}: unique, consistent, deterministic`, () => {
      for (const s of seeds) {
        const c = generateWhodunit(d, s);
        expect(generateWhodunit(d, s)).toEqual(c);
        // exactly one culprit and one time can be deduced from evidence
        expect(isUnique(c)).toBe(true);
        const sol = solve(c);
        expect(sol.candidates).toEqual([c.culprit]);
        expect(sol.slotsFor[c.culprit]).toEqual([c.crimeSlot]);
        // the truth respects the movement rule and the evidence
        const adj = adjacency(c.venue);
        for (const path of c.truth) for (let t = 1; t < path.length; t++) expect([path[t - 1], ...adj[path[t - 1]]]).toContain(path[t]);
        for (const cl of c.clues) {
          if (cl.kind === 'seen') for (const w of cl.who) for (const t of cl.slots) expect(c.truth[w][t]).toBe(cl.room);
          else for (const p of c.truth) expect(p[cl.slot]).not.toBe(cl.room);
        }
        expect(c.truth[c.culprit][c.crimeSlot]).toBe(c.crimeRoom);
        expect(c.suspects[c.culprit].traits).toContain(c.trait);
        // the culprit never tells the truth about being in the crime room
        expect(c.suspects[c.culprit].claims[c.crimeSlot]).not.toBe(c.crimeRoom);
        // only listed liars have false claims
        c.suspects.forEach((sp, i) =>
          sp.claims.forEach((cl, t) => {
            if (cl !== null && cl !== c.truth[i][t]) expect(c.liars).toContain(i);
          }),
        );
        expect(explain(c)).toHaveLength(c.suspects.length);
      }
    });
  }

  test('hard cases need the forensic clue and lie about more than the culprit', () => {
    for (const s of seeds) {
      const c = generateWhodunit('hard', s);
      expect(c.suspects).toHaveLength(6);
      expect(c.window).toHaveLength(3);
      expect(solve(c, false).candidates.length).toBeGreaterThan(1);
      expect(c.redHerring).not.toBeNull();
      expect(c.liars).toHaveLength(2);
    }
  });

  test('scoring', () => {
    const c = generateWhodunit('medium', 'score');
    expect(scoreWhodunit(c, c.culprit, c.crimeSlot, c.liars).total).toBe(100);
    expect(scoreWhodunit(c, (c.culprit + 1) % c.suspects.length, -1, []).total).toBe(0);
  });
});
