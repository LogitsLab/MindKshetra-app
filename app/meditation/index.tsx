import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Page } from "@/components/Page";
import { Text } from "@/components/Text";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { Note, ProgressBar, Skeleton } from "@/components/ui";
import { useTheme } from "@/context/ThemeContext";
import { useMeditationProgress } from "@/hooks/useMeditationProgress";
import { useNum, useTr } from "@/hooks/useYou";
import { getSittingDay, isDayUnlocked, sittingProgram, type MeditationSession } from "@/data/meditation";

/**
 * Forty-five days of sitting (design v3: Course). One guided sit a day;
 * finishing a day opens the next. Missing a calendar day never erases a place.
 */
const SECTIONS = [
  { id: "foundation", from: 1, to: 7, en: "Foundation", hi: "नींव", noteEn: "posture, breath, body", noteHi: "आसन, श्वास, शरीर" },
  { id: "habit", from: 8, to: 21, en: "Habit", hi: "अभ्यास", noteEn: "counting, noting, kindness", noteHi: "गिनती, पहचान, करुणा" },
  { id: "deepening", from: 22, to: 45, en: "Deepening", hi: "गहराई", noteEn: "longer sits, fewer words", noteHi: "लंबी बैठक, कम शब्द" },
] as const;

export default function CourseScreen() {
  const router = useRouter();
  const tr = useTr();
  const num = useNum();
  const { colors } = useTheme();
  const progress = useMeditationProgress();
  const total = sittingProgram.days_count;
  const done = progress.completedDays;
  const current = Math.min(progress.currentDay || 1, total);
  const currentSection = SECTIONS.find((s) => current >= s.from && current <= s.to)?.id ?? "foundation";
  const [open, setOpen] = useState<string | null>(null);
  const expanded = open ?? currentSection;
  const session = getSittingDay(current);
  const allDone = done.length >= total;

  const dayRow = (s: MeditationSession) => {
    const d = s.day_number;
    const isDone = done.includes(d);
    const unlocked = isDone || isDayUnlocked(d, done, total);
    const isToday = !allDone && d === current;
    return (
      <Pressable
        key={d}
        testID={`course-day-${d}`}
        disabled={!unlocked}
        accessibilityRole="button"
        accessibilityState={{ disabled: !unlocked }}
        onPress={() => router.push(`/meditation/${d}`)}
        style={({ pressed }) => [
          styles.day,
          {
            backgroundColor: isToday ? colors.brassTint : "transparent",
            borderColor: isToday ? colors.brassOutline : "transparent",
            opacity: !unlocked ? 0.5 : pressed ? 0.85 : 1,
          },
        ]}
      >
        <View style={[styles.mark, isDone ? { backgroundColor: colors.brass } : { borderColor: colors.line, borderWidth: 1 }]}>
          {isDone ? <Icon name="check" size={14} color={colors.onBrass} /> : <Text variant="muted">{num(d)}</Text>}
        </View>
        <Text variant="body" style={{ flex: 1 }} numberOfLines={2}>
          {tr(s.title_en, s.title_hi)}
        </Text>
        <Text variant="muted" color={isToday ? colors.brassSoft : colors.textMuted}>
          {isToday ? tr("Today", "आज") : tr(`${s.duration_minutes} min`, `${num(s.duration_minutes)} मि`)}
        </Text>
      </Pressable>
    );
  };

  return (
    <Page
      testID="screen-meditation"
      title={tr("Course", "पाठ्यक्रम")}
      fallback="/(tabs)/practise"
      footer={
        session ? (
          <Button
            testID="course-begin"
            label={
              allDone
                ? tr("Sit any day again", "कोई भी दिन फिर बैठें")
                : tr(`Begin Day ${current} · ${session.duration_minutes} min`, `दिन ${num(current)} शुरू करें · ${num(session.duration_minutes)} मि`)
            }
            onPress={() => router.push(`/meditation/${allDone ? 1 : current}`)}
          />
        ) : undefined
      }
    >
      <Text variant="display" accessibilityRole="header" style={{ marginTop: 12 }}>
        {tr("Forty-five days of sitting", "बैठने के पैंतालीस दिन")}
      </Text>
      <Text variant="soft" style={{ marginTop: 10 }}>
        {tr(
          "One guided sit a day. Finish a day to open the next. Missing a calendar day never erases your place.",
          "रोज़ एक निर्देशित बैठक। एक दिन पूरा करें, अगला खुलेगा। कोई दिन छूट जाए तो भी आपकी जगह नहीं मिटती।"
        )}
      </Text>
      {progress.loading ? (
        <Skeleton lines={4} style={{ marginTop: 20 }} />
      ) : (
        <>
          <View style={{ marginTop: 18 }}>
            <Text variant="label">{tr(`${done.length} of ${total} complete`, `${num(total)} में से ${num(done.length)} पूर्ण`)}</Text>
            <ProgressBar value={done.length / total} style={{ marginTop: 8 }} />
          </View>
          <View style={{ marginTop: 18, gap: 10 }}>
            {SECTIONS.map((sec) => {
              const days = sittingProgram.days.filter((d) => d.day_number >= sec.from && d.day_number <= sec.to);
              const count = days.filter((d) => done.includes(d.day_number)).length;
              const complete = count === days.length && days.length > 0;
              const locked = !days.some((d) => done.includes(d.day_number) || isDayUnlocked(d.day_number, done, total));
              const isOpen = expanded === sec.id && !locked;
              const status = complete
                ? tr("Complete", "पूर्ण")
                : locked
                  ? tr(`Opens after day ${sec.from - 1}`, `दिन ${num(sec.from - 1)} के बाद खुलेगा`)
                  : tr(`${count} of ${days.length}`, `${num(days.length)} में से ${num(count)}`);
              return (
                <View key={sec.id} style={[styles.section, { borderColor: isOpen ? colors.brassOutline : colors.line, backgroundColor: colors.surface }]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isOpen, disabled: locked }}
                    disabled={locked}
                    onPress={() => setOpen(isOpen ? "none" : sec.id)}
                    style={styles.sectionHead}
                  >
                    <View style={{ flex: 1 }}>
                      <Text variant="body">{tr(sec.en, sec.hi)}</Text>
                      <Text variant="muted">
                        {tr(`Days ${sec.from}–${sec.to} · ${sec.noteEn}`, `दिन ${num(sec.from)}–${num(sec.to)} · ${sec.noteHi}`)}
                      </Text>
                    </View>
                    <Text variant="muted" color={complete ? colors.brassSoft : colors.textMuted}>
                      {status}
                    </Text>
                    {locked ? <Icon name="lock" size={16} color={colors.textMuted} /> : (
                      <Icon name={isOpen ? "chevronUp" : "chevronDown"} size={18} color={colors.textMuted} />
                    )}
                  </Pressable>
                  {isOpen ? <View style={{ paddingBottom: 8 }}>{days.map(dayRow)}</View> : null}
                </View>
              );
            })}
          </View>
          <Note center style={{ marginTop: 18 }}>
            {tr(
              "Days open one by one, as you finish the one before.",
              "दिन एक-एक करके खुलते हैं, पिछला पूरा होने पर।"
            )}
          </Note>
        </>
      )}

      <View style={{ marginTop: 20 }}>

      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  section: { borderWidth: 1, borderRadius: 20, overflow: "hidden" },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: 10, padding: 16, minHeight: 64 },
  day: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 52,
    marginHorizontal: 8,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  mark: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
});
