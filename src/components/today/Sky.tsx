import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { Text } from "@/components/Text";

/**
 * The day's sun line on the Today painting: a dotted arc from sunrise to
 * sunset with the sun where it is now (design v3, board B · Today).
 */
export function SunArc({
  width,
  sunrise,
  sunset,
  now = new Date(),
  labels,
}: {
  width: number;
  sunrise: Date | null;
  sunset: Date | null;
  now?: Date;
  /** Wall-clock labels in the Panchang city's zone, read off the ISO strings. */
  labels?: [string, string];
}) {
  const h = 38;
  const x0 = width * (52 / 350);
  const x1 = width * (298 / 350);
  let t = 0.5;
  if (sunrise && sunset && sunset > sunrise) {
    t = (now.getTime() - sunrise.getTime()) / (sunset.getTime() - sunrise.getTime());
  }
  const up = t >= 0 && t <= 1;
  const tt = Math.min(1, Math.max(0, t));
  // Quadratic Bézier M x0 30 Q mid -6 x1 30.
  const mid = width / 2;
  const bx = (1 - tt) * (1 - tt) * x0 + 2 * (1 - tt) * tt * mid + tt * tt * x1;
  const by = (1 - tt) * (1 - tt) * 30 + 2 * (1 - tt) * tt * -6 + tt * tt * 30;
  const fmt = (d: Date | null) => labels?.[d === sunrise ? 0 : 1] ?? "—";
  return (
    <View style={{ height: h }}>
      <Svg width={width} height={h} viewBox={`0 0 ${width} ${h}`} fill="none">
        <Path
          d={`M${x0} 30 Q${mid} -6 ${x1} 30`}
          stroke="rgba(246,243,236,0.28)"
          strokeWidth={1.2}
          strokeDasharray="2 5"
        />
        <Path d={`M0 30 H${width}`} stroke="rgba(246,243,236,0.18)" strokeWidth={1} />
        {up ? (
          <>
            <Circle cx={bx} cy={by} r={9} fill="rgba(233,205,106,0.25)" />
            <Circle cx={bx} cy={by} r={4} fill="#e9cd6a" />
          </>
        ) : null}
      </Svg>
      <Text style={[styles.time, { left: 0 }]}>{fmt(sunrise)}</Text>
      <Text style={[styles.time, { right: 0 }]}>{fmt(sunset)}</Text>
    </View>
  );
}

/**
 * Moon phase glyph from the tithi (1–15 waxing, 16–30 waning).
 * Lit part filled; the disc outlined.
 */
export function MoonPhase({
  tithiIndex,
  size = 22,
  stroke = "rgba(246,243,236,0.82)",
  fill = "#f6f3ec",
}: {
  tithiIndex: number | null | undefined;
  size?: number;
  stroke?: string;
  fill?: string;
}) {
  const t = tithiIndex && tithiIndex >= 1 && tithiIndex <= 30 ? tithiIndex : 15;
  const waxing = t <= 15;
  const f = waxing ? t / 15 : (30 - t) / 15; // lit fraction 0..1
  const rx = Math.max(0.01, 8 * Math.abs(1 - 2 * f)).toFixed(2);
  // Screen coordinates: clockwise is top → right → bottom → left.
  const d = waxing
    ? `M12 4a8 8 0 0 1 0 16a${rx} 8 0 0 ${f < 0.5 ? 0 : 1} 0 -16z`
    : `M12 4a8 8 0 0 0 0 16a${rx} 8 0 0 ${f < 0.5 ? 1 : 0} 0 -16z`;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={8} fill="none" stroke={stroke} strokeWidth={1.2} />
      {f > 0.02 ? <Path d={d} fill={fill} opacity={0.92} /> : null}
    </Svg>
  );
}

const styles = StyleSheet.create({
  time: {
    position: "absolute",
    bottom: 10,
    fontFamily: "Sora_400Regular",
    fontSize: 13,
    lineHeight: 18,
    color: "rgba(246,243,236,0.82)",
  },
});
