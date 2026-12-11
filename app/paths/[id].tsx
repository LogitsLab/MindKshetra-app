import React, { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Page } from "@/components/Page";
import { Text } from "@/components/Text";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { Card, EmptyState, Note, SectionHeading, TextLink } from "@/components/ui";
import { useTheme } from "@/context/ThemeContext";
import { useJourneyRun } from "@/hooks/useJourneyRun";
import { refKey, useSlokaRefs } from "@/hooks/useSlokaRefs";
import { useNum, useTr } from "@/hooks/useYou";
import { getPracticePath, type PracticePathDay } from "@/data/paths";

/**
 * One journey (design v3: Path). One verse, one short practice and one
 * honest line a day. Not a cure; a practice.
 */
const PRACTICE: Record<string, [string, string]> = {
  sit: ["a short sit", "एक छोटी बैठक"],
  pranayama: ["even breath", "सम श्वास"],
  japa: ["a round of japa", "जप का एक चक्र"],
  flow: ["the day’s practice", "दिन का अभ्यास"],
};

export default function PathScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const tr = useTr();
  const num = useNum();
  const { colors } = useTheme();
  const path = useMemo(() => (typeof id === "string" ? getPracticePath(id) : undefined), [id]);
  const run = useJourneyRun(path?.id, path?.days_count ?? 0, path?.unlock ?? "open");
  const refs = useMemo(() => path?.days.map((d) => d.ref) ?? [], [path]);
  const { ids: slokaIds } = useSlokaRefs(refs);

  if (!path) {
    return (
      <Page testID="screen-path" title={tr("Journey", "यात्रा")} fallback="/paths">
        <EmptyState
          icon="compass"
          title={tr("Not on this path", "इस मार्ग पर नहीं")}
          body={tr("This journey isn’t here any more. Choose another.", "यह यात्रा अब यहाँ नहीं है। कोई और चुनें।")}
        >
          <TextLink label={tr("All journeys", "सभी यात्राएँ")} onPress={() => router.replace("/paths")} />
        </EmptyState>
      </Page>
    );
  }

  const done = run.completedDays.length >= path.days_count;
  const today = path.days.find((d) => d.day === run.currentDay) ?? path.days[0];
  const begin = (day: PracticePathDay) => {
    const slokaId = slokaIds[refKey(day.ref)];
    router.push({
      pathname: "/sadhana",
      params: {
        pathId: path.id,
        pathDay: String(day.day),
        pathTotal: String(path.days_count),
        ...(slokaId ? { slokaId: String(slokaId) } : { chapter: String(day.ref.chapter), verse: String(day.ref.verse) }),
        minutes: String(day.minutes),
      },
    });
  };
  const practice = PRACTICE[today.practice] ?? PRACTICE.sit;

  return (
    <Page
      testID="screen-path"
      title={tr("Journey", "यात्रा")}
      fallback="/paths"
      footer={
        <Button
          testID="path-begin"
          label={done ? tr("Walk it again from day 1", "पहले दिन से फिर चलें") : tr(`Begin day ${today.day}`, `दिन ${num(today.day)} शुरू करें`)}
          onPress={() => begin(done ? path.days[0] : today)}
        />
      }
    >
      <Text variant="display" accessibilityRole="header" style={{ marginTop: 12 }}>
        {tr(path.title_en, path.title_hi)}
      </Text>
      <Text variant="soft" style={{ marginTop: 10 }}>
        {tr(path.intro_en, path.intro_hi)}
      </Text>

      {!done ? (
        <Card lamp style={{ marginTop: 20 }}>
          <Text variant="label" color={colors.brassSoft}>
            {tr(`Today · day ${today.day}`, `आज · दिन ${num(today.day)}`)}
          </Text>
          <Text variant="title" style={{ marginTop: 4 }}>
            {tr(today.title_en, today.title_hi)}
          </Text>
          <Text variant="soft" style={{ marginTop: 6 }}>
            {tr(
              `Verse ${today.ref.chapter}.${today.ref.verse}, ${today.minutes} minutes of ${practice[0]}, and one question:`,
              `श्लोक ${num(`${today.ref.chapter}.${today.ref.verse}`)}, ${num(today.minutes)} मिनट ${practice[1]}, और एक प्रश्न:`
            )}
          </Text>
          <Text variant="body" style={{ marginTop: 8, fontStyle: "italic" }}>
            {tr(today.prompt_en, today.prompt_hi)}
          </Text>
        </Card>
      ) : (
        <Card lamp style={{ marginTop: 20 }}>
          <Text variant="title">{tr("Journey complete", "यात्रा पूर्ण")}</Text>
          <Text variant="soft" style={{ marginTop: 6 }}>
            {tr(
              `All ${path.days_count} days walked. Any day can be opened again.`,
              `सभी ${num(path.days_count)} दिन पूरे। कोई भी दिन फिर खोला जा सकता है।`
            )}
          </Text>
        </Card>
      )}

      <SectionHeading title={tr(`The ${path.days_count === 7 ? "seven" : String(path.days_count)} days`, `${num(path.days_count)} दिन`)} />
      <View style={{ gap: 8 }}>
        {path.days.map((day) => {
          const marked = run.completedDays.includes(day.day);
          const isToday = !done && day.day === today.day;
          const open = marked || run.canMark(day.day);
          return (
            <Pressable
              key={day.day}
              testID={`path-day-${day.day}`}
              disabled={!open}
              accessibilityRole="button"
              accessibilityState={{ disabled: !open }}
              onPress={() => begin(day)}
              style={({ pressed }) => [
                styles.day,
                {
                  backgroundColor: isToday ? colors.brassTint : colors.surface,
                  borderColor: isToday ? colors.brassOutline : colors.line,
                  opacity: !open ? 0.55 : pressed ? 0.85 : 1,
                },
              ]}
            >
              <View
                style={[
                  styles.dayMark,
                  marked ? { backgroundColor: colors.brass } : { borderColor: colors.line, borderWidth: 1 },
                ]}
              >
                {marked ? (
                  <Icon name="check" size={14} color={colors.onBrass} />
                ) : (
                  <Text variant="muted">{num(day.day)}</Text>
                )}
              </View>
              <Text variant="body" style={{ flex: 1 }} numberOfLines={2}>
                {tr(day.title_en, day.title_hi)}
                <Text variant="muted">{` · ${num(`${day.ref.chapter}.${day.ref.verse}`)}`}</Text>
              </Text>
              {isToday ? (
                <Text variant="label" color={colors.brassSoft}>
                  {tr("Today", "आज")}
                </Text>
              ) : !open ? (
                <Icon name="lock" size={16} color={colors.textMuted} />
              ) : null}
            </Pressable>
          );
        })}
      </View>
      <Note center style={{ marginTop: 18 }}>
        {path.unlock === "chain"
          ? tr("A day opens when you finish the one before. Take your time.", "पिछला दिन पूरा होने पर अगला दिन खुलता है। अपना समय लें।")
          : tr("Every day is open; walking them in order helps. Take your time.", "हर दिन खुला है; क्रम से चलना मदद करता है। अपना समय लें।")}
      </Note>
      {run.guest && run.completedDays.length > 0 ? (
        <TextLink
          style={{ alignSelf: "center" }}
          label={tr("Keep this journey on every device", "यह यात्रा हर डिवाइस पर रखें")}
          onPress={() => router.push("/sign-in")}
        />
      ) : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  day: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
  },
  dayMark: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
});
