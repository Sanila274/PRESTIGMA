import { useProgress } from '@/storage/ProgressContext';
import { Card, H1, Muted, Screen } from '@/ui/components';
import { ModeCard, MODES } from '@/ui/ModeCard';

export default function Modes() {
  const { tierFor } = useProgress();
  const groups = Array.from(new Set(MODES.map((m) => m.group)));
  return (
    <Screen padTop>
      <H1>Modes</H1>
      <Muted>Difficulty adapts: three strong results in a row move you up a tier; two weak ones move you down. Tiers run from 1 (Foundations) to 5 (Advanced inference).</Muted>
      {groups.map((g) => (
        <Card key={g} style={{ backgroundColor: 'transparent', borderWidth: 0, padding: 0 }}>
          {MODES.filter((m) => m.group === g).map((m) => (
            <ModeCard key={m.mode} def={m} tier={tierFor(m.mode)} />
          ))}
        </Card>
      ))}
    </Screen>
  );
}
