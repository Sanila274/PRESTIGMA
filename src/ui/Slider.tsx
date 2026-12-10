import React, { useRef, useState } from 'react';
import { GestureResponderEvent, Pressable, Text, View } from 'react-native';
import { colors, font } from './theme';

/** Touch slider for values 0–1 (works on iOS, Android and web), with ± buttons for fine control. */
export function Slider({ value, onChange, disabled, band }: { value: number; onChange: (v: number) => void; disabled?: boolean; band?: { lo: number; hi: number } }) {
  const [w, setW] = useState(1);
  const left = useRef(0);
  const set = (e: GestureResponderEvent) => {
    const x = e.nativeEvent.pageX - left.current;
    onChange(Math.round(Math.max(0, Math.min(1, x / w)) * 100) / 100);
  };
  const nudge = (d: number) => onChange(Math.round(Math.max(0, Math.min(1, value + d)) * 100) / 100);
  return (
    <View style={{ gap: 10 }}>
      <Text style={{ color: colors.text, fontFamily: font.mono, fontSize: 40, textAlign: 'center' }}>{value.toFixed(2)}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Decrease" disabled={disabled} onPress={() => nudge(-0.01)} style={btn}>
          <Text style={btnText}>−</Text>
        </Pressable>
        <View
          style={{ flex: 1, height: 44, justifyContent: 'center' }}
          onLayout={(e) => {
            setW(e.nativeEvent.layout.width);
            // pageX of the track is measured on first touch
          }}
          onStartShouldSetResponder={() => !disabled}
          onMoveShouldSetResponder={() => !disabled}
          onResponderGrant={(e) => {
            left.current = e.nativeEvent.pageX - e.nativeEvent.locationX;
            set(e);
          }}
          onResponderMove={set}
          accessibilityRole="adjustable"
          accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.surfaceAlt }} />
          {band && <View pointerEvents="none" style={{ position: 'absolute', left: `${band.lo * 100}%`, width: `${(band.hi - band.lo) * 100}%`, height: 16, borderRadius: 4, backgroundColor: colors.amber, opacity: 0.85 }} />}
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, width: `${value * 100}%`, height: 8, borderRadius: 4, backgroundColor: band ? 'transparent' : colors.accent }} />
          {band ? (
            <View pointerEvents="none" style={{ position: 'absolute', left: `${value * 100}%`, marginLeft: -2, width: 4, height: 30, borderRadius: 2, backgroundColor: colors.text }} />
          ) : (
            <View pointerEvents="none" style={{ position: 'absolute', left: `${value * 100}%`, marginLeft: -13, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.text, borderWidth: 3, borderColor: colors.accent }} />
          )}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Increase" disabled={disabled} onPress={() => nudge(0.01)} style={btn}>
          <Text style={btnText}>+</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 54 }}>
        {['0', '0.25', '0.5', '0.75', '1'].map((t) => (
          <Text key={t} style={{ color: colors.faint, fontSize: 11 }}>
            {t}
          </Text>
        ))}
      </View>
    </View>
  );
}

const btn = { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, alignItems: 'center' as const, justifyContent: 'center' as const };
const btnText = { color: colors.text, fontSize: 22, fontWeight: '700' as const };
