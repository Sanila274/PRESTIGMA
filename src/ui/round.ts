/** Props shared by game rounds that can be played alone or inside the Daily Gauntlet. */
export interface RoundProps {
  seed: string;
  tier: number;
  onFinish: (score: number, correct: boolean) => void;
  onNext: () => void;
  nextLabel: string;
  tag?: string;
}
