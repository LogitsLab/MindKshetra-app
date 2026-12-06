import React, { type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { IconButton } from "@/components/ui";
import { useTheme } from "@/context/ThemeContext";
import { useNum, useTr } from "@/hooks/useYou";
import type { AmbientBed } from "@/audio/ambient";
import type { ClosingVerse } from "@/data/closingVerses";

/**
 * Pieces every sit shares (design v3: SessionBefore, SessionPlay,
 * SessionSilence, SessionDone, Timer, Breath): the close bar, the five-point
 * mind check, the sound underneath and the verse that closes.
 */

const MOODS: [string, string][] = [
  ["Heavy", "भारी"],
  ["Unsettled", "अशांत"],
  ["Okay", "ठीक"],
  ["Steady", "स्थिर"],
  ["Light", "हल्का"],
];

export function MoodScale({
  value,
  onChange,
  label,
  testID,
}: {
  value: number | null;
  onChange: (v: number) => void;
  label: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  const tr = useTr();
  const num = useNum();
  return (
    <View style={styles.moods} accessibilityRole="radiogroup" accessibilityLabel={label} testID={testID}>
      {MOODS.map(([en, hi], i) => {
        const n = i + 1;
        const on = value === n;
        return (
          <Pressable
            key={n}
            testID={testID ? `${testID}-${n}` : undefined}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${n} ${tr(en, hi)}`}
            onPress={() => onChange(n)}
            style={[
              styles.mood,
              on
                ? { backgroundColor: colors.brassTint, borderColor: colors.brass }
                : { backgroundColor: colors.field, borderColor: colors.line },
            ]}
          >
            <Text variant="title" color={on ? colors.brassSoft : colors.text}>
              {num(n)}
            </Text>
            <Text variant="muted" color={on ? colors.brassSoft : colors.textMuted} numberOfLines={1}>
              {tr(en, hi)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const BEDS: [AmbientBed, string, string][] = [
  ["rain", "Rain", "वर्षा"],
  ["bowls", "Bowls", "घंटियाँ"],
  ["drone", "Drone", "तानपूरा"],
  ["off", "Off", "बंद"],
];

export function BedPicker({
  value,
  onChange,
  onMedia,
}: {
  value: AmbientBed;
  onChange: (b: AmbientBed) => void;
  onMedia?: boolean;
}) {
  const { colors } = useTheme();
  const tr = useTr();
  return (
    <View style={styles.beds} accessibilityRole="radiogroup" accessibilityLabel={tr("Sound underneath", "पीछे की ध्वनि")}>
      {BEDS.map(([b, en, hi]) => {
        const on = value === b;
        return (
          <Pressable
            key={b}
            testID={`bed-${b}`}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(b)}
            style={[
              styles.bed,
              on
                ? { backgroundColor: colors.brassTint, borderColor: colors.brass }
                : { backgroundColor: onMedia ? "rgba(7,9,15,0.34)" : colors.field, borderColor: colors.line },
            ]}
          >
            <Text variant="label" color={on ? colors.brassSoft : onMedia ? colors.onMedia : colors.text}>
              {tr(en, hi)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** × on the left, a quiet label in the middle, one action on the right. */
export function SessionTop({
  label,
  onClose,
  right,
  closeLabel,
}: {
  label?: string;
  onClose: () => void;
  right?: ReactNode;
  closeLabel?: string;
}) {
  const tr = useTr();
  return (
    <View style={styles.top}>
      <IconButton icon="close" label={closeLabel ?? tr("Close", "बंद करें")} onPress={onClose} testID="session-close" />
      <View style={{ flex: 1, alignItems: "center" }}>
        {label ? (
          <Text variant="label" numberOfLines={1}>
            {label}
          </Text>
        ) : null}
      </View>
      <View style={{ width: 44, alignItems: "flex-end" }}>{right}</View>
    </View>
  );
}

export function ClosingVerseCard({ verse, onPress }: { verse: ClosingVerse; onPress?: () => void }) {
  const { colors } = useTheme();
  const tr = useTr();
  const num = useNum();
  return (
    <Pressable
      accessibilityRole={onPress ? "link" : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={[styles.verse, { backgroundColor: colors.surface, borderColor: colors.line }]}
    >
      <Text variant="label" color={colors.brassSoft}>
        {tr(`A verse to close · Gita ${verse.ref}`, `समापन का श्लोक · गीता ${num(verse.ref)}`)}
      </Text>
      <Text variant="soft" style={{ marginTop: 6 }}>
        {tr(verse.en, verse.hi)}
      </Text>
    </Pressable>
  );
}

export function clockLabel(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const styles = StyleSheet.create({
  moods: { flexDirection: "row", gap: 6, marginTop: 12 },
  mood: {
    flex: 1,
    minHeight: 72,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 2,
    gap: 2,
  },
  beds: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  bed: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  top: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingTop: 6 },
  verse: { marginTop: 20, borderRadius: 20, borderWidth: 1, padding: 16 },
});
