import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { clueText, Difficulty, explain, generateWhodunit, scoreWhodunit, TRAIT_LABEL, traitClueText, WhodunitCase } from '@/engine/whodunit';
import { useProgress } from '@/storage/ProgressContext';
import { Badge, Body, Button, Card, H1, H2, Muted, Option, Row, ScoreBanner, Screen, StatLine, styles } from '@/ui/components';
import { colors, font, radius } from '@/ui/theme';

const LEVELS: { id: Difficulty; title: string; desc: string }[] = [
  { id: 'easy', title: 'Easy', desc: '4 suspects · exact time known · extra clues' },
  { id: 'medium', title: 'Medium', desc: '5 suspects · 2 possible times · one innocent lies' },
  { id: 'hard', title: 'Hard', desc: '6 suspects · 3 possible times · minimal clues · memory gaps · a liar who isn’t the thief' },
];

type Mark = 'none' | 'cleared' | 'suspect';

export default function WhodunitScreen() {
  const { record } = useProgress();
  const [level, setLevel] = useState<Difficulty | null>(null);
  const [session] = useState(() => String(Date.now()));
  const [round, setRound] = useState(0);
  const seed = `${session}-${round}`;
  const start = (l: Difficulty) => {
    setLevel(l);
    setRound((r) => r + 1);
  };

  if (!level)
    return (
      <Screen>
        <H1>Whodunit</H1>
        <Body>Something has been stolen. Every suspect has a story. The evidence never lies — but people might.</Body>
        <Card>
          <H2>How it works</H2>
          <Body>• Study the floor plan: you can only move between rooms joined by a door, one room every 30 minutes.</Body>
          <Body>• Evidence (CCTV, keycards, Wi-Fi, staff, security logs, forensics) is always true.</Body>
          <Body>• Suspects’ statements may be lies — and not only the thief has something to hide.</Body>
          <Body>• Work out who could have been in the crime room, when — and who lied. One accusation only.</Body>
        </Card>
        {LEVELS.map((l) => (
          <Pressable key={l.id} onPress={() => start(l.id)} accessibilityRole="button" style={({ pressed }) => [{ backgroundColor: colors.surface, borderColor: l.id === 'hard' ? colors.bad : colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 16, gap: 4 }, pressed && { opacity: 0.8 }]}>
            <Text style={styles.h2}>{l.title}</Text>
            <Text style={styles.muted}>{l.desc}</Text>
          </Pressable>
        ))}
        <Muted>Every case is generated fresh and checked by a solver: exactly one person, at exactly one time, fits all the evidence.</Muted>
      </Screen>
    );

  return (
    <Screen>
      <WhodunitPlay
        key={seed}
        level={level}
        seed={seed}
        onFinish={(score, correct) => record({ mode: 'whodunit', tier: level === 'easy' ? 1 : level === 'medium' ? 2 : 3, score, correct, ref: `whodunit-${level}` })}
        onNext={() => start(level)}
        nextLabel="New case"
        onLevel={() => setLevel(null)}
      />
    </Screen>
  );
}

export function WhodunitPlay({ level, seed, onFinish, onNext, nextLabel, onLevel, tag }: { level: Difficulty; seed: string; onFinish: (score: number, correct: boolean) => void; onNext: () => void; nextLabel: string; onLevel?: () => void; tag?: string }) {
  const [c, setCase] = useState<WhodunitCase | null>(null);
  const [marks, setMarks] = useState<Record<number, Mark>>({});
  const [accused, setAccused] = useState<number | null>(null);
  const [slot, setSlot] = useState<number | null>(null);
  const [liars, setLiars] = useState<number[]>([]);
  const [result, setResult] = useState<ReturnType<typeof scoreWhodunit> | null>(null);

  useEffect(() => {
    // let the "building" message render before the (CPU-bound) generator runs
    const h = setTimeout(() => setCase(generateWhodunit(level, seed)), 30);
    return () => clearTimeout(h);
  }, [level, seed]);

  if (!c)
    return (
      <>
        <H2>Building the case…</H2>
        <Muted>Placing suspects, writing alibis and checking the puzzle has exactly one solution.</Muted>
      </>
    );

  const room = (r: number | null) => (r === null ? '—' : c.venue.rooms[r].name);
  const submit = () => {
    if (accused === null || slot === null) return;
    const s = scoreWhodunit(c, accused, slot, liars);
    setResult(s);
    onFinish(s.total, accused === c.culprit);
  };

  return (
    <>
      <Row>
        <Badge label={level.toUpperCase()} tone={level === 'hard' ? 'bad' : level === 'medium' ? 'amber' : 'teal'} />
        <Badge label={c.venue.name.toUpperCase()} />
        {tag ? <Badge label={tag} tone="teal" /> : null}
      </Row>
      <H1>The case</H1>
      <Body>{c.venue.intro}</Body>
      <Card tone="bad">
        <Body>
          <Text style={{ fontWeight: '800' }}>{cap(c.object)}</Text> was stolen from the <Text style={{ fontWeight: '800' }}>{room(c.crimeRoom)}</Text>.
        </Body>
        <Body>{c.window.length === 1 ? `The theft happened at exactly ${c.times[c.window[0]]}.` : `It was taken at one of these times: ${c.window.map((t) => c.times[t]).join(', ')}.`}</Body>
      </Card>

      <Card>
        <H2>Floor plan</H2>
        <MapView c={c} />
        <Muted>Lines are doors. Moving to a connected room takes 30 minutes; you can also stay put.</Muted>
      </Card>

      <Card tone="amber">
        <H2>Forensics</H2>
        <Body>{traitClueText(c)}</Body>
      </Card>

      <H2>Suspects</H2>
      {c.suspects.map((s, i) => {
        const mark = marks[i] ?? 'none';
        return (
          <Card key={s.name} style={mark === 'cleared' ? { opacity: 0.55 } : mark === 'suspect' ? { borderColor: colors.bad } : undefined}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={styles.h2}>{s.name}</Text>
                <Text style={styles.muted}>
                  {cap(s.role)} — {s.blurb}
                </Text>
              </View>
              {!result && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Mark ${s.name}`}
                  onPress={() => setMarks((m) => ({ ...m, [i]: mark === 'none' ? 'cleared' : mark === 'cleared' ? 'suspect' : 'none' }))}
                  style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 }}>
                  <Text style={{ color: mark === 'suspect' ? colors.bad : mark === 'cleared' ? colors.good : colors.muted, fontSize: 12, fontWeight: '700' }}>{mark === 'none' ? 'Mark' : mark === 'cleared' ? 'Cleared' : 'Suspect'}</Text>
                </Pressable>
              )}
            </Row>
            <Row>{s.traits.length ? s.traits.map((t) => <Badge key={t} label={TRAIT_LABEL[t]} tone="accent" />) : <Muted>No notable traits</Muted>}</Row>
            <Text style={[styles.muted, { marginTop: 4 }]}>Their statement:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {c.times.map((t, k) => (
                  <View key={t} style={{ backgroundColor: c.window.includes(k) ? colors.badSoft : colors.surfaceAlt, borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 6, minWidth: 74 }}>
                    <Text style={{ color: colors.faint, fontSize: 11, fontFamily: font.mono }}>{t}</Text>
                    <Text style={{ color: s.claims[k] === null ? colors.faint : colors.text, fontSize: 12.5 }}>{s.claims[k] === null ? 'can’t recall' : room(s.claims[k])}</Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          </Card>
        );
      })}

      <H2>Evidence</H2>
      <Card>
        {c.clues.map((cl, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: 10, paddingVertical: 5, borderBottomWidth: i < c.clues.length - 1 ? 0.5 : 0, borderBottomColor: colors.border }}>
            <Text style={{ color: colors.accent, fontFamily: font.mono, width: 22 }}>{i + 1}</Text>
            <Text style={[styles.body, { flex: 1 }]}>{clueText(c, cl)}</Text>
          </View>
        ))}
      </Card>

      {!result ? (
        <>
          <H2>Your accusation</H2>
          <Card>
            <Text style={[styles.body, { fontWeight: '700' }]}>Who took it?</Text>
            {c.suspects.map((s, i) => (
              <Option key={s.name} label={s.name} selected={accused === i} onPress={() => setAccused(i)} />
            ))}
          </Card>
          <Card>
            <Text style={[styles.body, { fontWeight: '700' }]}>When?</Text>
            <Row>
              {c.window.map((t) => (
                <Button key={t} title={c.times[t]} variant={slot === t ? 'primary' : 'secondary'} onPress={() => setSlot(t)} style={{ flex: 1 }} />
              ))}
            </Row>
          </Card>
          <Card>
            <Text style={[styles.body, { fontWeight: '700' }]}>Whose statements contain a lie? (choose all)</Text>
            {c.suspects.map((s, i) => (
              <Option key={s.name} label={s.name} selected={liars.includes(i)} onPress={() => setLiars((l) => (l.includes(i) ? l.filter((x) => x !== i) : [...l, i]))} />
            ))}
          </Card>
          <Button title="Make the accusation" onPress={submit} disabled={accused === null || slot === null} />
          <Muted>One chance. Scoring: culprit 60 · time 25 · liars 15.</Muted>
        </>
      ) : (
        <Reveal c={c} result={result} accused={accused!} onNew={onNext} nextLabel={nextLabel} onLevel={onLevel} />
      )}
    </>
  );
}

function Reveal({ c, result, accused, onNew, nextLabel, onLevel }: { c: WhodunitCase; result: ReturnType<typeof scoreWhodunit>; accused: number; onNew: () => void; nextLabel: string; onLevel?: () => void }) {
  const reasons = useMemo(() => explain(c), [c]);
  const room = (r: number) => c.venue.rooms[r].name;
  const culprit = c.suspects[c.culprit];
  return (
    <>
      <ScoreBanner score={result.total} title={accused === c.culprit ? 'Case solved' : 'The thief got away'}>
        <StatLine label="Culprit" value={`${result.who} / 60`} />
        <StatLine label="Time" value={`${result.when} / 25`} />
        <StatLine label="Liars spotted" value={`${result.lies} / 15`} />
      </ScoreBanner>
      <Card tone="bad">
        <H2>
          {culprit.name}, at {c.times[c.crimeSlot]}
        </H2>
        <Body>
          {culprit.name} claimed to be in the {c.suspects[c.culprit].claims[c.crimeSlot] === null ? '— (couldn’t recall)' : room(c.suspects[c.culprit].claims[c.crimeSlot]!)} at {c.times[c.crimeSlot]} but was really in the {room(c.crimeRoom)}.
        </Body>
        {c.redHerring && (
          <Muted>
            The other liar: {c.suspects[c.redHerring.who].name} lied about {c.times[c.redHerring.slot]} because they {c.redHerring.secret} in the {room(c.truth[c.redHerring.who][c.redHerring.slot])} — embarrassing, but not a crime.
          </Muted>
        )}
      </Card>
      <Card>
        <H2>The deduction</H2>
        {reasons.map((r) => (
          <Body key={r}>• {r}</Body>
        ))}
      </Card>
      <Card>
        <H2>What really happened</H2>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View>
            <View style={{ flexDirection: 'row' }}>
              <Text style={[styles.muted, { width: 110 }]}> </Text>
              {c.times.map((t, k) => (
                <Text key={t} style={{ width: 88, color: c.window.includes(k) ? colors.bad : colors.faint, fontFamily: font.mono, fontSize: 11 }}>
                  {t}
                </Text>
              ))}
            </View>
            {c.suspects.map((s, i) => (
              <View key={s.name} style={{ flexDirection: 'row', paddingVertical: 4, borderTopWidth: 0.5, borderTopColor: colors.border }}>
                <Text style={[styles.body, { width: 110, fontSize: 13, fontWeight: i === c.culprit ? '800' : '400', color: i === c.culprit ? colors.bad : colors.text }]}>{s.name}</Text>
                {c.truth[i].map((r, k) => {
                  const lied = s.claims[k] !== null && s.claims[k] !== r;
                  const crime = i === c.culprit && k === c.crimeSlot;
                  return (
                    <Text key={k} style={{ width: 88, fontSize: 12, color: crime ? colors.bad : lied ? colors.amber : colors.muted, fontWeight: crime || lied ? '700' : '400' }}>
                      {room(r)}
                      {lied ? ' *' : ''}
                    </Text>
                  );
                })}
              </View>
            ))}
          </View>
        </ScrollView>
        <Muted>* = their statement was a lie at that time.</Muted>
      </Card>
      <Row>
        <Button title={nextLabel} onPress={onNew} style={{ flex: 1 }} />
        {onLevel ? <Button title="Change difficulty" variant="secondary" onPress={onLevel} style={{ flex: 1 }} /> : null}
      </Row>
    </>
  );
}

function MapView({ c }: { c: WhodunitCase }) {
  const { width } = useWindowDimensions();
  const W = Math.min(width, 720) - 32 - 32;
  const H = Math.min(260, W * 0.78);
  const pos = (r: number) => ({ x: 52 + (c.venue.rooms[r].x * (W - 104)) / 2, y: 30 + (c.venue.rooms[r].y * (H - 60)) / 2 });
  return (
    <Svg width={W} height={H}>
      {c.venue.edges.map(([a, b]) => (
        <Line key={`${a}-${b}`} x1={pos(a).x} y1={pos(a).y} x2={pos(b).x} y2={pos(b).y} stroke={colors.faint} strokeWidth={3} strokeLinecap="round" />
      ))}
      {c.venue.rooms.map((r, i) => {
        const p = pos(i);
        const crime = i === c.crimeRoom;
        const bw = Math.min(100, (W - 20) / 3 - 8);
        return (
          <G key={r.name}>
            <Rect x={p.x - bw / 2} y={p.y - 16} width={bw} height={32} rx={8} fill={crime ? colors.badSoft : colors.surfaceAlt} stroke={crime ? colors.bad : colors.border} strokeWidth={crime ? 2 : 1} />
            <SvgText fontFamily={MAP_FONT} x={p.x} y={p.y + 4} fontSize={bw < 90 ? 9.5 : 11} fill={crime ? colors.bad : colors.text} textAnchor="middle" fontWeight={crime ? '700' : '400'}>
              {r.name}
            </SvgText>
            {crime && <Circle cx={p.x + bw / 2 - 6} cy={p.y - 16} r={5} fill={colors.bad} />}
          </G>
        );
      })}
    </Svg>
  );
}

const MAP_FONT = Platform.OS === 'web' ? 'system-ui, -apple-system, Segoe UI, sans-serif' : undefined;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
