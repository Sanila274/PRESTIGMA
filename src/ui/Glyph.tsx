import React from 'react';
import Svg, { Circle, G, Path, Polygon, Rect } from 'react-native-svg';
import { Glyph as GlyphT, PALETTE } from '../engine/visual';

function ShapeAt({ shape, cx, cy, s, color, rotation }: { shape: GlyphT['shape']; cx: number; cy: number; s: number; color: string; rotation: number }) {
  const t = `rotate(${rotation} ${cx} ${cy})`;
  switch (shape) {
    case 'circle':
      return <Circle cx={cx} cy={cy} r={s * 0.45} fill={color} />;
    case 'square':
      return <Rect x={cx - s * 0.4} y={cy - s * 0.4} width={s * 0.8} height={s * 0.8} rx={3} fill={color} transform={t} />;
    case 'triangle':
      return <Polygon points={`${cx},${cy - s * 0.48} ${cx + s * 0.46},${cy + s * 0.38} ${cx - s * 0.46},${cy + s * 0.38}`} fill={color} transform={t} />;
    case 'diamond':
      return <Polygon points={`${cx},${cy - s * 0.5} ${cx + s * 0.4},${cy} ${cx},${cy + s * 0.5} ${cx - s * 0.4},${cy}`} fill={color} transform={t} />;
    case 'arrow':
      // points up at rotation 0
      return (
        <G transform={t}>
          <Path d={`M ${cx} ${cy - s * 0.5} L ${cx + s * 0.42} ${cy} L ${cx + s * 0.16} ${cy} L ${cx + s * 0.16} ${cy + s * 0.5} L ${cx - s * 0.16} ${cy + s * 0.5} L ${cx - s * 0.16} ${cy} L ${cx - s * 0.42} ${cy} Z`} fill={color} />
        </G>
      );
  }
}

export function GlyphView({ glyph, size }: { glyph: GlyphT; size: number }) {
  const color = PALETTE[glyph.color];
  const n = glyph.count;
  const s = n === 1 ? size * 0.55 : n === 2 ? size * 0.36 : size * 0.3;
  const positions: [number, number][] =
    n === 1
      ? [[0.5, 0.5]]
      : n === 2
        ? [
            [0.3, 0.5],
            [0.7, 0.5],
          ]
        : [
            [0.5, 0.28],
            [0.27, 0.7],
            [0.73, 0.7],
          ];
  return (
    <Svg width={size} height={size}>
      {positions.map(([px, py], i) => (
        <ShapeAt key={i} shape={glyph.shape} cx={px * size} cy={py * size} s={s} color={color} rotation={glyph.rotation} />
      ))}
    </Svg>
  );
}
