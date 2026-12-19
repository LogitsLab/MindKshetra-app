import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Share, StyleSheet, View, useWindowDimensions } from "react-native";
import { useFocusEffect, useRouter, type Href } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Card, Chip, ChipWrap, Group, Note, Row, SectionHeading } from "@/components/ui";
import { Painting } from "@/components/Painting";
import { YouActions } from "@/components/ScreenHeader";
import { MoonPhase, SunArc } from "@/components/today/Sky";
import { progressApi, userApi } from "@/api/endpoints";
import { moods } from "@/data/moods";
import { sittingProgram } from "@/data/meditation";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useMadhav } from "@/context/MadhavContext";
import { useTheme } from "@/context/ThemeContext";
import { useFeaturedVerses } from "@/hooks/useFeaturedVerses";
import { useMeditationProgress } from "@/hooks/useMeditationProgress";
import { usePanchang } from "@/hooks/usePanchang";
import { useNum, useTr, useYou } from "@/hooks/useYou";
import { useFocusRefresh } from "@/hooks/useFocusRefresh";
import { useJourneyRuns } from "@/hooks/useJourneyRun";
import { PRACTICE_PATHS } from "@/data/paths";
import { journeyArt } from "@/data/journeyArt";
import { nakshatraName } from "@/data/jyotishNames";
import { ekadashiName, tithiLabel } from "@/data/panchangNames";
import { verseIdFor } from "@/utils/verseRef";
import { getGuestProgress, getGuestStreakCurrent, getPracticeDays, getSadhanaLog, istDayStamp } from "@/storage/local";
import { images, moodAccent } from "@/theme/assets";
import { mediaOverlay, spacing } from "@/theme/tokens";

/**
 * The design's hero: 304 high on a 390 x 844 board whose top 60 points are the
 * status bar. The app starts the header at insets.top + 12 instead, so the
 * hero is measured from there; 90 points of painting stay below the sky line,
 * 44 of them under the verse card. It grows when its words need more room.
 */
const HERO_HEIGHT = 304;
const HERO_STATUS = 60;
const HERO_FOOT = 90;
const FEELINGS = ["anxious", "hopeful", "confused", "grateful", "lonely"] as const;

/** "2026-11-30T06:57:10+05:30" → "06:57": the city's wall clock, not the device's. */
function clock(iso: string | null | undefined): string {
  const m = iso?.match(/T(\d{2}):(\d{2})/);
  return m ? `${m[1]}:${m[2]}` : "—";
}

/** Whole days from one YYYY-MM-DD to another. */
function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/**
 * Today (design v3, board B). A painting opens the day — lotus at dawn, the
 * lake in the evening, the lamp on festival days — with the greeting and the
 * sky line on it. One lamp card holds the verse and today's practice; its
 * brass button is the only call to action. Then feelings and Continue.
 */
export default function TodayScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const { lang } = useLanguage();
  const tr = useTr();
  const num = useNum();
  const { isSignedIn, isAnonymous } = useAuth();
  const { firstName, initial } = useYou();
  const { setBadgeVerse } = useMadhav();
  const { verses, error: votdError, stale: votdStale } = useFeaturedVerses();
  const { panchang } = usePanchang();
  const med = useMeditationProgress();
  const [streak, setStreak] = useState(0);
  const [doneToday, setDoneToday] = useState(false);
  const [practiceDays, setPracticeDays] = useState<string[] | null>(null);
  const [minutesToday, setMinutesToday] = useState(0);
  const runs = useJourneyRuns(PRACTICE_PATHS);
  const [saved, setSaved] = useState(false);
  const [cursor, setCursor] = useState<{ chapter: number; verse: number } | null>(null);

  const votd = verses[0]?.sloka ?? null;
  const hi = lang === "hi";

  // The verse on screen is what a long press on the badge asks about. Tabs
  // stay mounted, so it is held only while Today is focused. It is a badge
  // target, not chat grounding: askAboutVerse grounds the chat itself.
  useFocusEffect(
    useCallback(() => {
      if (!votd) return undefined;
      setBadgeVerse(votd.id);
      return () => setBadgeVerse(null);
    }, [votd, setBadgeVerse])
  );

  // Tabs stay mounted, so the day's state is read again whenever Today is seen.
  useFocusRefresh(
    `today:${isSignedIn}`,
    async (alive) => {
      const today = istDayStamp();
      const [days, log, current] = await Promise.all([
        getPracticeDays(),
        getSadhanaLog(),
        isSignedIn ? userApi.streak().then((r) => r.current ?? 0).catch(() => null) : getGuestStreakCurrent(),
      ]);
      if (!alive()) return;
      const todays = log.filter((e) => e.occurredOn === today);
      setPracticeDays(days);
      setDoneToday(days.includes(today) || todays.length > 0);
      setMinutesToday(Math.round(todays.reduce((sum, e) => sum + (e.durationSec ?? 0), 0) / 60));
      if (current != null) setStreak(current);
    },
    { ttlMs: 0 }
  );

  useEffect(() => {
    let alive = true;
    void (isSignedIn ? progressApi.get() : getGuestProgress())
      .then((data) => {
        if (alive) setCursor(data.cursor ?? null);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [isSignedIn]);

  useEffect(() => {
    if (!votd || !isSignedIn) return;
    userApi
      .favoriteStatus(votd.id)
      .then((r) => setSaved(Boolean(r.saved)))
      .catch(() => undefined);
  }, [votd, isSignedIn]);

  // Keep the home-screen widget in step with the day's verse.
  useEffect(() => {
    if (!votd) return;
    void import("@/widgets/syncVerseOfTheDay").then((m) =>
      m.syncVerseOfTheDayWidget({ sloka: votd, lang, nakshatra: panchang?.nakshatra ?? null })
    );
  }, [votd, lang, panchang?.nakshatra]);

  const now = new Date();
  const hour = now.getHours();
  const festival = panchang?.festivals?.[0];
  const painting = festival ? images.pathSadhana : hour >= 17 || hour < 5 ? images.pathMeditation : images.pathMood;
  const greeting =
    hour < 12
      ? tr("Good morning", "सुप्रभात")
      : hour < 17
        ? tr("Good afternoon", "नमस्ते")
        : tr("Good evening", "शुभ संध्या");
  const festivalName = festival ? (hi ? festival.labelHi : festival.labelEn) : null;
  const ekadashi = panchang ? ekadashiName(panchang, lang) : null;
  const dateLine = [
    num(
      now.toLocaleDateString(hi ? "hi-IN" : "en-GB", {
        weekday: "long",
        day: "numeric",
        month: "long",
      })
    ),
    festivalName ?? ekadashi,
  ]
    .filter(Boolean)
    .join(" · ");
  const sunrise = panchang?.sunrise ? new Date(panchang.sunrise) : null;
  const sunset = panchang?.sunset ? new Date(panchang.sunset) : null;
  const skyLine = panchang
    ? hi
      ? `${tithiLabel(panchang.tithiIndex, "hi")} · चन्द्र ${nakshatraName(panchang.nakshatra, "hi")} में`
      : `${tithiLabel(panchang.tithiIndex, "en")} · Moon in ${nakshatraName(panchang.nakshatra, "en")}`
    : tr("Today’s sky", "आज का आकाश");

  // Which day this is: the first, a return after a break, done, or ordinary.
  const today = istDayStamp();
  const before = (practiceDays ?? []).filter((d) => d < today);
  const lastDay = before[before.length - 1] ?? null;
  const firstDay = practiceDays != null && practiceDays.length === 0 && streak === 0 && med.completedDays.length === 0 && !doneToday;
  const returning = !doneToday && !firstDay && lastDay != null && daysBetween(lastDay, today) >= 3;
  const offline = Boolean(votdStale || votdError);

  // What to continue: journeys in progress, the course, the Gita.
  const activeJourneys = PRACTICE_PATHS.filter((p) => runs[p.id] && runs[p.id].completedCount > 0 && runs[p.id].completedCount < p.days_count);
  const journeyDay = (id: string) => {
    const path = PRACTICE_PATHS.find((p) => p.id === id);
    const n = runs[id]?.currentDay ?? 1;
    return path ? { path, n, day: path.days.find((d) => d.day === n) ?? null } : null;
  };

  const toggleSave = () => {
    if (!votd) return;
    if (!isSignedIn) {
      router.push("/account");
      return;
    }
    const next = !saved;
    setSaved(next);
    (next ? userApi.addFavorite(votd.id) : userApi.removeFavorite(votd.id)).catch(() => setSaved(!next));
  };

  const shareVerse = () => {
    if (!votd) return;
    void Share.share({
      message: `${votd.sanskrit_devanagari}\n\n${hi ? votd.hindi_translation : votd.english_translation}\n— ${tr("Gita", "गीता")} ${votd.chapter}.${votd.verse_number} · MindKshetra`,
    });
  };

  const nextMedDay = Math.min(
    sittingProgram.days_count || 45,
    Math.max(1, (med.completedDays.length ? Math.max(...med.completedDays) : 0) + 1)
  );
  const courseSession = sittingProgram.days.find((d) => d.day_number === nextMedDay) ?? null;

  const feelings = useMemo(
    () => FEELINGS.map((id) => moods.find((m) => m.id === id)).filter(Boolean) as typeof moods,
    []
  );

  // Keep clear of the badge and the tab bar (204 over a 90-high bar).
  const bottomPad = spacing.contentBottom - 34 + insets.bottom;

  return (
    <Screen testID="screen-home" padded={false} edges={["left", "right"]}>
      <ScrollView contentContainerStyle={{ paddingBottom: Math.max(bottomPad, 170) }} showsVerticalScrollIndicator={false}>
        {/* The painting opens the day; paintings stay dark in both themes. */}
        <View
          style={[
            styles.hero,
            { minHeight: HERO_HEIGHT - HERO_STATUS + insets.top + 12, backgroundColor: mediaOverlay.ground },
          ]}
        >
          <Painting source={painting} focus={[0.6, 0.62]} />
          <LinearGradient
            pointerEvents="none"
            /* The last stop lands on the page ground rather than a fixed
               0.78 dark, so the painting carries into the screen instead of
               stopping on a hard line. It takes the theme's void, because the
               ground flips with the theme while the painting never does. */
            colors={[
              mediaOverlay.heroVeil[0],
              mediaOverlay.heroVeil[1],
              mediaOverlay.heroVeil[2],
              colors.void,
            ]}
            locations={[0, 0.34, 0.62, 1]}
            style={StyleSheet.absoluteFill}
          />
          <View style={[styles.heroBody, { paddingTop: insets.top + 12, paddingBottom: HERO_FOOT }]}>
            <View style={styles.heroHeader}>
              <View style={{ flex: 1 }}>
                <Text variant="muted" color={colors.onMediaMuted}>
                  {dateLine}
                </Text>
                <Text
                  accessibilityRole="header"
                  style={{
                    fontFamily: "Fraunces_600SemiBold",
                    fontSize: 26,
                    lineHeight: hi ? 40 : 32,
                    color: colors.onMedia,
                    marginTop: 4,
                  }}
                >
                  {firstDay
                    ? firstName
                      ? tr(`Welcome, ${firstName}`, `स्वागत है, ${firstName}`)
                      : tr("Welcome", "स्वागत है")
                    : firstName
                      ? `${greeting}, ${firstName}`
                      : greeting}
                </Text>
              </View>
              <YouActions initial={initial} onMedia />
            </View>
            <View style={{ marginTop: 14 }} accessible accessibilityLabel={tr("Today’s sky", "आज का आकाश")}>
              <SunArc
                width={width - spacing.page * 2}
                sunrise={sunrise}
                sunset={sunset}
                now={now}
                labels={[clock(panchang?.sunrise), clock(panchang?.sunset)]}
              />
              <Pressable
                testID="home-sky"
                accessibilityRole="link"
                accessibilityLabel={`${tr("Panchang", "पंचांग")}. ${skyLine}`}
                onPress={() => router.push("/panchang")}
                style={styles.skyLine}
              >
                <MoonPhase tithiIndex={panchang?.tithiIndex} />
                <Text style={{ flex: 1, fontFamily: "Sora_400Regular", fontSize: 15, lineHeight: hi ? 26 : 22, color: colors.onMedia }} numberOfLines={1}>
                  {festival ? `${hi ? festival.labelHi : festival.labelEn} · ${skyLine}` : skyLine}
                </Text>
                <Icon name="chevronRight" size={18} color={colors.onMediaMuted} />
              </Pressable>
            </View>
          </View>
        </View>

        <View style={{ paddingHorizontal: spacing.page }}>
          {/* The lamp card: the day's verse and practice. */}
          <Card lamp padded={22} style={{ marginTop: -44, paddingTop: 12 }}>
            <View style={styles.verseHead}>
              <Text variant="label" color={colors.brassSoft} style={{ flex: 1 }}>
                {tr("Today’s verse", "आज का श्लोक")}
              </Text>
              {votd ? (
                <>
                  <IconButton
                    icon="play"
                    label={tr("Listen to the verse", "श्लोक सुनें")}
                    onPress={() => router.push(`/sloka/${votd.id}?listen=1`)}
                  />
                  <IconButton
                    icon="bookmark"
                    filled={saved}
                    label={saved ? tr("Saved", "सहेजा गया") : tr("Save verse", "श्लोक सहेजें")}
                    onPress={toggleSave}
                  />
                  <IconButton icon="share" label={tr("Share verse", "श्लोक साझा करें")} onPress={shareVerse} />
                </>
              ) : null}
            </View>
            {votd ? (
              <Pressable accessibilityRole="link" onPress={() => router.push(`/sloka/${votd.id}`)}>
                <Text variant="sanskrit" style={{ textAlign: "center", marginTop: 6 }}>
                  {votd.sanskrit_devanagari.replace(/\s*\|\s*/g, "।\n").trim()}
                </Text>
                <Text
                  style={{
                    fontFamily: hi ? "NotoSerifDevanagari_500Medium" : "Fraunces_500Medium",
                    fontSize: 17,
                    lineHeight: hi ? 30 : 27,
                    color: colors.textSoft,
                    textAlign: "center",
                    marginTop: 14,
                  }}
                >
                  {hi ? votd.hindi_translation : votd.english_translation}
                </Text>
              </Pressable>
            ) : (
              <View style={{ gap: 10, marginTop: 10 }}>
                {[0, 1, 2].map((i) => (
                  <View key={i} style={{ height: 18, borderRadius: 9, backgroundColor: colors.raised, width: `${90 - i * 18}%`, alignSelf: "center" }} />
                ))}
              </View>
            )}
            {votd ? (
              <Pressable
                accessibilityRole="link"
                onPress={() => router.push("/verse-of-the-day")}
                style={styles.whyLink}
              >
                <Text variant="label" color={colors.brassSoft}>
                  {tr("Gita", "गीता")} {votd.chapter}.{votd.verse_number} · {tr("why this verse today", "आज यही श्लोक क्यों")}
                </Text>
                <Icon name="chevronRight" size={14} color={colors.brassSoft} />
              </Pressable>
            ) : null}
            <View style={[styles.cardRule, { backgroundColor: colors.hairline }]} />
            {doneToday ? (
              <>
                <View style={styles.practiceHead}>
                  <Icon name="check" size={18} color={colors.tealGlow} />
                  <Text variant="head" style={{ flex: 1 }}>
                    {tr("Today’s practice is done", "आज का अभ्यास हो गया")}
                  </Text>
                </View>
                <Text variant="muted" style={{ marginTop: 4 }}>
                  {[
                    streak > 1 ? tr(`${streak} days in a row`, `लगातार ${num(streak)} दिन`) : null,
                    minutesToday > 0 ? tr(`${minutesToday} minutes`, `${num(minutesToday)} मिनट`) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || tr("Any practice counts.", "कोई भी अभ्यास गिना जाता है।")}
                </Text>
                {(() => {
                  const j = activeJourneys[0] ? journeyDay(activeJourneys[0].id) : null;
                  const next = j
                    ? {
                        title: `${hi ? j.path.title_hi : j.path.title_en} · ${tr(`Day ${j.n}`, `दिन ${num(j.n)}`)}`,
                        body: j.day
                          ? `${hi ? j.day.title_hi : j.day.title_en}. ${tr(`One verse and ${j.day.minutes} minutes.`, `एक श्लोक और ${num(j.day.minutes)} मिनट।`)}`
                          : null,
                        label: tr("Continue the journey", "यात्रा जारी रखें"),
                        href: `/paths/${j.path.id}` as Href,
                      }
                    : courseSession
                      ? {
                          title: `${hi ? sittingProgram.title_hi : sittingProgram.title_en} · ${tr(`Day ${nextMedDay}`, `दिन ${num(nextMedDay)}`)}`,
                          body: `${hi ? courseSession.title_hi : courseSession.title_en}. ${tr(`${courseSession.duration_minutes} minutes.`, `${num(courseSession.duration_minutes)} मिनट।`)}`,
                          label: tr("Continue the course", "पाठ्यक्रम जारी रखें"),
                          href: `/meditation/${nextMedDay}` as Href,
                        }
                      : null;
                  if (!next) return null;
                  return (
                    <View style={[styles.next, { backgroundColor: colors.tealTint }]}>
                      <Text variant="label" color={colors.tealGlow}>
                        {tr("Next, if you like", "आगे, यदि चाहें")}
                      </Text>
                      <Text variant="head" style={{ marginTop: 4 }}>
                        {next.title}
                      </Text>
                      {next.body ? (
                        <Text variant="soft" style={{ marginTop: 2 }}>
                          {next.body}
                        </Text>
                      ) : null}
                      <Button testID="home-next" style={{ marginTop: 14 }} label={next.label} onPress={() => router.push(next.href)} />
                    </View>
                  );
                })()}
              </>
            ) : (
              <>
                <View style={styles.practiceHead}>
                  <Text variant="head" style={{ flex: 1 }}>
                    {firstDay
                      ? tr("Your first practice", "आपका पहला अभ्यास")
                      : returning
                        ? tr("Welcome back", "फिर से स्वागत है")
                        : tr("Today’s practice", "आज का अभ्यास")}
                  </Text>
                  <Text variant="muted">{firstDay ? tr("5 min", "५ मिनट") : tr("8 min", "८ मिनट")}</Text>
                </View>
                <Text variant="soft" style={{ marginTop: 4 }}>
                  {firstDay
                    ? tr("Five quiet minutes: notice your mind, read this verse, sit.", "पाँच शांत मिनट: अपने मन को देखें, यह श्लोक पढ़ें, बैठें।")
                    : returning
                      ? tr("Begin again, gently. Returning is the practice.", "फिर से, धीरे से शुरू करें। लौट आना ही अभ्यास है।")
                      : tr("Check in, this verse, a five-minute sit.", "मन जाँचें, यह श्लोक, पाँच मिनट बैठना।")}
                </Text>
                {!firstDay && !returning ? (
                  <View style={styles.stepsRow}>
                    <Step icon="heart" label={tr("Check in", "मन जाँचें")} />
                    <Step icon="book" label={tr("Verse", "श्लोक")} />
                    <Step icon="sit" label={tr("Sit", "बैठें")} />
                  </View>
                ) : null}
                <View style={{ marginTop: 16 }}>
                  <Button
                    testID="home-begin-practice"
                    label={
                      firstDay
                        ? tr("Begin your first practice", "अपना पहला अभ्यास शुरू करें")
                        : returning
                          ? tr("Begin a short practice", "छोटा अभ्यास शुरू करें")
                          : tr("Begin today’s practice", "आज का अभ्यास शुरू करें")
                    }
                    onPress={() => router.push("/sadhana")}
                  />
                </View>
                <Text variant="muted" style={{ textAlign: "center", marginTop: 12 }}>
                  {firstDay
                    ? tr("No streak to keep. Come when you can.", "कोई सिलसिला बनाए रखने की चिंता नहीं। जब हो सके, आइए।")
                    : returning
                      ? tr("Your course and journeys kept your place.", "आपके पाठ्यक्रम और यात्राओं ने आपकी जगह सँभाल रखी है।")
                      : streak > 1
                        ? tr(`${streak} days in a row. Any practice counts.`, `लगातार ${num(streak)} दिन। कोई भी अभ्यास गिना जाता है।`)
                        : tr("Any practice counts. No pressure.", "कोई भी अभ्यास गिना जाता है। कोई दबाव नहीं।")}
                </Text>
              </>
            )}
            {offline ? (
              <Note icon="offline" style={{ marginTop: 14 }}>
                {tr(
                  "You’re offline. Today’s verse and your practices still work. Madhav and charts need a connection.",
                  "आप ऑफ़लाइन हैं। आज का श्लोक और आपके अभ्यास फिर भी चलते हैं। माधव और कुंडलियों के लिए कनेक्शन चाहिए।"
                )}
              </Note>
            ) : null}
          </Card>

          {festival ? (
            <Card style={{ marginTop: 16 }}>
              <Text variant="head">
                {[festivalName, ekadashi].filter(Boolean).join(" · ")}
              </Text>
              {(hi ? festival.storyHi : festival.storyEn) ? (
                <Text variant="soft" style={{ marginTop: 6 }}>
                  {hi ? festival.storyHi : festival.storyEn}
                </Text>
              ) : null}
              <View style={styles.festivalActions}>
                {(() => {
                  const ref = festival.verseRef?.match(/^(\d{1,2})(?:\.(\d{1,3}))?$/);
                  if (!ref) return null;
                  const chapter = Number(ref[1]);
                  const verse = ref[2] ? Number(ref[2]) : null;
                  const id = verse ? verseIdFor({ chapter, verse }) : null;
                  return (
                    <Button
                      testID="home-festival-read"
                      variant="secondary"
                      label={verse ? tr(`Read Gita ${chapter}.${verse}`, `गीता ${num(`${chapter}.${verse}`)} पढ़ें`) : tr(`Read chapter ${chapter}`, `अध्याय ${num(chapter)} पढ़ें`)}
                      onPress={() => router.push((id ? `/sloka/${id}` : `/(tabs)/explore/${chapter}`) as Href)}
                    />
                  );
                })()}
                {festival.practiceHint === "japa" ? (
                  <Button testID="home-festival-japa" variant="secondary" label={tr("Count a mala", "एक माला जपें")} onPress={() => router.push("/japa")} />
                ) : null}
              </View>
            </Card>
          ) : null}

          {firstDay && (!isSignedIn || isAnonymous) ? (
            <Card style={{ marginTop: 16 }}>
              <Text variant="head">{tr("Your practice is on this phone", "आपका अभ्यास इसी फ़ोन पर है")}</Text>
              <Text variant="soft" style={{ marginTop: 6 }}>
                {tr(
                  "Save it to an account to keep it on every device. Nothing is lost when you do.",
                  "इसे हर डिवाइस पर रखने के लिए खाते में सहेजें। ऐसा करने पर कुछ नहीं खोता।"
                )}
              </Text>
              <Button testID="home-save-practice" variant="secondary" style={{ marginTop: 14 }} label={tr("Save my practice", "मेरा अभ्यास सहेजें")} onPress={() => router.push("/sign-in")} />
            </Card>
          ) : null}

          <SectionHeading title={tr("How is your mind?", "मन कैसा है?")} />
          <ChipWrap>
            {feelings.map((m) => (
              <Chip
                key={m.id}
                testID={`home-feeling-${m.id}`}
                label={hi ? m.labelHi : m.label}
                dot={moodAccent[m.id]}
                onPress={() => router.push(`/(tabs)/mood/${m.id}`)}
              />
            ))}
            <Chip icon="plus" testID="home-feelings-more" label={tr("More", "और")} onPress={() => router.push("/(tabs)/mood")} />
          </ChipWrap>

          {!doneToday ? (
            <>
              <SectionHeading title={tr("Continue", "जारी रखें")} action={tr("All", "सभी")} onAction={() => router.push("/paths")} />
              <Group>
                {activeJourneys.length ? (
                  activeJourneys.slice(0, 2).map((p) => {
                    const j = journeyDay(p.id);
                    return (
                      <Row
                        key={p.id}
                        testID={`home-continue-${p.id}`}
                        thumb={journeyArt(p.id)}
                        title={hi ? p.title_hi : p.title_en}
                        subtitle={[tr(`Day ${j?.n ?? 1}`, `दिन ${num(j?.n ?? 1)}`), j?.day ? (hi ? j.day.title_hi : j.day.title_en) : null].filter(Boolean).join(" · ")}
                        onPress={() => router.push(`/paths/${p.id}` as Href)}
                      />
                    );
                  })
                ) : (
                  <Row
                    thumb={images.pathPaths}
                    title={tr("Journeys", "यात्राएँ")}
                    subtitle={tr("Seven days with one feeling", "एक भाव के साथ सात दिन")}
                    onPress={() => router.push("/paths")}
                  />
                )}
                <Row
                  testID="home-continue-course"
                  thumb={images.pathMeditation}
                  title={hi ? sittingProgram.title_hi : sittingProgram.title_en}
                  subtitle={[tr(`Day ${nextMedDay}`, `दिन ${num(nextMedDay)}`), courseSession ? (hi ? courseSession.title_hi : courseSession.title_en) : null].filter(Boolean).join(" · ")}
                  onPress={() => router.push(`/meditation/${nextMedDay}` as Href)}
                />
                <Row
                  testID="home-continue-gita"
                  thumb={images.pathExplore}
                  title={tr("Bhagavad Gita", "भगवद्गीता")}
                  subtitle={
                    cursor
                      ? tr(`Chapter ${cursor.chapter} · continue at ${cursor.chapter}.${cursor.verse}`, `अध्याय ${num(cursor.chapter)} · ${num(`${cursor.chapter}.${cursor.verse}`)} से आगे`)
                      : tr("Begin at chapter 1", "अध्याय १ से शुरू करें")
                  }
                  onPress={() => router.push(cursor ? (`/(tabs)/explore/${cursor.chapter}` as Href) : "/(tabs)/explore")}
                />
              </Group>
            </>
          ) : null}
        </View>
      </ScrollView>
    </Screen>
  );
}

function IconButton({
  icon,
  label,
  onPress,
  filled,
}: {
  icon: "play" | "bookmark" | "share";
  label: string;
  onPress: () => void;
  filled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={filled != null ? { selected: filled } : undefined}
      onPress={onPress}
      style={({ pressed }) => [styles.iconBtn, pressed && { backgroundColor: colors.surfaceHover }]}
    >
      <Icon name={icon} size={20} color={filled ? colors.brassSoft : colors.textSoft} />
    </Pressable>
  );
}

function Step({ icon, label }: { icon: "heart" | "book" | "sit"; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.step}>
      <Icon name={icon} size={16} color={colors.tealGlow} />
      <Text variant="muted">{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: "hidden",
  },
  heroBody: { paddingHorizontal: spacing.page },
  heroHeader: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  skyLine: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 },
  verseHead: { flexDirection: "row", alignItems: "center", gap: 4 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  whyLink: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 44,
  },
  cardRule: { height: 1, marginHorizontal: -22, marginVertical: 18 },
  practiceHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  next: { marginTop: 16, padding: 14, borderRadius: 16 },
  festivalActions: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 14 },
  stepsRow: { flexDirection: "row", gap: 16, marginTop: 10 },
  step: { flexDirection: "row", alignItems: "center", gap: 6 },
});
