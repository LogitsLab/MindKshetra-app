import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { Text } from "@/components/Text";
import { Icon } from "@/components/Icon";
import { useTheme } from "@/context/ThemeContext";
import { useNum } from "@/hooks/useYou";

/** First line of a verse, up to the first danda. */
export function firstLine(devanagari: string | undefined | null): string {
  if (!devanagari) return "";
  const line = devanagari.split(/[।|]/)[0]?.trim() ?? "";
  return line ? `${line}।` : "";
}

/** The search field that opens Search (the field is the whole target). */
export function SearchField({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID="explore-search"
      accessibilityRole="search"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.search,
        { backgroundColor: pressed ? colors.surfaceHover : colors.field, borderColor: colors.line },
      ]}
    >
      <Icon name="search" size={18} color={colors.textMuted} />
      <Text variant="body" color={colors.textMuted} numberOfLines={1} style={{ flex: 1 }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** A number in a ring that fills with brass as the chapter is read. */
export function ChapterRing({ number, fraction, size = 40 }: { number: number; fraction: number; size?: number }) {
  const { colors } = useTheme();
  const n = useNum();
  const r = size / 2 - 2;
  const c = 2 * Math.PI * r;
  const f = Math.max(0, Math.min(1, fraction));
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.line} strokeWidth={1.5} fill="none" />
        {f > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={colors.brass}
            strokeWidth={1.5}
            fill="none"
            strokeDasharray={`${c * f} ${c}`}
            strokeLinecap="round"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
      <View style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center" }]}>
        <Text style={{ fontFamily: "Fraunces_600SemiBold", fontSize: 15, lineHeight: 18, color: colors.brassSoft }}>
          {n(number)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 52,
    borderRadius: 26,
    borderWidth: 1,
    paddingHorizontal: 18,
  },
});
