/**
 * Pattern Hunter — visual & spatial matrices.
 * A 3×3 grid where each attribute (shape, count, colour, rotation) follows a
 * rule across rows and columns. The bottom-right cell is hidden; the player
 * chooses it from four options. Every distractor breaks exactly one rule.
 */
import { Rng } from './rng';

export const SHAPES = ['circle', 'square', 'triangle', 'diamond', 'arrow'] as const;
export type Shape = (typeof SHAPES)[number];
export const PALETTE = ['#8B7CF6', '#2DD4BF', '#F5B84B', '#F472B6'] as const;

export interface Glyph {
  shape: Shape;
  count: number; // 1..3
  color: number; // index into PALETTE
  rotation: number; // degrees, multiple of 90
}

export type Attr = 'shape' | 'count' | 'color' | 'rotation';

interface AttrRule {
  attr: Attr;
  rowStep: number;
  colStep: number;
  base: number;
}

export interface VisualPuzzle {
  kind: 'visual';
  id: string;
  tier: number;
  grid: (Glyph | null)[]; // 9 cells, index 8 is null
  options: Glyph[];
  answerIndex: number;
  explanation: string;
  hint: string;
}

const MOD: Record<Attr, number> = { shape: 4, count: 3, color: 4, rotation: 4 };

function valueAt(rule: AttrRule, r: number, c: number): number {
  return (((rule.base + rule.rowStep * r + rule.colStep * c) % MOD[rule.attr]) + MOD[rule.attr]) % MOD[rule.attr];
}

function toGlyph(values: Record<Attr, number>, shapePool: Shape[]): Glyph {
  return {
    shape: shapePool[values.shape],
    count: values.count + 1,
    color: values.color,
    rotation: values.rotation * 90,
  };
}

export function sameGlyph(a: Glyph, b: Glyph): boolean {
  return a.shape === b.shape && a.count === b.count && a.color === b.color && a.rotation === b.rotation;
}

function describe(rule: AttrRule): string {
  const name = { shape: 'shape', count: 'number of items', color: 'colour', rotation: 'rotation' }[rule.attr];
  if (rule.rowStep === 0 && rule.colStep === 0) return `The ${name} stays the same everywhere.`;
  const parts: string[] = [];
  if (rule.colStep !== 0) parts.push(rule.attr === 'rotation' ? `turns ${rule.colStep * 90}° clockwise from left to right` : `changes by ${rule.colStep} step${Math.abs(rule.colStep) > 1 ? 's' : ''} from left to right`);
  if (rule.rowStep !== 0) parts.push(rule.attr === 'rotation' ? `turns ${rule.rowStep * 90}° from row to row` : `shifts by ${rule.rowStep} from one row to the next`);
  return `The ${name} ${parts.join(' and ')} (cycling around).`;
}

export function generateVisual(tier: number, seed: string): VisualPuzzle {
  const t = Math.max(1, Math.min(5, Math.round(tier)));
  const rng = new Rng(`vis:${seed}:${t}`);
  // Rotation only makes sense for asymmetric shapes, so tiers using rotation use arrows/triangles.
  const varyingCount = t === 1 ? 1 : t === 2 ? 2 : 3;
  const useRotation = t >= 3;
  const attrs: Attr[] = useRotation
    ? ['rotation', ...rng.shuffle(['count', 'color', 'shape'] as Attr[]).slice(0, varyingCount - 1)]
    : rng.shuffle(['count', 'color', 'shape'] as Attr[]).slice(0, varyingCount);

  const shapePool: Shape[] = useRotation ? ['arrow', 'arrow', 'arrow', 'arrow'] : rng.shuffle(['circle', 'square', 'triangle', 'diamond'] as Shape[]);
  if (useRotation && attrs.includes('shape')) {
    // keep orientable shapes only
    attrs.splice(attrs.indexOf('shape'), 1, 'color');
  }

  const all: Attr[] = ['shape', 'count', 'color', 'rotation'];
  const rules: AttrRule[] = all.map((attr) => {
    const base = rng.int(0, MOD[attr] - 1);
    if (!attrs.includes(attr)) return { attr, rowStep: 0, colStep: 0, base: attr === 'rotation' && !useRotation ? 0 : base };
    // tier 4-5: both row and column steps; otherwise column step only (with row offset)
    const colStep = rng.pick([1, 1, MOD[attr] - 1]);
    const rowStep = t >= 4 ? rng.pick([1, 2]) : rng.pick([0, 1]);
    return { attr, rowStep, colStep, base };
  });

  const cell = (r: number, c: number) => {
    const values = Object.fromEntries(rules.map((rule) => [rule.attr, valueAt(rule, r, c)])) as Record<Attr, number>;
    return toGlyph(values, shapePool);
  };

  const grid: (Glyph | null)[] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) grid.push(r === 2 && c === 2 ? null : cell(r, c));
  const answer = cell(2, 2);

  // Distractors: change exactly one attribute that matters.
  const distractors: Glyph[] = [];
  const mutable: Attr[] = attrs.length ? attrs : ['count'];
  let guard = 0;
  while (distractors.length < 3 && guard++ < 200) {
    const attr = rng.pick(guard > 50 ? (['count', 'color', ...mutable] as Attr[]) : mutable);
    const g = { ...answer };
    if (attr === 'count') g.count = ((answer.count - 1 + rng.int(1, 2)) % 3) + 1;
    if (attr === 'color') g.color = (answer.color + rng.int(1, 3)) % 4;
    if (attr === 'rotation') g.rotation = (answer.rotation + 90 * rng.int(1, 3)) % 360;
    if (attr === 'shape') g.shape = shapePool[(shapePool.indexOf(answer.shape) + rng.int(1, 3)) % 4];
    if (!sameGlyph(g, answer) && !distractors.some((d) => sameGlyph(d, g))) distractors.push(g);
  }
  const options = rng.shuffle([answer, ...distractors]);
  const answerIndex = options.findIndex((o) => sameGlyph(o, answer));

  const explanation = rules
    .filter((r) => attrs.includes(r.attr))
    .map(describe)
    .join(' ');
  const hint = `Focus on ${attrs.length} changing feature${attrs.length > 1 ? 's' : ''}: ${attrs.join(', ')}.`;

  return { kind: 'visual', id: `vis-${t}-${seed}`, tier: t, grid, options, answerIndex, explanation, hint };
}
