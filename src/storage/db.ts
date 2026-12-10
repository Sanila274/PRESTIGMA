/**
 * On-device storage (iOS/Android) using expo-sqlite. Everything stays local.
 * The web build uses db.web.ts (localStorage) instead.
 */
import * as SQLite from 'expo-sqlite';
import type { ResultRecord } from '../engine/progress';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('prestigma.db');
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS results (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          mode TEXT NOT NULL,
          tier INTEGER NOT NULL,
          score REAL NOT NULL,
          correct INTEGER NOT NULL,
          created_at INTEGER NOT NULL,
          daily TEXT
        );
        CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
      `);
      // v2: case id per result (ignored if the column already exists)
      try {
        await db.execAsync('ALTER TABLE results ADD COLUMN ref TEXT');
      } catch {}
      return db;
    })();
  }
  return dbPromise;
}

interface Row {
  id: number;
  mode: string;
  tier: number;
  score: number;
  correct: number;
  created_at: number;
  daily: string | null;
  ref: string | null;
}

export async function loadResults(): Promise<ResultRecord[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>('SELECT * FROM results ORDER BY created_at ASC');
  return rows.map((r) => ({ id: r.id, mode: r.mode as ResultRecord['mode'], tier: r.tier, score: r.score, correct: !!r.correct, createdAt: r.created_at, daily: r.daily, ref: r.ref }));
}

export async function insertResult(r: ResultRecord): Promise<number> {
  const db = await getDb();
  const res = await db.runAsync('INSERT INTO results (mode, tier, score, correct, created_at, daily, ref) VALUES (?, ?, ?, ?, ?, ?, ?)', r.mode, r.tier, r.score, r.correct ? 1 : 0, r.createdAt, r.daily, r.ref ?? null);
  return res.lastInsertRowId;
}

export async function clearResults(): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM results');
}

export async function getSetting(key: string): Promise<string | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
  return row?.value ?? null;
}

export async function setSetting(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', key, value);
}
