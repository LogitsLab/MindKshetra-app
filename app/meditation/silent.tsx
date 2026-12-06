import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useKeepAwake } from "expo-keep-awake";
import { useLocalSearchParams } from "expo-router";
import { OpenSit } from "@/components/OpenSit";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { Chip, ChipWrap, Group, Row, Toggle } from "@/components/ui";
import { BedPicker } from "@/components/practice/SessionUI";
import { useTheme } from "@/context/ThemeContext";
import { useNum, useTr } from "@/hooks/useYou";
import { SILENT_PRESETS, readSilentSetup, writeSilentSetup, type SilentSetup } from "@/storage/meditationStats";

/** Silent sit (design v3: Timer, TimerRun). A timer and a bell. */
export default function SilentTimerScreen() {
  useKeepAwake("silent-sit");
  const tr = useTr();
  const num = useNum();
  const { colors } = useTheme();
  const [setup, setSetup] = useState<SilentSetup | null>(null);
  const params = useLocalSearchParams<{ minutes?: string }>();

  useEffect(() => {
    // A feeling or a journey can ask for a length (?minutes=5).
    const asked = Number(params.minutes);
    void readSilentSetup().then((s) => {
      const nearest = Number.isFinite(asked)
        ? SILENT_PRESETS.reduce((a, b) => (Math.abs(b - asked) < Math.abs(a - asked) ? b : a), s.minutes)
        : s.minutes;
      setSetup({ ...s, minutes: nearest });
    });
  }, [params.minutes]);

  if (!setup) return <Screen testID="screen-timer" padded atmosphere="soft">{null}</Screen>;

  const change = (patch: Partial<SilentSetup>) => {
    const next = { ...setup, ...patch };
    setSetup(next);
    void writeSilentSetup(next);
  };

  const toggleRow = (title: string, value: boolean, onChange: (v: boolean) => void) => (
    <View style={styles.row}>
      <Text variant="body" style={{ flex: 1 }}>
        {title}
      </Text>
      <Toggle value={value} onValueChange={onChange} label={title} />
    </View>
  );

  return (
    <OpenSit
      testID="screen-timer"
      title={tr("Silent sit", "मौन बैठक")}
      label={tr("Silent sit", "मौन बैठक")}
      sessionId={`silent-${setup.minutes}`}
      seconds={setup.minutes * 60}
      bed={setup.bed}
      intervalMin={setup.intervalMin}
      bellStart={setup.bellStart}
      bellEnd={setup.bellEnd}
      beginLabel={tr("Start the sit", "बैठक शुरू करें")}
      before={
        <>
          <View style={styles.big} accessibilityLabel={tr("Duration", "अवधि")}>
            <Text style={[styles.minutes, { color: colors.brassSoft }]}>{num(setup.minutes)}</Text>
            <Text variant="soft">{tr("minutes", "मिनट")}</Text>
          </View>
          <ChipWrap>
            {SILENT_PRESETS.map((n) => (
              <Chip key={n} label={tr(`${n} min`, `${num(n)} मिनट`)} selected={setup.minutes === n} onPress={() => change({ minutes: n })} />
            ))}
          </ChipWrap>
          <Group style={{ marginTop: 20 }}>
            {toggleRow(tr("Bell to begin", "आरंभ की घंटी"), setup.bellStart, (v) => change({ bellStart: v }))}
            {toggleRow(tr("Bell to end", "समापन की घंटी"), setup.bellEnd, (v) => change({ bellEnd: v }))}
            <Row
              icon="bell"
              title={tr("Interval bell", "अंतराल घंटी")}
              value={
                setup.intervalMin === 0
                  ? tr("Off", "बंद")
                  : tr(`Every ${setup.intervalMin} min`, `हर ${num(setup.intervalMin)} मिनट`)
              }
              onPress={() => change({ intervalMin: setup.intervalMin === 0 ? 5 : setup.intervalMin === 5 ? 10 : 0 })}
              chevron={false}
            />
          </Group>
          <Text variant="section" style={{ marginTop: 24 }}>
            {tr("Sound underneath", "पीछे की ध्वनि")}
          </Text>
          <BedPicker value={setup.bed} onChange={(bed) => change({ bed })} />
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  big: { alignItems: "center", marginTop: 16, marginBottom: 18 },
  minutes: { fontFamily: "Fraunces_500Medium", fontSize: 64, lineHeight: 76 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 60, paddingHorizontal: 16 },
});
