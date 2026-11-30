import React from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";
import { useTheme } from "@/context/ThemeContext";

type Props = {
  intensity?: "default" | "strong" | "soft";
};

/**
 * Design v3 page atmosphere: still air. The ground colour with one soft teal
 * light from the top-left, taken from the app's paintings
 * (radial-gradient(115% 36% at 12% 0%, atmosphereTeal, transparent 72%)).
 * Nothing moves, so there is nothing to switch off under reduced motion.
 */
export function Atmosphere({ intensity = "default" }: Props) {
  const { colors, mode } = useTheme();
  const { width, height } = useWindowDimensions();
  const strength =
    intensity === "strong" ? 0.32 : intensity === "soft" ? 0.16 : mode === "dark" ? 0.22 : 1;
  // atmosphereTeal is rgba(r,g,b,a); the design draws it at 0.22 in the dark.
  const base = colors.atmosphereTeal.replace(/rgba\(([^)]+),\s*[\d.]+\)/, "rgb($1)");
  const alpha = mode === "dark" ? strength : 0.1 * strength;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.void }]}>
      <Svg width={width} height={Math.max(height, 1)} style={StyleSheet.absoluteFill}>
        <Defs>
          <RadialGradient
            id="atmo"
            cx={width * 0.12}
            cy={0}
            rx={width * 1.15}
            ry={height * 0.36}
            fx={width * 0.12}
            fy={0}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0" stopColor={base} stopOpacity={alpha} />
            <Stop offset="0.72" stopColor={base} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill="url(#atmo)" />
      </Svg>
    </View>
  );
}
