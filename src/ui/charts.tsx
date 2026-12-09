import React from 'react';
import { Platform, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { colors } from './theme';

const PAD = { l: 44, r: 12, t: 12, b: 34 };
const CHART_FONT = Platform.OS === 'web' ? 'system-ui, -apple-system, Segoe UI, sans-serif' : undefined;

export function niceTicks(min: number, max: number, count = 5): number[] {
  if (min === max) return [min];
  const span = max - min;
  const step0 = span / count;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const norm = step0 / mag;
  const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag;
  const start = Math.ceil(min / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= max + 1e-9; v += step) ticks.push(+v.toFixed(10));
  return ticks;
}

function extent(values: number[], padFrac = 0.06): [number, number] {
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (lo === hi) {
    lo -= 1;
    hi += 1;
  }
  const p = (hi - lo) * padFrac;
  return [lo - p, hi + p];
}

const tickLabel = (v: number) => (Math.abs(v) >= 1000 ? `${Math.round(v / 100) / 10}k` : Number.isInteger(v) ? String(v) : v.toFixed(1));

function Axes({ w, h, xr, yr, xLabel, yLabel, xTicks, yTicks, xTickFormat }: { w: number; h: number; xr: [number, number]; yr: [number, number]; xLabel?: string; yLabel?: string; xTicks?: number[]; yTicks?: number[]; xTickFormat?: (v: number) => string }) {
  const sx = (v: number) => PAD.l + ((v - xr[0]) / (xr[1] - xr[0])) * (w - PAD.l - PAD.r);
  const sy = (v: number) => h - PAD.b - ((v - yr[0]) / (yr[1] - yr[0])) * (h - PAD.t - PAD.b);
  return (
    <G>
      {(yTicks ?? niceTicks(yr[0], yr[1], 4)).map((t) => (
        <G key={`y${t}`}>
          <Line x1={PAD.l} x2={w - PAD.r} y1={sy(t)} y2={sy(t)} stroke={colors.border} strokeWidth={1} />
          <SvgText fontFamily={CHART_FONT} x={PAD.l - 6} y={sy(t) + 4} fontSize={10} fill={colors.faint} textAnchor="end">
            {tickLabel(t)}
          </SvgText>
        </G>
      ))}
      {(xTicks ?? niceTicks(xr[0], xr[1], 5)).map((t) => (
        <SvgText fontFamily={CHART_FONT} key={`x${t}`} x={sx(t)} y={h - PAD.b + 14} fontSize={10} fill={colors.faint} textAnchor="middle">
          {xTickFormat ? xTickFormat(t) : tickLabel(t)}
        </SvgText>
      ))}
      <Line x1={PAD.l} x2={w - PAD.r} y1={h - PAD.b} y2={h - PAD.b} stroke={colors.muted} strokeWidth={1} />
      {xLabel ? (
        <SvgText fontFamily={CHART_FONT} x={(PAD.l + w - PAD.r) / 2} y={h - 4} fontSize={11} fill={colors.muted} textAnchor="middle">
          {xLabel}
        </SvgText>
      ) : null}
      {yLabel ? (
        <SvgText fontFamily={CHART_FONT} x={10} y={(PAD.t + h - PAD.b) / 2} fontSize={11} fill={colors.muted} textAnchor="middle" transform={`rotate(-90 10 ${(PAD.t + h - PAD.b) / 2})`}>
          {yLabel}
        </SvgText>
      ) : null}
    </G>
  );
}

export function ScatterPlot({ x, y, width, height = 260, xLabel, yLabel, fitLine, highlight = [] }: { x: number[]; y: number[]; width: number; height?: number; xLabel?: string; yLabel?: string; fitLine?: { slope: number; intercept: number }; highlight?: number[] }) {
  const xr = extent(x);
  const yr = extent(y);
  const sx = (v: number) => PAD.l + ((v - xr[0]) / (xr[1] - xr[0])) * (width - PAD.l - PAD.r);
  const sy = (v: number) => height - PAD.b - ((v - yr[0]) / (yr[1] - yr[0])) * (height - PAD.t - PAD.b);
  return (
    <Svg width={width} height={height}>
      <Axes w={width} h={height} xr={xr} yr={yr} xLabel={xLabel} yLabel={yLabel} />
      {fitLine && <Line x1={sx(xr[0])} y1={sy(fitLine.intercept + fitLine.slope * xr[0])} x2={sx(xr[1])} y2={sy(fitLine.intercept + fitLine.slope * xr[1])} stroke={colors.pink} strokeWidth={2} strokeDasharray="6 4" />}
      {x.map((xi, i) => (
        <Circle key={i} cx={sx(xi)} cy={sy(y[i])} r={highlight.includes(i) ? 6 : 4.2} fill={highlight.includes(i) ? colors.amber : colors.teal} fillOpacity={0.85} stroke={colors.bg} strokeWidth={1} />
      ))}
    </Svg>
  );
}

export interface Series {
  values: number[];
  color: string;
  label: string;
}

/** Multi-series line chart over an index axis (e.g. day 0..90) with optional month labels. */
export function LineChart({ series, width, height = 220, yLabel, xTicks, xTickFormat }: { series: Series[]; width: number; height?: number; yLabel?: string; xTicks?: number[]; xTickFormat?: (v: number) => string }) {
  const n = Math.max(...series.map((s) => s.values.length));
  const yr = extent(series.flatMap((s) => s.values));
  const xr: [number, number] = [0, n - 1];
  const sx = (v: number) => PAD.l + ((v - xr[0]) / (xr[1] - xr[0])) * (width - PAD.l - PAD.r);
  const sy = (v: number) => height - PAD.b - ((v - yr[0]) / (yr[1] - yr[0])) * (height - PAD.t - PAD.b);
  return (
    <View>
      <Svg width={width} height={height}>
        <Axes w={width} h={height} xr={xr} yr={yr} yLabel={yLabel} xTicks={xTicks} xTickFormat={xTickFormat} />
        {series.map((s) => (
          <Path key={s.label} d={s.values.map((v, i) => `${i === 0 ? 'M' : 'L'}${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join(' ')} fill="none" stroke={s.color} strokeWidth={1.8} strokeLinejoin="round" />
        ))}
      </Svg>
      <View style={{ flexDirection: 'row', gap: 14, paddingLeft: PAD.l, flexWrap: 'wrap' }}>
        {series.map((s) => (
          <View key={s.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 14, height: 3, borderRadius: 2, backgroundColor: s.color }} />
            <Text style={{ color: colors.muted, fontSize: 11 }}>{s.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Observed vs theoretical probability bars. */
export function ProbabilityBars({ labels, theoretical, observed, width, height = 220 }: { labels: string[]; theoretical: number[]; observed: number[] | null; width: number; height?: number }) {
  const maxP = Math.max(...theoretical, ...(observed ?? [0])) * 1.15;
  const yr: [number, number] = [0, maxP];
  const inner = width - PAD.l - PAD.r;
  const slot = inner / labels.length;
  const bw = Math.min(28, slot * 0.36);
  const sy = (v: number) => height - PAD.b - (v / maxP) * (height - PAD.t - PAD.b);
  return (
    <Svg width={width} height={height}>
      <Axes w={width} h={height} xr={[0, 1]} yr={yr} xTicks={[]} />
      {labels.map((lab, i) => {
        const cx = PAD.l + slot * (i + 0.5);
        return (
          <G key={lab}>
            <Rect x={cx - bw - 1} y={sy(theoretical[i])} width={bw} height={height - PAD.b - sy(theoretical[i])} fill={colors.accent} opacity={0.85} rx={3} />
            {observed && <Rect x={cx + 1} y={sy(observed[i])} width={bw} height={height - PAD.b - sy(observed[i])} fill={colors.teal} opacity={0.9} rx={3} />}
            <SvgText fontFamily={CHART_FONT} x={cx} y={height - PAD.b + 14} fontSize={labels.length > 6 ? 9 : 10.5} fill={colors.muted} textAnchor="middle">
              {lab}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

/** Time series of readings where the player can tap points to flag them. */
export function SelectableSeries({ values, selected, onToggle, width, height = 240, reveal, fences }: { values: number[]; selected: number[]; onToggle?: (i: number) => void; width: number; height?: number; reveal?: number[]; fences?: { lower: number; upper: number } }) {
  const yr = extent([...values, ...(fences ? [fences.lower, fences.upper] : [])], 0.1);
  const xr: [number, number] = [-0.5, values.length - 0.5];
  const sx = (v: number) => PAD.l + ((v - xr[0]) / (xr[1] - xr[0])) * (width - PAD.l - PAD.r);
  const sy = (v: number) => height - PAD.b - ((v - yr[0]) / (yr[1] - yr[0])) * (height - PAD.t - PAD.b);
  return (
    <Svg width={width} height={height}>
      <Axes w={width} h={height} xr={xr} yr={yr} xLabel="Observation" xTicks={[0, 9, 19, 29]} xTickFormat={(v) => String(v + 1)} />
      {fences && (
        <>
          <Line x1={PAD.l} x2={width - PAD.r} y1={sy(fences.upper)} y2={sy(fences.upper)} stroke={colors.amber} strokeDasharray="5 4" />
          <Line x1={PAD.l} x2={width - PAD.r} y1={sy(fences.lower)} y2={sy(fences.lower)} stroke={colors.amber} strokeDasharray="5 4" />
        </>
      )}
      <Path d={values.map((v, i) => `${i === 0 ? 'M' : 'L'}${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join(' ')} stroke={colors.faint} strokeWidth={1.2} fill="none" />
      {values.map((v, i) => {
        const isSel = selected.includes(i);
        const isTrue = reveal?.includes(i);
        const fill = reveal ? (isTrue ? colors.good : isSel ? colors.bad : colors.teal) : isSel ? colors.amber : colors.teal;
        return (
          <G key={i}>
            <Circle cx={sx(i)} cy={sy(v)} r={isSel || isTrue ? 7 : 4.5} fill={fill} stroke={isSel ? '#fff' : colors.bg} strokeWidth={isSel ? 1.5 : 1} />
            {onToggle && <Circle cx={sx(i)} cy={sy(v)} r={14} fill="transparent" onPress={() => onToggle(i)} />}
          </G>
        );
      })}
    </Svg>
  );
}

/** Simple horizontal bar for dashboard skills (0–100). */
export function SkillBar({ value, width }: { value: number; width: number }) {
  return (
    <Svg width={width} height={10}>
      <Rect x={0} y={0} width={width} height={10} rx={5} fill={colors.surfaceAlt} />
      <Rect x={0} y={0} width={Math.max(0, Math.min(1, value / 100)) * width} height={10} rx={5} fill={colors.accent} />
    </Svg>
  );
}

/** Grouped bar chart with any number of series. */
export function BarChart({ labels, series, width, height = 220, percent, yLabel }: { labels: string[]; series: { label: string; values: number[]; color?: string }[]; width: number; height?: number; percent?: boolean; yLabel?: string }) {
  const palette = [colors.accent, colors.teal, colors.amber, colors.pink, colors.good];
  const maxV = Math.max(...series.flatMap((s) => s.values), 1e-9) * 1.12;
  const inner = width - PAD.l - PAD.r;
  const slot = inner / labels.length;
  const bw = Math.min(30, (slot * 0.8) / series.length);
  const sy = (v: number) => height - PAD.b - (v / maxV) * (height - PAD.t - PAD.b);
  const ticks = niceTicks(0, maxV, 4);
  return (
    <View>
      <Svg width={width} height={height}>
        {ticks.map((t) => (
          <G key={t}>
            <Line x1={PAD.l} x2={width - PAD.r} y1={sy(t)} y2={sy(t)} stroke={colors.border} strokeWidth={1} />
            <SvgText fontFamily={CHART_FONT} x={PAD.l - 6} y={sy(t) + 4} fontSize={10} fill={colors.faint} textAnchor="end">
              {percent ? `${Math.round(t * 100)}%` : tickLabel(t)}
            </SvgText>
          </G>
        ))}
        <Line x1={PAD.l} x2={width - PAD.r} y1={height - PAD.b} y2={height - PAD.b} stroke={colors.muted} strokeWidth={1} />
        {labels.map((lab, i) => {
          const x0 = PAD.l + slot * i + (slot - bw * series.length) / 2;
          return (
            <G key={`${lab}-${i}`}>
              {series.map((s, j) => (
                <Rect key={s.label} x={x0 + j * bw + 1} y={sy(s.values[i])} width={bw - 2} height={Math.max(0, height - PAD.b - sy(s.values[i]))} rx={3} fill={s.color ?? palette[j % palette.length]} opacity={0.9} />
              ))}
              <SvgText fontFamily={CHART_FONT} x={PAD.l + slot * (i + 0.5)} y={height - PAD.b + 14} fontSize={labels.length > 8 ? 8.5 : 10.5} fill={colors.muted} textAnchor="middle">
                {lab}
              </SvgText>
            </G>
          );
        })}
        {yLabel ? (
          <SvgText fontFamily={CHART_FONT} x={10} y={(PAD.t + height - PAD.b) / 2} fontSize={11} fill={colors.muted} textAnchor="middle" transform={`rotate(-90 10 ${(PAD.t + height - PAD.b) / 2})`}>
            {yLabel}
          </SvgText>
        ) : null}
      </Svg>
      {series.length > 1 && (
        <View style={{ flexDirection: 'row', gap: 14, paddingLeft: PAD.l, flexWrap: 'wrap' }}>
          {series.map((s, j) => (
            <View key={s.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: s.color ?? palette[j % palette.length] }} />
              <Text style={{ color: colors.muted, fontSize: 11 }}>{s.label}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
