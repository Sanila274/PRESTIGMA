import React from 'react';
import Svg, { Circle, Defs, Line, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { BARS, BASELINE, CURVE_PATH, LOGO_VIEWBOX, SIGMA_PATH } from './logoPaths';

/** The PRESTIGMA mark: Σ over a normal curve with a histogram beneath. */
export function Logo({ size = 96, background = true }: { size?: number; background?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox={LOGO_VIEWBOX}>
      <Defs>
        <LinearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#151036" />
          <Stop offset="0.55" stopColor="#0D1124" />
          <Stop offset="1" stopColor="#070A14" />
        </LinearGradient>
        <RadialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor="#8B7CF6" stopOpacity="0.28" />
          <Stop offset="1" stopColor="#8B7CF6" stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id="curve" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#2DD4BF" />
          <Stop offset="0.5" stopColor="#8B7CF6" />
          <Stop offset="1" stopColor="#F472B6" />
        </LinearGradient>
        <LinearGradient id="bar" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#8B7CF6" stopOpacity="0.38" />
          <Stop offset="1" stopColor="#8B7CF6" stopOpacity="0.06" />
        </LinearGradient>
      </Defs>
      {background && (
        <>
          <Rect width="1024" height="1024" rx="224" fill="url(#bg)" />
          <Circle cx="512" cy="430" r="380" fill="url(#glow)" />
        </>
      )}
      {BARS.map(([x, y, w, h], i) => (
        <Rect key={i} x={x} y={y} width={w} height={h} rx={8} fill="url(#bar)" opacity={0.9} />
      ))}
      <Line x1={BASELINE.x1} y1={BASELINE.y} x2={BASELINE.x2} y2={BASELINE.y} stroke="#94A3B8" strokeOpacity={0.45} strokeWidth={10} strokeLinecap="round" />
      <Path d={CURVE_PATH} fill="none" stroke="url(#curve)" strokeWidth={34} strokeLinecap="round" strokeLinejoin="round" />
      <Path d={SIGMA_PATH} fill="none" stroke="#F8FAFC" strokeWidth={58} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="512" cy="215" r="20" fill="#2DD4BF" />
    </Svg>
  );
}
