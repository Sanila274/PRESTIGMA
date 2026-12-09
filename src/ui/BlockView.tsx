import React from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';
import type { Block } from '../engine/cases/types';
import { BarChart, LineChart, ScatterPlot } from './charts';
import { StatLine, styles } from './components';
import { colors } from './theme';

/** Renders the analysis blocks produced by investigation cases. */
export function BlockView({ blocks }: { blocks: Block[] }) {
  const { width } = useWindowDimensions();
  const chartW = Math.min(width, 720) - 32 - 16;
  return (
    <View style={{ gap: 10 }}>
      {blocks.map((b, i) => {
        switch (b.type) {
          case 'text':
            return (
              <Text key={i} style={[styles.body, { fontWeight: '600' }]}>
                {b.text}
              </Text>
            );
          case 'note':
            return (
              <Text key={i} style={styles.muted}>
                {b.text}
              </Text>
            );
          case 'stats':
            return (
              <View key={i}>
                {b.rows.map(([l, v]) => (
                  <StatLine key={l} label={l} value={v} />
                ))}
              </View>
            );
          case 'table':
            return <TableBlock key={i} head={b.head} rows={b.rows} />;
          case 'line': {
            const xTicks = b.xTicks?.map((t) => t.at);
            return <LineChart key={i} width={chartW} series={b.series.map((s) => ({ ...s, color: s.color ?? colors.teal }))} yLabel={b.yLabel} xTicks={xTicks} xTickFormat={b.xTicks ? (v) => b.xTicks!.find((t) => t.at === v)?.label ?? '' : undefined} />;
          }
          case 'scatter':
            return <ScatterPlot key={i} x={b.x} y={b.y} width={chartW} xLabel={b.xLabel} yLabel={b.yLabel} fitLine={b.fit} />;
          case 'bars':
            return <BarChart key={i} labels={b.labels} series={b.series} width={chartW} percent={b.percent} yLabel={b.yLabel} />;
        }
      })}
    </View>
  );
}

function TableBlock({ head, rows }: { head: string[]; rows: string[][] }) {
  const { width } = useWindowDimensions();
  const avail = Math.min(width, 720) - 32 - 32 - 6;
  const first = Math.max(100, avail * (head.length > 3 ? 0.3 : 0.42));
  const other = Math.max(70, (avail - first) / Math.max(1, head.length - 1));
  const cell = (t: string, j: number, header = false) => (
    <Text key={j} style={[header ? styles.muted : j === 0 ? [styles.muted, { color: colors.text }] : styles.mono, { width: j === 0 ? first : other, textAlign: j === 0 ? 'left' : 'right', fontSize: header ? 12 : 13, paddingRight: j === 0 ? 6 : 0 }]}>
      {t}
    </Text>
  );
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View>
        <View style={{ flexDirection: 'row', paddingBottom: 4, borderBottomWidth: 1, borderBottomColor: colors.border }}>{head.map((h, j) => cell(h, j, true))}</View>
        {rows.map((r, i) => (
          <View key={i} style={{ flexDirection: 'row', paddingVertical: 4, borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
            {r.map((c, j) => cell(c, j))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
