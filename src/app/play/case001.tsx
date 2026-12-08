import { useMemo, useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import {
  CASE_REVEAL,
  CAUSATION_OPTIONS,
  EVIDENCE,
  FURTHER_DATA_OPTIONS,
  getCase001Data,
  HYPOTHESES,
  MONTHS,
  OVERALL_OPTIONS,
  Report,
  scoreCase,
  TOOLS,
  ToolId,
  Variable,
  VARIABLE_LABEL,
  VERDICT_OPTIONS,
} from '@/engine/case001';
import { correlationTest, fmt, fmtP, regression, summarize, welchTTest } from '@/engine/stats';
import { useProgress } from '@/storage/ProgressContext';
import { LineChart, ScatterPlot } from '@/ui/charts';
import { Badge, Body, Button, Card, H1, H2, Muted, Option, Row, ScoreBanner, Screen, SimulatedBadge, StatLine, styles } from '@/ui/components';
import { colors } from '@/ui/theme';

type Stage = 'brief' | 'investigate' | 'report' | 'result';
const VARS: Variable[] = ['wait', 'patients', 'nurses'];
const MONTH_TICKS = [0, 30, 61];

export default function Case001() {
  const data = getCase001Data();
  const { record } = useProgress();
  const { width } = useWindowDimensions();
  const chartW = Math.min(width, 720) - 32 - 16;

  const [stage, setStage] = useState<Stage>('brief');
  const [inspected, setInspected] = useState<Set<string>>(new Set());
  const [evidence, setEvidence] = useState<string | null>(null);
  const [tool, setTool] = useState<ToolId | null>(null);
  const [variable, setVariable] = useState<Variable>('wait');
  const [report, setReport] = useState<Report>({ verdicts: {}, further: [] });
  const [result, setResult] = useState<ReturnType<typeof scoreCase> | null>(null);

  const mark = (key: string) => setInspected((s) => (s.has(key) ? s : new Set(s).add(key)));
  const col = (year: 'thisYear' | 'lastYear', v: Variable) => data[year].map((d) => d[v]);

  const complete = HYPOTHESES.every((h) => report.verdicts[h.id]) && report.overall && report.causation;

  const submit = () => {
    const s = scoreCase(report, inspected);
    setResult(s);
    setStage('result');
    record({ mode: 'case', tier: 1, score: s.total, correct: s.total >= 70 });
  };

  if (stage === 'brief')
    return (
      <Screen>
        <Row>
          <Badge label="CASE 001" tone="teal" />
          <Badge label="INTERMEDIATE" />
          <SimulatedBadge />
        </Row>
        <H1>The Unusual Hospital Ward</H1>
        <Body>A hospital department reports that patient waiting times have risen over the last three months (September–November). Management suspects staffing shortages.</Body>
        <Body>Your job: work out which explanations the evidence supports — and which it does not.</Body>
        <Card>
          <H2>Hypotheses</H2>
          {HYPOTHESES.map((h) => (
            <Body key={h.id}>
              <Text style={{ color: colors.accent, fontWeight: '800' }}>{h.id} </Text>
              {h.text}
            </Body>
          ))}
          <Body>
            <Text style={{ color: colors.accent, fontWeight: '800' }}>H4 </Text>Several factors contributed.
          </Body>
        </Card>
        <Muted>This is a fictional teaching scenario. All data are simulated with known properties so your conclusions can be checked fairly.</Muted>
        <Button title="Open the case file" onPress={() => setStage('investigate')} />
      </Screen>
    );

  if (stage === 'investigate')
    return (
      <Screen>
        <H2>Evidence</H2>
        <Row>
          {EVIDENCE.map((e) => (
            <Button
              key={e.id}
              title={`${inspected.has(`evidence:${e.id}`) ? '✓ ' : ''}${e.title}`}
              variant={evidence === e.id ? 'primary' : 'secondary'}
              onPress={() => {
                setEvidence(e.id);
                setTool(null);
                mark(`evidence:${e.id}`);
                if (e.id !== 'lastYear') setVariable(e.id as Variable);
              }}
              style={{ paddingVertical: 8, paddingHorizontal: 12 }}
            />
          ))}
        </Row>
        <H2>Analysis tools</H2>
        <Row>
          {TOOLS.map((t) => (
            <Button
              key={t.id}
              title={`${inspected.has(`tool:${t.id}`) ? '✓ ' : ''}${t.title}`}
              variant={tool === t.id ? 'primary' : 'secondary'}
              onPress={() => {
                setTool(t.id);
                setEvidence(null);
                mark(`tool:${t.id}`);
              }}
              style={{ paddingVertical: 8, paddingHorizontal: 12 }}
            />
          ))}
        </Row>

        {(evidence === 'lastYear' || tool === 'summary' || tool === 'compare') && (
          <Row>
            <Muted>Variable:</Muted>
            {VARS.map((v) => (
              <Button key={v} title={VARIABLE_LABEL[v]} variant={variable === v ? 'primary' : 'ghost'} onPress={() => setVariable(v)} style={{ paddingVertical: 6, paddingHorizontal: 8 }} />
            ))}
          </Row>
        )}

        {evidence && evidence !== 'lastYear' && (
          <Card style={{ paddingHorizontal: 0 }}>
            <View style={{ paddingHorizontal: 16 }}>
              <H2>{VARIABLE_LABEL[evidence as Variable]} — this year</H2>
              <Muted>{EVIDENCE.find((e) => e.id === evidence)?.description}</Muted>
            </View>
            <LineChart width={chartW} series={[{ values: col('thisYear', evidence as Variable), color: colors.teal, label: 'This year' }]} xTicks={MONTH_TICKS} xTickFormat={(v) => MONTHS[MONTH_TICKS.indexOf(v)] ?? ''} />
          </Card>
        )}

        {evidence === 'lastYear' && (
          <Card style={{ paddingHorizontal: 0 }}>
            <View style={{ paddingHorizontal: 16 }}>
              <H2>{VARIABLE_LABEL[variable]}: this year vs last year</H2>
            </View>
            <LineChart
              width={chartW}
              series={[
                { values: col('lastYear', variable), color: colors.faint, label: 'Last year' },
                { values: col('thisYear', variable), color: colors.teal, label: 'This year' },
              ]}
              xTicks={MONTH_TICKS}
              xTickFormat={(v) => MONTHS[MONTH_TICKS.indexOf(v)] ?? ''}
            />
          </Card>
        )}

        {tool === 'summary' && <SummaryTool variable={variable} />}
        {tool === 'compare' && <CompareTool variable={variable} />}
        {tool === 'correlation' && <CorrelationTool width={chartW} />}
        {tool === 'regression' && <RegressionTool />}
        {!evidence && !tool && <Muted>Pick a piece of evidence or a tool. Take your time — you are scored on careful reasoning, not speed.</Muted>}

        <Button title="Write my report →" onPress={() => setStage('report')} />
      </Screen>
    );

  if (stage === 'report')
    return (
      <Screen>
        <H1>Investigation report</H1>
        {HYPOTHESES.map((h) => (
          <Card key={h.id}>
            <Text style={styles.body}>
              <Text style={{ color: colors.accent, fontWeight: '800' }}>{h.id} </Text>
              {h.text}
            </Text>
            <Row>
              {VERDICT_OPTIONS.map((v) => (
                <Button key={v.id} title={v.label} variant={report.verdicts[h.id] === v.id ? 'primary' : 'secondary'} onPress={() => setReport((r) => ({ ...r, verdicts: { ...r.verdicts, [h.id]: v.id } }))} style={{ flex: 1, paddingHorizontal: 6 }} />
              ))}
            </Row>
          </Card>
        ))}
        <Card>
          <H2>Overall conclusion</H2>
          {OVERALL_OPTIONS.map((o) => (
            <Option key={o.id} label={o.label} selected={report.overall === o.id} onPress={() => setReport((r) => ({ ...r, overall: o.id }))} />
          ))}
        </Card>
        <Card>
          <H2>Does this analysis prove that higher patient volume caused the longer waits?</H2>
          {CAUSATION_OPTIONS.map((o) => (
            <Option key={o.id} label={o.label} selected={report.causation === o.id} onPress={() => setReport((r) => ({ ...r, causation: o.id }))} />
          ))}
        </Card>
        <Card>
          <H2>What additional data would help? (choose any)</H2>
          {FURTHER_DATA_OPTIONS.map((o) => (
            <Option key={o.id} label={o.label} selected={report.further.includes(o.id)} onPress={() => setReport((r) => ({ ...r, further: r.further.includes(o.id) ? r.further.filter((f) => f !== o.id) : [...r.further, o.id] }))} />
          ))}
        </Card>
        <Row>
          <Button title="← Back to evidence" variant="secondary" onPress={() => setStage('investigate')} style={{ flex: 1 }} />
          <Button title="Submit" onPress={submit} disabled={!complete} style={{ flex: 1 }} />
        </Row>
        {!complete && <Muted>Give a verdict for each hypothesis, an overall conclusion and an answer on causation.</Muted>}
      </Screen>
    );

  return (
    <Screen>
      {result && (
        <>
          <ScoreBanner score={result.total} title="Case closed">
            <StatLine label="Conclusions" value={`${result.conclusion} / 60`} />
            <StatLine label="Method (evidence & tools used)" value={`${result.method} / 25`} />
            <StatLine label="Causal reasoning & further data" value={`${result.reasoning} / 15`} />
          </ScoreBanner>
          {result.feedback.length > 0 && (
            <Card>
              <H2>Feedback</H2>
              {result.feedback.map((f) => (
                <Body key={f}>• {f}</Body>
              ))}
            </Card>
          )}
          <Card tone="amber">
            <H2>How the data were made</H2>
            <Body>{CASE_REVEAL}</Body>
            <Muted>In real investigations you never see this — which is exactly why careful, humble conclusions matter.</Muted>
          </Card>
          <Button
            title="Replay case"
            variant="secondary"
            onPress={() => {
              setStage('brief');
              setInspected(new Set());
              setReport({ verdicts: {}, further: [] });
              setResult(null);
              setEvidence(null);
              setTool(null);
            }}
          />
        </>
      )}
    </Screen>
  );
}

/* ---------- Tool panels ---------- */

function SummaryTool({ variable }: { variable: Variable }) {
  const data = getCase001Data();
  const rows = useMemo(
    () =>
      (['lastYear', 'thisYear'] as const).flatMap((y) =>
        MONTHS.map((m) => ({ label: `${y === 'thisYear' ? 'This' : 'Last'} year · ${m}`, s: summarize(data[y].filter((d) => d.month === m).map((d) => d[variable])) })),
      ),
    [data, variable],
  );
  return (
    <Card>
      <H2>{VARIABLE_LABEL[variable]} by month</H2>
      <Row style={{ justifyContent: 'space-between' }}>
        <Muted style={{ flex: 2 }}>Period</Muted>
        <Muted style={{ flex: 1, textAlign: 'right' }}>Mean</Muted>
        <Muted style={{ flex: 1, textAlign: 'right' }}>Median</Muted>
        <Muted style={{ flex: 1, textAlign: 'right' }}>SD</Muted>
      </Row>
      {rows.map(({ label, s }) => (
        <Row key={label} style={{ justifyContent: 'space-between', borderBottomWidth: 0.5, borderBottomColor: colors.border, paddingVertical: 3 }}>
          <Text style={[styles.muted, { flex: 2, color: colors.text }]}>{label}</Text>
          <Text style={[styles.mono, { flex: 1, textAlign: 'right' }]}>{fmt(s.mean, 1)}</Text>
          <Text style={[styles.mono, { flex: 1, textAlign: 'right' }]}>{fmt(s.median, 1)}</Text>
          <Text style={[styles.mono, { flex: 1, textAlign: 'right' }]}>{fmt(s.sd, 1)}</Text>
        </Row>
      ))}
      <Muted>The mean is pulled by extreme days; the median is not. SD shows day-to-day variability.</Muted>
    </Card>
  );
}

function CompareTool({ variable }: { variable: Variable }) {
  const data = getCase001Data();
  const t = useMemo(() => welchTTest(data.thisYear.map((d) => d[variable]), data.lastYear.map((d) => d[variable])), [data, variable]);
  return (
    <Card>
      <H2>This year vs last year (Sep–Nov)</H2>
      <Muted>{VARIABLE_LABEL[variable]} · Welch two-sample t-test</Muted>
      <StatLine label="Difference in means (this − last)" value={fmt(t.meanDiff, 2)} />
      <StatLine label="95% CI for the difference" value={`${fmt(t.ci.lower, 2)} to ${fmt(t.ci.upper, 2)}`} />
      <StatLine label="t (df)" value={`${fmt(t.t, 2)} (${fmt(t.df, 1)})`} />
      <StatLine label="p-value" value={fmtP(t.p)} />
      <Muted>A confidence interval that excludes 0 suggests a real difference between years. Daily values are treated as independent here — a simplification, as neighbouring days can be correlated.</Muted>
    </Card>
  );
}

function CorrelationTool({ width }: { width: number }) {
  const data = getCase001Data();
  const wait = data.thisYear.map((d) => d.wait);
  const pts = data.thisYear.map((d) => d.patients);
  const nur = data.thisYear.map((d) => d.nurses);
  const cp = useMemo(() => correlationTest(pts, wait), []); // eslint-disable-line react-hooks/exhaustive-deps
  const cn = useMemo(() => correlationTest(nur, wait), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Card style={{ paddingHorizontal: 8 }}>
      <View style={{ paddingHorizontal: 8 }}>
        <H2>Correlation with waiting time (this year)</H2>
        <StatLine label="Patients ↔ wait: r (95% CI)" value={`${fmt(cp.r)} (${fmt(cp.ci.lower)}, ${fmt(cp.ci.upper)})`} />
        <StatLine label="  p-value" value={fmtP(cp.p)} />
        <StatLine label="Nurses ↔ wait: r (95% CI)" value={`${fmt(cn.r)} (${fmt(cn.ci.lower)}, ${fmt(cn.ci.upper)})`} />
        <StatLine label="  p-value" value={fmtP(cn.p)} />
      </View>
      <ScatterPlot x={pts} y={wait} width={width + 8} xLabel="Patients per day" yLabel="Wait (min)" />
      <Muted style={{ paddingHorizontal: 8 }}>Association is not causation: patient numbers and waits both rise through autumn, so part of this correlation may reflect the season.</Muted>
    </Card>
  );
}

function RegressionTool() {
  const data = getCase001Data();
  const reg = useMemo(() => regression(data.thisYear.map((d) => d.wait), { patients: data.thisYear.map((d) => d.patients), nurses: data.thisYear.map((d) => d.nurses) }), [data]);
  return (
    <Card>
      <H2>Regression: wait ~ patients + nurses</H2>
      <Muted>This year, n = {reg.n}. Each coefficient is the change in mean wait (minutes) per one-unit change, holding the other variable fixed.</Muted>
      {reg.coefficients.map((c) => (
        <View key={c.name} style={{ paddingVertical: 4, borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
          <Text style={[styles.body, { fontWeight: '700' }]}>{c.name}</Text>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={styles.mono}>β = {fmt(c.estimate, 2)}</Text>
            <Text style={styles.muted}>
              95% CI {fmt(c.ci.lower, 2)} to {fmt(c.ci.upper, 2)} · p {fmtP(c.p)}
            </Text>
          </Row>
        </View>
      ))}
      <StatLine label="R²" value={fmt(reg.r2, 3)} />
      <Muted>Day to day, fewer nurses is associated with longer waits. But whether staffing explains the increase depends on whether staffing actually fell — compare the years to check.</Muted>
    </Card>
  );
}
