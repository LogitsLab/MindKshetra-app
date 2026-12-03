import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Image, Pressable, ScrollView, Share, StyleSheet, View, useWindowDimensions } from "react-native";
import { useFocusEffect, useRouter, type Href } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Banner, Card, Chip, ChipWrap, Group, Row, SectionHeading } from "@/components/ui";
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
import { useTr, useYou } from "@/hooks/useYou";
import { getGuestProgress, getGuestStreakCurrent, getSadhanaLog } from "@/storage/local";
import { images, moodAccent } from "@/theme/assets";
import { mediaOverlay, spacing } from "@/theme/tokens";

const HERO_HEIGHT = 304;
const FEELINGS = ["anxious", "hopeful", "confused", "grateful", "lonely"] as const;

/** "2026-11-30T06:57:10+05:30" → "06:57": the city's wall clock, not the device's. */
function clock(iso: string | null | undefined): string {
  const m = iso?.match(/T(\d{2}):(\d{2})/);
  return m ? `${m[1]}:${m[2]}` : "—";
}

function localDay(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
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
  const { isSignedIn } = useAuth();
  const { firstName, initial } = useYou();
  const { setBadgeVerse } = useMadhav();
  const { verses, error: votdError, stale: votdStale } = useFeaturedVerses();
  const { panchang } = usePanchang();
  const med = useMeditationProgress();
  const [streak, setStreak] = useState(0);
  const [doneToday, setDoneToday] = useState(false);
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

  useEffect(() => {
    if (!isSignedIn) {
      void getGuestStreakCurrent().then(setStreak);
    } else {
      userApi
        .streak()
        .then((s) => setStreak(s.current ?? 0))
        .catch(() => undefined);
    }
    void getSadhanaLog().then((log) => setDoneToday(log.some((e) => e.occurredOn === localDay())));
  }, [isSignedIn]);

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
  const dateLine = now.toLocaleDateString(hi ? "hi-IN" : "en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const sunrise = panchang?.sunrise ? new Date(panchang.sunrise) : null;
  const sunset = panchang?.sunset ? new Date(panchang.sunset) : null;
  const skyLine = panchang
    ? hi
      ? `${panchang.tithi} · चंद्र ${panchang.nakshatra} में`
      : `${panchang.tithi} · Moon in ${panchang.nakshatra}`
    : tr("Today’s sky", "आज का आकाश");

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
        <View style={[styles.hero, { height: HERO_HEIGHT + insets.top - 20, backgroundColor: colors.track }]}>
          <Image source={painting} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityIgnoresInvertColors />
          <LinearGradient colors={mediaOverlay.heroVeil} locations={[0, 0.34, 0.62, 1]} style={StyleSheet.absoluteFill} />
          <View style={[styles.heroBody, { paddingTop: insets.top + 12 }]}>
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
                  {firstName ? `${greeting}, ${firstName}` : greeting}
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
          {votdStale || votdError ? (
            <Banner
              style={{ marginTop: 12 }}
              icon="offline"
              text={tr(
                "You’re offline. Today’s verse and practice still work.",
                "आप ऑफ़लाइन हैं। आज का श्लोक और अभ्यास फिर भी चलते हैं।"
              )}
            />
          ) : null}

          {/* The lamp card: the day's verse and practice. */}
          <Card lamp padded={22} style={{ marginTop: votdStale || votdError ? 12 : -44, paddingTop: 12 }}>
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
            <View style={styles.practiceHead}>
              <Text variant="head" style={{ flex: 1 }}>
                {tr("Today’s practice", "आज का अभ्यास")}
              </Text>
              <Text variant="muted">{tr("8 min", "8 मिनट")}</Text>
            </View>
            <Text variant="soft" style={{ marginTop: 4 }}>
              {doneToday
                ? tr("Done for today. One small next step, if you like.", "आज का अभ्यास हो गया। चाहें तो एक छोटा अगला कदम।")
                : tr("Check in, this verse, a five-minute sit.", "मन जाँचें, यह श्लोक, पाँच मिनट बैठना।")}
            </Text>
            <View style={styles.stepsRow}>
              <Step icon="heart" label={tr("Check in", "मन जाँचें")} done={doneToday} />
              <Step icon="book" label={tr("Verse", "श्लोक")} done={doneToday} />
              <Step icon="sit" label={tr("Sit", "बैठें")} done={doneToday} />
            </View>
            <View style={{ marginTop: 16 }}>
              <Button
                testID="home-begin-practice"
                label={
                  doneToday
                    ? tr("Sit a little longer", "थोड़ा और बैठें")
                    : tr("Begin today’s practice", "आज का अभ्यास शुरू करें")
                }
                onPress={() => router.push(doneToday ? (`/meditation/${nextMedDay}` as Href) : "/sadhana")}
              />
            </View>
            <Text variant="muted" style={{ textAlign: "center", marginTop: 12 }}>
              {streak > 1
                ? tr(`${streak} days in a row. Any practice counts.`, `लगातार ${streak} दिन। कोई भी अभ्यास गिना जाता है।`)
                : tr("Any practice counts. No pressure.", "कोई भी अभ्यास गिना जाता है। कोई दबाव नहीं।")}
            </Text>
          </Card>

          <SectionHeading title={tr("How is your mind?", "मन कैसा है?")} />
          <ChipWrap>
            {feelings.map((m) => (
              <Chip
                key={m.id}
                label={hi ? m.labelHi : m.label}
                dot={moodAccent[m.id]}
                onPress={() => router.push(`/(tabs)/mood/${m.id}`)}
              />
            ))}
            <Chip icon="plus" label={tr("More", "और")} onPress={() => router.push("/(tabs)/mood")} />
          </ChipWrap>

          <SectionHeading
            title={tr("Continue", "जारी रखें")}
            action={tr("All", "सभी")}
            onAction={() => router.push("/paths")}
          />
          <Group>
            <Row
              thumb={images.pathPaths}
              title={tr("Journeys", "यात्राएँ")}
              subtitle={tr("Seven days with one feeling", "एक भाव के साथ सात दिन")}
              onPress={() => router.push("/paths")}
            />
            <Row
              thumb={images.pathMeditation}
              title={hi ? sittingProgram.title_hi : sittingProgram.title_en}
              subtitle={tr(`Day ${nextMedDay}`, `दिन ${nextMedDay}`)}
              onPress={() => router.push(`/meditation/${nextMedDay}` as Href)}
            />
            <Row
              thumb={images.pathExplore}
              title={tr("Bhagavad Gita", "भगवद्गीता")}
              subtitle={
                cursor
                  ? tr(`Chapter ${cursor.chapter} · continue at ${cursor.chapter}.${cursor.verse}`, `अध्याय ${cursor.chapter} · ${cursor.chapter}.${cursor.verse} से आगे`)
                  : tr("Begin at chapter 1", "अध्याय 1 से शुरू करें")
              }
              onPress={() => router.push(cursor ? (`/(tabs)/explore/${cursor.chapter}` as Href) : "/(tabs)/explore")}
            />
          </Group>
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

function Step({ icon, label, done }: { icon: "heart" | "book" | "sit"; label: string; done?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={styles.step}>
      <Icon name={done ? "check" : icon} size={16} color={colors.tealGlow} />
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
  practiceHead: { flexDirection: "row", alignItems: "baseline" },
  stepsRow: { flexDirection: "row", gap: 16, marginTop: 10 },
  step: { flexDirection: "row", alignItems: "center", gap: 6 },
});
