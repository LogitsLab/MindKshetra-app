import React from "react";
import { View } from "react-native";
import { Text } from "@/components/Text";
import { useTheme } from "@/context/ThemeContext";
import { spacing } from "@/theme/tokens";
import {
  formatDashaLord,
  type ChartOverview,
  type ChartPlanet,
} from "@/types/astrology";
import { planetLabel, signLabel } from "@/components/astrology/chartModel";

type Props = {
  overview?: ChartOverview | null;
  planets?: ChartPlanet[];
  tobUnknown?: boolean;
  themeLine?: string | null;
  lang: string;
  labels: {
    asc: string;
    moon: string;
    sun: string;
    dasha: string;
    planet: string;
    tobUnknown: string;
    /** The tag on a chart cast for noon. */
    approximate?: string;
    atAGlance: string;
  };
};

export function ChartOverviewPanel({
  overview,
  planets = [],
  tobUnknown,
  themeLine,
  lang,
  labels,
}: Props) {
  const { colors } = useTheme();

  return (
    <View style={{ gap: spacing.sm }}>
      <Text variant="eyebrow">{labels.atAGlance}</Text>
      {tobUnknown ? (
        <View
          testID="chart-approximate"
          style={{
            flexDirection: "row",
            gap: 10,
            alignItems: "flex-start",
            padding: 12,
            borderRadius: 16,
            backgroundColor: colors.raised,
          }}
        >
          <View
            style={{
              paddingHorizontal: 8,
              paddingVertical: 3,
              borderRadius: 10,
              backgroundColor: colors.brassTint,
            }}
          >
            <Text style={{ fontFamily: "Sora_600SemiBold", fontSize: 13, lineHeight: 18, color: colors.brassSoft }}>
              {labels.approximate ?? "Approximate"}
            </Text>
          </View>
          <Text variant="muted" style={{ flex: 1 }}>
            {labels.tobUnknown}
          </Text>
        </View>
      ) : null}
      {themeLine ? (
        <Text variant="soft" style={{ marginTop: spacing.xs }}>
          {themeLine}
        </Text>
      ) : null}
      {overview ? (
        <View style={{ gap: 4, marginTop: spacing.xs }}>
          <Text variant="soft">
            {labels.asc}: {signLabel(overview.ascendantSign)}
          </Text>
          <Text variant="soft">
            {labels.moon}: {signLabel(overview.moonSign)}
          </Text>
          <Text variant="soft">
            {labels.sun}: {signLabel(overview.sunSign)}
          </Text>
          <Text variant="soft">
            {labels.dasha}: {formatDashaLord(overview.currentMaha)}
            {overview.currentAntar?.lord
              ? ` · ${formatDashaLord(overview.currentAntar)}`
              : ""}
          </Text>
        </View>
      ) : (
        <Text variant="muted">—</Text>
      )}
      {planets.length > 0 ? (
        <View style={{ marginTop: spacing.md }}>
          <Text variant="eyebrow">{labels.planet}</Text>
          {planets.slice(0, 14).map((row, i) => (
            <Text key={i} variant="muted" style={{ marginTop: 4 }}>
              {planetLabel(String(row.id ?? row.name ?? ""), lang)}: {signLabel(row.sign)}
              {row.house != null ? ` · H${row.house}` : ""}
              {row.nakshatra ? ` · ${row.nakshatra}` : ""}
              {row.retrograde ? " · R" : ""}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}
