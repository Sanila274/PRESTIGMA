import { useMemo, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { generateVisual } from '@/engine/visual';
import { Badge, Body, Button, Card, Muted, Row, ScoreBanner, Screen } from '@/ui/components';
import { GlyphView } from '@/ui/Glyph';
import { colors, radius } from '@/ui/theme';
import { usePlaySession } from '@/ui/usePlaySession';

export default function VisualScreen() {
  const { seed, tier, finish, next, isDaily, round } = usePlaySession('visual');
  const puzzle = useMemo(() => generateVisual(tier, seed), [tier, seed]);
  const { width } = useWindowDimensions();
  const cell = Math.min(96, (Math.min(width, 720) - 32 - 32 - 16) / 3);
  const opt = Math.min(80, (Math.min(width, 720) - 32 - 36) / 4);
  const [choice, setChoice] = useState<number | null>(null);
  const [hint, setHint] = useState(false);

  const [prevRound, setPrevRound] = useState(round);
  if (prevRound !== round) {
    setPrevRound(round);
    setChoice(null);
    setHint(false);
  }

  const done = choice !== null;
  const correct = choice === puzzle.answerIndex;
  const score = correct ? (hint ? 80 : 100) : 0;

  const choose = (i: number) => {
    if (done) return;
    setChoice(i);
    const ok = i === puzzle.answerIndex;
    finish(ok ? (hint ? 80 : 100) : 0, ok);
  };

  return (
    <Screen>
      <Row>
        <Badge label={`TIER ${puzzle.tier}`} />
        {isDaily && <Badge label="DAILY" tone="teal" />}
      </Row>
      <Body>Which tile completes the grid?</Body>
      <Card style={{ alignItems: 'center' }}>
        <View style={{ width: cell * 3 + 16, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {puzzle.grid.map((g, i) => (
            <View key={i} style={{ width: cell, height: cell, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, borderWidth: g ? 1 : 1.5, borderColor: g ? colors.border : colors.accent, borderStyle: g ? 'solid' : 'dashed', alignItems: 'center', justifyContent: 'center' }}>
              {g ? <GlyphView glyph={g} size={cell * 0.86} /> : done ? <GlyphView glyph={puzzle.options[puzzle.answerIndex]} size={cell * 0.86} /> : null}
            </View>
          ))}
        </View>
      </Card>
      <Row style={{ justifyContent: 'space-between' }}>
        {puzzle.options.map((g, i) => {
          const border = done ? (i === puzzle.answerIndex ? colors.good : i === choice ? colors.bad : colors.border) : colors.border;
          return (
            <Pressable key={i} onPress={() => choose(i)} accessibilityRole="button" accessibilityLabel={`Option ${i + 1}`} style={({ pressed }) => ({ width: opt, height: opt, borderRadius: radius.md, borderWidth: 2, borderColor: border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
              <GlyphView glyph={g} size={opt * 0.82} />
            </Pressable>
          );
        })}
      </Row>
      {!done && !hint && <Button title="Hint (−20)" variant="secondary" onPress={() => setHint(true)} />}
      {!done && hint && (
        <Card tone="amber">
          <Body>{puzzle.hint}</Body>
        </Card>
      )}
      {done && (
        <>
          <ScoreBanner score={score} title={correct ? 'Pattern spotted' : 'Not this one'}>
            <Body>{puzzle.explanation}</Body>
          </ScoreBanner>
          <Muted>Every wrong option breaks exactly one of the rules — compare it with the correct tile to see which.</Muted>
          <Button title={isDaily ? 'Done' : 'Next puzzle'} onPress={next} />
        </>
      )}
    </Screen>
  );
}
