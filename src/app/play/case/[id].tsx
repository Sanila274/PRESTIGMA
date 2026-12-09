import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { Answers, CaseScore, CATEGORY_INFO, DIFFICULTY_LABEL, getCase, Item, questionScore, scoreCase } from '@/engine/cases';
import { useProgress } from '@/storage/ProgressContext';
import { BlockView } from '@/ui/BlockView';
import { Badge, Body, Button, Card, H1, H2, Muted, Option, Row, ScoreBanner, Screen, SimulatedBadge, StatLine, styles } from '@/ui/components';
import { colors } from '@/ui/theme';

type Stage = 'brief' | 'investigate' | 'report' | 'result';

export default function CaseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const c = getCase(String(id));
  const { record } = useProgress();
  const [stage, setStage] = useState<Stage>('brief');
  const [open, setOpen] = useState<string | null>(null);
  const [inspected, setInspected] = useState<Set<string>>(new Set());
  const [answers, setAnswers] = useState<Answers>({});
  const [score, setScore] = useState<CaseScore | null>(null);

  const openItem = useMemo(() => {
    if (!c || !open) return null;
    const [kind, itemId] = open.split(':');
    const list: Item[] = kind === 'evidence' ? c.evidence : c.tools;
    return list.find((i) => i.id === itemId) ?? null;
  }, [c, open]);
  const blocks = useMemo(() => openItem?.blocks() ?? [], [openItem]);

  if (!c)
    return (
      <Screen>
        <H1>Case not found</H1>
      </Screen>
    );

  const cat = CATEGORY_INFO[c.category];
  const header = <Stack.Screen options={{ title: `Case ${c.number}` }} />;
  const complete = c.questions.every((q) => {
    const a = answers[q.id];
    return q.multi ? true : a !== undefined;
  });

  const inspect = (key: string) => {
    setOpen((o) => (o === key ? null : key));
    setInspected((s) => (s.has(key) ? s : new Set(s).add(key)));
  };

  const submit = () => {
    const s = scoreCase(c, answers, inspected);
    setScore(s);
    setStage('result');
    record({ mode: 'case', tier: c.difficulty, score: s.total, correct: s.total >= 70, ref: c.id });
  };

  const restart = () => {
    setStage('brief');
    setOpen(null);
    setInspected(new Set());
    setAnswers({});
    setScore(null);
  };

  if (stage === 'brief')
    return (
      <Screen>
        {header}
        <Row>
          <Badge label={cat.label.toUpperCase()} tone="teal" />
          <Badge label={DIFFICULTY_LABEL[c.difficulty].toUpperCase()} />
          <SimulatedBadge />
        </Row>
        <H1>{c.title}</H1>
        {c.brief.map((p) => (
          <Body key={p}>{p}</Body>
        ))}
        <Card>
          <Muted>
            You have {c.evidence.length} pieces of evidence and {c.tools.length} analysis tools. You are scored on your conclusions (75) and on whether you checked the key evidence (25) — not on speed.
          </Muted>
        </Card>
        <Muted>Fictional scenario. All data are simulated with known properties.</Muted>
        <Button title="Open the case file" onPress={() => setStage('investigate')} />
      </Screen>
    );

  if (stage === 'investigate') {
    const section = (kind: 'evidence' | 'tool', items: Item[]) => (
      <View style={{ gap: 8 }}>
        {items.map((it) => {
          const key = `${kind}:${it.id}`;
          const isOpen = open === key;
          return (
            <View key={key} style={{ gap: 8 }}>
              <Button title={`${inspected.has(key) ? '✓ ' : ''}${it.title}`} variant={isOpen ? 'primary' : 'secondary'} onPress={() => inspect(key)} style={{ alignItems: 'flex-start' }} />
              {isOpen && (
                <Card style={{ paddingHorizontal: 8 }}>
                  <Muted style={{ paddingHorizontal: 8 }}>{it.description}</Muted>
                  <View style={{ paddingHorizontal: 8 }}>
                    <BlockView blocks={blocks} />
                  </View>
                </Card>
              )}
            </View>
          );
        })}
      </View>
    );
    return (
      <Screen>
        {header}
        <H2>Evidence</H2>
        {section('evidence', c.evidence)}
        <H2>Analysis tools</H2>
        {section('tool', c.tools)}
        <Button title="Write my report →" onPress={() => setStage('report')} style={{ marginTop: 8 }} />
      </Screen>
    );
  }

  if (stage === 'report')
    return (
      <Screen>
        {header}
        <H1>Your report</H1>
        {c.questions.map((q) => (
          <Card key={q.id}>
            <Text style={[styles.body, { fontWeight: '700' }]}>{q.prompt}</Text>
            {q.options.map((o) => {
              const cur = answers[q.id];
              const selected = q.multi ? ((cur as string[] | undefined) ?? []).includes(o.id) : cur === o.id;
              return (
                <Option
                  key={o.id}
                  label={o.label}
                  selected={selected}
                  onPress={() =>
                    setAnswers((a) => {
                      if (!q.multi) return { ...a, [q.id]: o.id };
                      const list = (a[q.id] as string[] | undefined) ?? [];
                      return { ...a, [q.id]: list.includes(o.id) ? list.filter((x) => x !== o.id) : [...list, o.id] };
                    })
                  }
                />
              );
            })}
          </Card>
        ))}
        <Row>
          <Button title="← Evidence" variant="secondary" onPress={() => setStage('investigate')} style={{ flex: 1 }} />
          <Button title="Submit report" onPress={submit} disabled={!complete} style={{ flex: 1 }} />
        </Row>
        {!complete && <Muted>Answer every question to submit.</Muted>}
      </Screen>
    );

  return (
    <Screen>
      {header}
      {score && (
        <>
          <ScoreBanner score={score.total} title="Case closed">
            <StatLine label="Conclusions" value={`${score.conclusions} / 75`} />
            <StatLine label="Method (key evidence checked)" value={`${score.method} / 25`} />
          </ScoreBanner>
          {c.questions.map((q) => {
            const earned = questionScore(q, answers[q.id]);
            const full = earned >= q.points - 1e-9;
            const label = (ids: string | string[]) => (Array.isArray(ids) ? ids : [ids]).map((i) => q.options.find((o) => o.id === i)?.label ?? i).join(' · ');
            return (
              <Card key={q.id} tone={full ? 'good' : earned > 0 ? 'amber' : 'bad'}>
                <Text style={[styles.body, { fontWeight: '700' }]}>{q.prompt}</Text>
                {!full && <Muted>Your answer: {answers[q.id] ? label(answers[q.id]!) : '—'}</Muted>}
                <Body>
                  <Text style={{ color: colors.good, fontWeight: '700' }}>{full ? '✓ ' : 'Answer: '}</Text>
                  {label(q.answer)}
                </Body>
                <Muted>{q.explain}</Muted>
              </Card>
            );
          })}
          <Card tone="accent">
            <H2>Key idea: {c.concept}</H2>
          </Card>
          <Card tone="amber">
            <H2>How the data were made</H2>
            <Body>{c.reveal}</Body>
            {c.inspiredBy ? <Muted>Real-world link: {c.inspiredBy}</Muted> : null}
          </Card>
          <Button title="Replay case" variant="secondary" onPress={restart} />
        </>
      )}
    </Screen>
  );
}
