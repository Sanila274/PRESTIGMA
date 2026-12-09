import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { currentTier, localDateKey, Mode, ResultRecord } from '../engine/progress';
import { clearResults, insertResult, loadResults } from './db';

interface ProgressValue {
  ready: boolean;
  history: ResultRecord[];
  tierFor: (mode: Mode) => number;
  record: (r: Omit<ResultRecord, 'createdAt' | 'daily'> & { daily?: boolean }) => Promise<void>;
  bestFor: (ref: string) => number | null;
  reset: () => Promise<void>;
  playedDailyToday: boolean;
}

const Ctx = createContext<ProgressValue | null>(null);

export function ProgressProvider({ children }: { children: React.ReactNode }) {
  const [history, setHistory] = useState<ResultRecord[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    loadResults()
      .then(setHistory)
      .catch(() => setHistory([]))
      .finally(() => setReady(true));
  }, []);

  const record = useCallback<ProgressValue['record']>(async ({ daily, ...r }) => {
    const row: ResultRecord = { ...r, createdAt: Date.now(), daily: daily ? localDateKey() : null };
    try {
      row.id = await insertResult(row);
    } catch {
      // keep in memory even if persistence fails
    }
    setHistory((h) => [...h, row]);
  }, []);

  const reset = useCallback(async () => {
    await clearResults();
    setHistory([]);
  }, []);

  const value = useMemo<ProgressValue>(
    () => ({
      ready,
      history,
      record,
      reset,
      tierFor: (mode) => currentTier(history, mode),
      playedDailyToday: history.some((r) => r.daily === localDateKey()),
      bestFor: (ref) => {
        const rows = history.filter((r) => r.ref === ref);
        return rows.length ? Math.max(...rows.map((r) => r.score)) : null;
      },
    }),
    [ready, history, record, reset],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useProgress(): ProgressValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useProgress must be used inside ProgressProvider');
  return v;
}
