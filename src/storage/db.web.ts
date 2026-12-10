/** Web fallback: browser localStorage (the native app uses SQLite in db.ts). */
import type { ResultRecord } from '../engine/progress';

const KEY = 'prestigma.results.v1';

function read(): ResultRecord[] {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    return raw ? (JSON.parse(raw) as ResultRecord[]) : [];
  } catch {
    return [];
  }
}

function write(rows: ResultRecord[]) {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(rows));
  } catch {
    // storage unavailable (private mode etc.) — progress lives in memory only
  }
}

export async function loadResults(): Promise<ResultRecord[]> {
  return read();
}

export async function insertResult(r: ResultRecord): Promise<number> {
  const rows = read();
  const id = (rows.at(-1)?.id ?? 0) + 1;
  rows.push({ ...r, id });
  write(rows);
  return id;
}

export async function clearResults(): Promise<void> {
  write([]);
}

export async function getSetting(key: string): Promise<string | null> {
  try {
    return globalThis.localStorage?.getItem(`prestigma.setting.${key}`) ?? null;
  } catch {
    return null;
  }
}

export async function setSetting(key: string, value: string): Promise<void> {
  try {
    globalThis.localStorage?.setItem(`prestigma.setting.${key}`, value);
  } catch {
    // ignore
  }
}
