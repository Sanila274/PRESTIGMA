import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { localDateKey, Mode } from '../engine/progress';
import { useProgress } from '../storage/ProgressContext';

/**
 * Shared flow for a single-puzzle mode: picks the seed and tier, records the
 * result once, and moves to the next puzzle (or home after the daily).
 */
export function usePlaySession(mode: Mode) {
  const { daily } = useLocalSearchParams<{ daily?: string }>();
  const isDaily = daily === '1';
  const { tierFor, record } = useProgress();
  const [round, setRound] = useState(0);
  const [tier] = useState(() => tierFor(mode));
  const [liveTier, setLiveTier] = useState(tier);
  const recorded = useRef(false);
  const [baseSeed] = useState(() => (isDaily ? `daily-${localDateKey()}` : `${Date.now()}`));

  const seed = isDaily ? baseSeed : `${baseSeed}-${round}`;

  const finish = useCallback(
    async (score: number, correct: boolean) => {
      if (recorded.current) return;
      recorded.current = true;
      await record({ mode, tier: liveTier, score, correct, daily: isDaily });
    },
    [record, mode, liveTier, isDaily],
  );

  const next = useCallback(() => {
    if (isDaily) {
      router.back();
      return;
    }
    recorded.current = false;
    setLiveTier(tierFor(mode));
    setRound((r) => r + 1);
  }, [isDaily, tierFor, mode]);

  return { seed, tier: liveTier, isDaily, finish, next, round };
}
