import { crimeCases } from './crime';
import { marketCases } from './markets';
import { medicineCases } from './medicine';
import { scienceCases } from './science';
import { societyCases } from './society';
import type { CaseDef } from './types';

export const CASES: CaseDef[] = [...crimeCases, ...medicineCases, ...marketCases, ...societyCases, ...scienceCases].sort((a, b) => a.number.localeCompare(b.number));

export function getCase(id: string): CaseDef | undefined {
  return CASES.find((c) => c.id === id);
}

export * from './types';
