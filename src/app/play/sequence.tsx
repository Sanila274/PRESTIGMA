import { useMemo, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { checkSequence, generateSequence } from '@/engine/sequences';
import { Badge, Body, Button, Card, Muted, Row, ScoreBanner, Screen } from '@/ui/components';
import { colors, font, radius } from '@/ui/theme';
import type { RoundProps } from '@/ui/round';
import { usePlaySession } from '@/ui/usePlaySession';

export default function SequenceScreen() {
  const s = usePlaySession('sequence');
  return (
    <Screen>
      <SequenceRound key={s.seed} seed={s.seed} tier={s.tier} onFinish={s.finish} onNext={s.next} nextLabel="Next puzzle" />
    </Screen>
  );
}

export function SequenceRound({ seed, tier, onFinish: finish, onNext: next, nextLabel, tag }: RoundProps) {
  const puzzle = useMemo(() => generateSequence(tier, seed), [tier, seed]);
  const [input, setInput] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [hintUsed, setHintUsed] = useState(false);
  const [done, setDone] = useState<null | { score: number; correct: boolean }>(null);
  const [wrongMsg, setWrongMsg] = useState('');


  const submit = () => {
    if (!input.trim() || done) return;
    const ok = checkSequence(puzzle, input);
    const n = attempts + 1;
    setAttempts(n);
    if (ok) {
      const score = Math.max(30, 100 - (n - 1) * 25 - (hintUsed ? 15 : 0));
      setDone({ score, correct: true });
      finish(score, true);
    } else if (n >= 3) {
      setDone({ score: 0, correct: false });
      finish(0, false);
    } else {
      setWrongMsg(`Not quite — ${3 - n} attempt${3 - n > 1 ? 's' : ''} left.`);
    }
  };

  return (
    <>
      <Row>
        <Badge label={`TIER ${puzzle.tier}`} />
        {tag ? <Badge label={tag} tone="teal" /> : null}
      </Row>
      <Body>What comes next?</Body>
      <Card>
        <Row style={{ gap: 10 }}>
          {puzzle.shown.map((v, i) => (
            <View key={i} style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: colors.border }}>
              <Text style={{ color: colors.text, fontFamily: font.mono, fontSize: 20 }}>{v}</Text>
            </View>
          ))}
          <View style={{ borderRadius: radius.sm, paddingHorizontal: 16, paddingVertical: 10, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.accent }}>
            <Text style={{ color: colors.accent, fontFamily: font.mono, fontSize: 20 }}>{done ? puzzle.answer : '?'}</Text>
          </View>
        </Row>
      </Card>

      {!done && (
        <>
          <TextInput
            value={input}
            onChangeText={(t) => {
              setInput(t);
              setWrongMsg('');
            }}
            keyboardType="numbers-and-punctuation"
            placeholder="Your answer"
            placeholderTextColor={colors.faint}
            onSubmitEditing={submit}
            returnKeyType="done"
            style={{ backgroundColor: colors.surface, color: colors.text, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, padding: 14, fontSize: 20, fontFamily: font.mono }}
          />
          {wrongMsg ? <Text style={{ color: colors.bad }}>{wrongMsg}</Text> : null}
          <Row>
            <Button title="Check" onPress={submit} style={{ flex: 1 }} />
            {!hintUsed && <Button title="Hint (−15)" variant="secondary" onPress={() => setHintUsed(true)} />}
          </Row>
          {hintUsed && (
            <Card tone="amber">
              <Body>{puzzle.hint}</Body>
            </Card>
          )}
        </>
      )}

      {done && (
        <>
          <ScoreBanner score={done.score} title={done.correct ? 'Rule found' : `The answer was ${puzzle.answer}`}>
            <Body>
              Rule: <Text style={{ fontFamily: font.mono, color: colors.accent }}>{puzzle.rule}</Text>
            </Body>
            <Body>{puzzle.explanation}</Body>
          </ScoreBanner>
          <Muted>Several rules can fit a short sequence. The intended rule is the simplest one consistent with all terms.</Muted>
          <Button title={nextLabel} onPress={next} />
        </>
      )}
    </>
  );
}
