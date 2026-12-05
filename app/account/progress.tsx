import React, { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Page, PageTitle } from "@/components/Page";
import { Text } from "@/components/Text";
import { Card, Note, SectionHeading, TextLink } from "@/components/ui";
import { loadMilestoneState } from "@/components/PracticeMarks";
import { userApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useFocusRefresh } from "@/hooks/useFocusRefresh";
import { useNum, useTr } from "@/hooks/useYou";
import { MALA_LADDER, PRACTICE_LADDER, VISIT_LADDER } from "@/data/milestones";
import { readMeditationStats } from "@/storage/meditationStats";
import { getGuestStreakCurrent, getJournalDrafts, getPracticeDays, istDayStamp } from "@/storage/local";
import { dayMonth, monthName } from "@/utils/dates";

/**
 * Your practice record (design v3: Progress). Days in a row, the month's
 * practised days, what has gathered altogether, and the quiet marks.
 */
type Record_ = {
  current: number;
  longest: number;
  minutes: number;
  sits: number;
  malas: number;
  verses: number;
  totalVerses: number;
  reflections: number;
  days: string[];
};

const EMPTY: Record_ = {
  current: 0,
  longest: 0,
  minutes: 0,
  sits: 0,
  malas: 0,
  verses: 0,
  totalVerses: 701,
  reflections: 0,
  days: [],
};

function addDays(stamp: string, delta: number): string {
  const [y, m, d] = stamp.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d) + delta * 86400000);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

export default function ProgressScreen() {
  const router = useRouter();
  const tr = useTr();
  const num = useNum();
  const { lang } = useLanguage();
  const { colors } = useTheme();
  const { user, isSignedIn, isAnonymous } = useAuth();
  const member = isSignedIn && !isAnonymous;
  const [rec, setRec] = useState<Record_>(EMPTY);
  const [loaded, setLoaded] = useState(false);

  useFocusRefresh(
    `progress-record:${user?.id ?? "none"}`,
    async (alive) => {
      const [streak, marks, med, days, guestStreak, journal, drafts, yearly] = await Promise.all([
        isSignedIn ? userApi.streak().catch(() => null) : Promise.resolve(null),
        loadMilestoneState(),
        readMeditationStats(),
        getPracticeDays(),
        getGuestStreakCurrent(),
        member ? userApi.journal().catch(() => null) : Promise.resolve(null),
        getJournalDrafts(),
        member ? userApi.progressSummary("yearly").catch(() => null) : Promise.resolve(null),
      ]);
      if (!alive()) return;
      const current = Math.max(streak?.current ?? 0, marks.summary.visitCurrent, guestStreak);
      // The visit streak's days count as practised too, so the month agrees with "in a row".
      const today = istDayStamp();
      const streakDays = Array.from({ length: Math.min(current, 62) }, (_, i) => addDays(today, -i));
      setRec({
        current,
        longest: Math.max(streak?.longest ?? 0, marks.summary.visitLongest, current),
        minutes: Math.max(med.lifetimeMinutes, yearly?.durationMinutes ?? 0),
        sits: Math.max(med.lifetimeSits, yearly?.meditationSits ?? 0),
        malas: Math.floor((marks.summary.japaLifetimeCount ?? 0) / 108),
        verses: marks.summary.versesRead ?? 0,
        totalVerses: marks.summary.totalVerses ?? 701,
        reflections: (journal?.entries.length ?? 0) + drafts.length,
        days: Array.from(new Set([...days, ...streakDays])),
      });
      setLoaded(true);
    },
    { ttlMs: 10_000 }
  );

  const since = member && user?.created_at ? dayMonth(user.created_at, lang) : "";
  const now = new Date();
  const month = useMemo(() => buildMonth(now.getFullYear(), now.getMonth()), [now.getFullYear(), now.getMonth()]);
  const practised = new Set(rec.days);
  const todayStamp = istDayStamp();
  const weekdays = lang === "hi" ? ["र", "सो", "मं", "बु", "गु", "शु", "श"] : ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

  const nextOf = (ladder: readonly number[], v: number) => ladder.find((x) => x > v);

  return (
    <Page testID="screen-progress" badge fallback="/profile">
      <PageTitle>{tr("Your practice", "आपका अभ्यास")}</PageTitle>

      <Card lamp style={{ marginTop: 16 }}>
        <Text variant="display" color={colors.brassSoft}>
          {tr(`${rec.current} ${rec.current === 1 ? "day" : "days"}`, `${num(rec.current)} दिन`)}
        </Text>
        <Text variant="soft">
          {tr(
            `in a row · longest ${rec.longest}${since ? ` · since ${since}` : ""}`,
            `लगातार · सबसे लंबा ${num(rec.longest)}${since ? ` · ${since} से` : ""}`
          )}
        </Text>
      </Card>

      <SectionHeading title={monthName(now, lang)} />
      <Text variant="muted">{tr("Filled days are practised", "भरे दिन अभ्यास के हैं")}</Text>
      <View style={styles.calendar} accessibilityLabel={tr("Practice calendar", "अभ्यास कैलेंडर")}>
        {weekdays.map((d) => (
          <View key={d} style={styles.cell}>
            <Text variant="muted">{d}</Text>
          </View>
        ))}
        {month.map((cell, i) =>
          cell ? (
            <View key={cell.stamp} style={styles.cell}>
              <View
                accessibilityLabel={`${num(cell.day)}${practised.has(cell.stamp) ? tr(", practised", ", अभ्यास हुआ") : ""}`}
                style={[
                  styles.day,
                  practised.has(cell.stamp)
                    ? { backgroundColor: colors.brassTint, borderColor: colors.brass }
                    : { borderColor: cell.stamp === todayStamp ? colors.brassOutline : "transparent" },
                ]}
              >
                <Text variant="muted" color={practised.has(cell.stamp) ? colors.brassSoft : colors.textMuted}>
                  {num(cell.day)}
                </Text>
              </View>
            </View>
          ) : (
            <View key={`pad-${i}`} style={styles.cell} />
          )
        )}
      </View>

      <SectionHeading title={tr("Altogether", "कुल मिलाकर")} />
      <View style={styles.stats}>
        <Stat value={num(rec.minutes)} label={tr("minutes sitting", "मिनट बैठक")} />
        <Stat value={num(rec.malas)} label={tr("malas of japa", "जप की मालाएँ")} />
        <Stat value={num(rec.verses)} label={tr("verses read", "श्लोक पढ़े")} />
        <Stat value={num(rec.reflections)} label={tr("reflections", "चिंतन")} />
      </View>

      <SectionHeading title={tr("Marks", "चिह्न")} action={tr("See all", "सब देखें")} onAction={() => router.push("/account/achievements")} />
      <Ladder
        title={tr("Days of practice", "अभ्यास के दिन")}
        line={
          nextOf(VISIT_LADDER, rec.current) != null
            ? tr(`${rec.current} now · next ${nextOf(VISIT_LADDER, rec.current)}`, `अभी ${num(rec.current)} · अगला ${num(nextOf(VISIT_LADDER, rec.current)!)}`)
            : tr(`${rec.current} now`, `अभी ${num(rec.current)}`)
        }
        steps={VISIT_LADDER}
        value={Math.max(rec.current, rec.longest)}
      />
      <Ladder title={tr("Sits", "बैठकें")} line={tr(`${rec.sits} so far`, `अब तक ${num(rec.sits)}`)} steps={PRACTICE_LADDER} value={rec.sits} />
      <Ladder title={tr("Malas", "मालाएँ")} line={tr(`${rec.malas} so far`, `अब तक ${num(rec.malas)}`)} steps={MALA_LADDER} value={rec.malas} />
      <Ladder
        title={tr("Verses read", "पढ़े गए श्लोक")}
        line={tr(`${rec.verses} of ${rec.totalVerses}`, `${num(rec.totalVerses)} में से ${num(rec.verses)}`)}
        steps={[1, 108, rec.totalVerses]}
        value={rec.verses}
      />

      <Note center style={{ marginTop: 20 }}>
        {tr(
          "Marks are quiet records, not scores. A missed day never takes one away, and nobody else sees them.",
          "चिह्न शांत लेखा हैं, अंक नहीं। छूटा दिन कोई चिह्न नहीं छीनता, और इन्हें कोई और नहीं देखता।"
        )}
      </Note>
      {!member && loaded ? (
        <TextLink
          style={{ alignSelf: "center" }}
          label={tr("Keep this record on every device", "यह लेखा हर डिवाइस पर रखें")}
          onPress={() => router.push("/sign-in")}
        />
      ) : null}
    </Page>
  );
}

function buildMonth(year: number, month: number): Array<{ day: number; stamp: string } | null> {
  const first = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  const cells: Array<{ day: number; stamp: string } | null> = Array.from({ length: first }, () => null);
  for (let d = 1; d <= days; d += 1) {
    cells.push({ day: d, stamp: `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}` });
  }
  return cells;
}

function Stat({ value, label }: { value: string; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <Text variant="title" color={colors.brassSoft}>
        {value}
      </Text>
      <Text variant="muted">{label}</Text>
    </View>
  );
}

function Ladder({ title, line, steps, value }: { title: string; line: string; steps: readonly number[]; value: number }) {
  const { colors } = useTheme();
  const num = useNum();
  return (
    <View style={[styles.ladder, { borderColor: colors.line, backgroundColor: colors.surface }]}>
      <View style={styles.ladderHead}>
        <Text variant="body">{title}</Text>
        <Text variant="muted">{line}</Text>
      </View>
      <View style={styles.steps}>
        {steps.map((s, i) => {
          const reached = value >= s;
          return (
            <React.Fragment key={`${s}-${i}`}>
              {i > 0 ? (
                <View style={[styles.stepLine, { backgroundColor: reached ? colors.brass : colors.line }]} />
              ) : null}
              <View
                style={[
                  styles.step,
                  reached
                    ? { backgroundColor: colors.brassTint, borderColor: colors.brass }
                    : { borderColor: colors.line },
                ]}
              >
                <Text variant="muted" color={reached ? colors.brassSoft : colors.textMuted}>
                  {num(s)}
                </Text>
              </View>
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  calendar: { flexDirection: "row", flexWrap: "wrap", marginTop: 10 },
  cell: { width: `${100 / 7}%`, alignItems: "center", paddingVertical: 3 },
  day: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  stat: {
    flexGrow: 1,
    flexBasis: "45%",
    borderWidth: 1,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  ladder: { borderWidth: 1, borderRadius: 18, padding: 16, marginBottom: 10 },
  ladderHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 8 },
  steps: { flexDirection: "row", alignItems: "center", marginTop: 12 },
  stepLine: { flex: 1, height: 2 },
  step: {
    minWidth: 36,
    height: 32,
    paddingHorizontal: 6,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
