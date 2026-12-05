import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useKeepAwake } from "expo-keep-awake";
import { playSoftBell, releaseAmbientPlayers, startAmbient, stopAmbient, type AmbientBed } from "@/audio/ambient";
import { playNarrationIfAvailable, stopNarration } from "@/audio/narration";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { DockedBar } from "@/components/Page";
import { MilestoneMark } from "@/components/MilestoneMarks";
import { IconButton, Segmented } from "@/components/ui";
import { BedPicker, ClosingVerseCard, MoodScale, SessionTop, clockLabel } from "@/components/practice/SessionUI";
import { meditationApi } from "@/api/endpoints";
import { MetaEvents } from "@/analytics/meta";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { useNum, useTr } from "@/hooks/useYou";
import { recordMeditationSit } from "@/storage/meditationStats";
import { getSittingDay, type MeditationSession, type SittingMilestone } from "@/data/meditation";
import { closingVerseFor } from "@/data/closingVerses";
import { markSittingGuestDay, queueMeditationGuestCompletion } from "@/hooks/useMeditationProgress";
import { uuidv4 } from "@/utils/uuid";
import { writeSitCredit } from "@/storage/sitCredit";

/**
 * A guided sit (design v3: SessionBefore → SessionPlay → SessionSilence →
 * SessionDone). Guidance first, then silence, a bell, and one check of the
 * mind before and after. Ending early still counts.
 */
type Stage = "before" | "play" | "after" | "milestone";
type SitMode = "guided" | "silent";

/** How long a cue stays when there is no recorded voice: long enough to read calmly. */
function cueHoldMs(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.min(18000, Math.max(6000, words * 400));
}

const MILESTONE_COPY: Record<SittingMilestone, [string, string, string, string]> = {
  7: ["A week of sitting", "Seven days: the foundation is laid.", "बैठक का एक सप्ताह", "सात दिन: नींव पड़ गई।"],
  21: ["Abhyāsa, three weeks", "Twenty-one days, practice becoming habit.", "अभ्यास, तीन सप्ताह", "इक्कीस दिन, अभ्यास आदत बन रहा है।"],
  45: ["Forty-five days of sitting", "The whole course, sat through.", "बैठने के पैंतालीस दिन", "पूरा पाठ्यक्रम, बैठकर पूरा किया।"],
};

export function MeditationPlayer({ session, daysCount = 45 }: { session: MeditationSession; daysCount?: number }) {
  useKeepAwake();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tr = useTr();
  const num = useNum();
  const { lang } = useLanguage();
  const { colors } = useTheme();
  const { isSignedIn } = useAuth();
  const reduceMotion = useReduceMotion();

  const [stage, setStage] = useState<Stage>("before");
  const [moodBefore, setMoodBefore] = useState<number | null>(null);
  const [moodAfter, setMoodAfter] = useState<number | null>(null);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [silenceLeft, setSilenceLeft] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [showTranscript, setShowTranscript] = useState(false);
  const [silenceControls, setSilenceControls] = useState(false);
  const [saving, setSaving] = useState<"done" | "reflect" | null>(null);
  const [saveError, setSaveError] = useState(false);
  const [guestSaved, setGuestSaved] = useState(false);
  const [milestone, setMilestone] = useState<SittingMilestone | null>(null);
  const [sitMode, setSitMode] = useState<SitMode>(session.tier === "deepening" ? "silent" : "guided");
  const [bed, setBed] = useState<AmbientBed>("drone");
  const satSecRef = useRef(0);
  const autoAdvance = useRef(true);
  const phaseIdxRef = useRef(0);
  const breathPulse = useRef(new Animated.Value(1)).current;

  const playPhases = useMemo(
    () =>
      sitMode === "guided"
        ? session.phases
        : [{ type: "silence" as const, seconds: Math.max(60, session.duration_minutes * 60) }],
    [sitMode, session.phases, session.duration_minutes]
  );
  const phase = playPhases[phaseIdx];
  const title = tr(session.title_en, session.title_hi);
  const theme = tr(session.theme_en, session.theme_hi);
  const isCourse = session.tier !== "daily" && session.day_number > 0;
  const nextDay = isCourse && session.day_number < daysCount ? session.day_number + 1 : null;
  const next = nextDay ? getSittingDay(nextDay) : undefined;
  const closing = useMemo(
    () => closingVerseFor(session.day_number > 0 ? session.day_number : session.id.length),
    [session.day_number, session.id]
  );
  const total = session.duration_minutes * 60;
  const dayLabel = isCourse
    ? tr(`Day ${session.day_number}`, `दिन ${num(session.day_number)}`)
    : tr("One-off sit", "एकल बैठक");

  useEffect(() => {
    return () => {
      stopNarration();
      releaseAmbientPlayers();
    };
  }, []);

  // Elapsed time for "left" in the guidance phase.
  useEffect(() => {
    if (stage !== "play") return;
    const id = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(id);
  }, [stage]);

  // A slow pulse on the silence ring, off under reduced motion.
  useEffect(() => {
    if (stage !== "play" || phase?.type !== "silence" || reduceMotion) {
      breathPulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathPulse, { toValue: 1.06, duration: 4000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breathPulse, { toValue: 0.95, duration: 4000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [stage, phase?.type, breathPulse, reduceMotion]);

  // The sound underneath runs the whole sit, across cues and silence.
  useEffect(() => {
    if (stage !== "play" || bed === "off") {
      stopAmbient();
      return;
    }
    void startAmbient(0.35, bed);
    return () => stopAmbient();
  }, [stage, bed]);

  const toAfter = () => {
    stopNarration();
    stopAmbient();
    setSilenceLeft(null);
    void playSoftBell();
    setStage("after");
  };

  const advancePhase = () => {
    stopNarration();
    setSilenceLeft(null);
    const nextIdx = phaseIdxRef.current + 1;
    if (nextIdx >= playPhases.length) {
      toAfter();
      return;
    }
    phaseIdxRef.current = nextIdx;
    setPhaseIdx(nextIdx);
  };

  useEffect(() => {
    if (stage !== "play") return;
    const current = playPhases[phaseIdx];
    if (!current) return;
    if (current.type === "silence") {
      let left = current.seconds;
      setSilenceLeft(left);
      setSilenceControls(false);
      const id = setInterval(() => {
        satSecRef.current += 1;
        left -= 1;
        setSilenceLeft(Math.max(0, left));
        if (left <= 0) {
          clearInterval(id);
          advancePhase();
        }
      }, 1000);
      return () => clearInterval(id);
    }
    // A recorded voice when one exists for the line; otherwise the cue holds
    // on screen for a calm read. No synthetic voice is ever used.
    autoAdvance.current = true;
    const text = lang === "hi" ? current.text_hi : current.text_en;
    let cancelled = false;
    let holdTimer: ReturnType<typeof setTimeout> | null = null;
    const advanceIfActive = () => {
      if (!cancelled && autoAdvance.current) advancePhase();
    };
    void playNarrationIfAvailable(text, { lang, onDone: advanceIfActive }).then((played) => {
      if (cancelled || played) return;
      holdTimer = setTimeout(advanceIfActive, cueHoldMs(text));
    });
    return () => {
      cancelled = true;
      autoAdvance.current = false;
      if (holdTimer) clearTimeout(holdTimer);
      stopNarration();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, phaseIdx, lang, playPhases]);

  const begin = () => {
    phaseIdxRef.current = 0;
    setPhaseIdx(0);
    setElapsed(0);
    void playSoftBell();
    setStage("play");
  };

  /** Saves the sit. Ending early still counts. */
  const finish = async (then: "done" | "reflect") => {
    setSaving(then);
    setSaveError(false);
    const durationSec = Math.max(1, satSecRef.current || Math.min(total, elapsed) || total);
    let timezone: string | undefined;
    try {
      timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      timezone = undefined;
    }
    const body = { sessionId: session.id, moodBefore, moodAfter, durationSec, clientRef: uuidv4(), timezone };
    let earned: SittingMilestone | null = null;
    try {
      if (isSignedIn) {
        const res = await meditationApi.complete(body);
        earned = res.milestone ?? null;
      } else {
        await markSittingGuestDay(session.day_number, daysCount);
        await queueMeditationGuestCompletion(body);
        if (isCourse && [7, 21, 45].includes(session.day_number)) earned = session.day_number as SittingMilestone;
        setGuestSaved(true);
      }
    } catch {
      setSaveError(true);
      setSaving(null);
      return;
    }
    await recordMeditationSit(durationSec);
    // Today's practice can count this sit instead of asking for another.
    void writeSitCredit(session.tier === "daily" ? "daily-sit" : "meditation", durationSec);
    MetaEvents.completeSit();
    setSaving(null);
    if (then === "reflect") {
      router.replace({
        pathname: "/reflect",
        params: {
          kind: "reflection",
          prompt: tr("What came up in the sit?", "बैठक में क्या उठा?"),
        },
      });
      return;
    }
    if (earned) {
      setMilestone(earned);
      setStage("milestone");
      return;
    }
    router.replace(isCourse ? "/meditation" : "/(tabs)/practise");
  };

  const close = () => {
    stopNarration();
    stopAmbient();
    if (router.canGoBack()) router.back();
    else router.replace(isCourse ? "/meditation" : "/(tabs)/practise");
  };

  /* ---------------------------------------------------------------- before */
  if (stage === "before") {
    return (
      <Screen testID="screen-session" padded={false} edges={["top", "left", "right"]}>
        <SessionTop onClose={close} />
        <ScrollView contentContainerStyle={[styles.body, { paddingBottom: 140 + insets.bottom }]} showsVerticalScrollIndicator={false}>
          <Text variant="label" color={colors.brassSoft}>
            {dayLabel}
          </Text>
          <Text variant="display" accessibilityRole="header" style={{ marginTop: 4 }}>
            {title}
          </Text>
          {theme ? (
            <Text variant="soft" style={{ marginTop: 10 }}>
              {theme}
            </Text>
          ) : null}
          <Text variant="muted" style={{ marginTop: 10 }}>
            {tr(`${session.duration_minutes} min`, `${num(session.duration_minutes)} मिनट`)} ·{" "}
            {sitMode === "guided" ? tr("Guidance, then silence", "निर्देश, फिर मौन") : tr("Silence, with a bell", "मौन, घंटी के साथ")}
          </Text>
          <Segmented
            style={{ marginTop: 14 }}
            options={[
              { value: "guided", label: tr("Guided", "निर्देशित") },
              { value: "silent", label: tr("Silent", "मौन") },
            ]}
            value={sitMode}
            onChange={(v) => setSitMode(v as SitMode)}
          />

          <Text variant="section" style={{ marginTop: 26 }}>
            {tr("Before you begin, how is the mind?", "आरंभ से पहले, मन कैसा है?")}
          </Text>
          <MoodScale value={moodBefore} onChange={setMoodBefore} label={tr("Mood before", "पहले की मनोदशा")} testID="mood-before" />

          <Text variant="section" style={{ marginTop: 26 }}>
            {tr("Sound underneath", "पीछे की ध्वनि")}
          </Text>
          <BedPicker value={bed} onChange={setBed} />
          <Text variant="muted" style={{ marginTop: 14 }}>
            {tr("Headphones help. Audio keeps playing when your screen locks.", "हेडफ़ोन सहायक हैं। स्क्रीन लॉक होने पर भी ऑडियो चलता रहता है।")}
          </Text>
        </ScrollView>
        <DockedBar>
          <Button testID="session-begin" label={tr("Begin", "आरंभ करें")} onPress={begin} />
        </DockedBar>
      </Screen>
    );
  }

  /* ------------------------------------------------------------------ play */
  if (stage === "play" && phase) {
    if (phase.type === "silence") {
      return (
        <Pressable
          testID="session-silence"
          accessibilityRole="button"
          accessibilityLabel={tr("Show controls", "नियंत्रण दिखाएँ")}
          onPress={() => setSilenceControls((v) => !v)}
          style={[styles.silence, { backgroundColor: colors.session ?? colors.void, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]}
        >
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
            <Animated.View
              style={[
                styles.ring,
                { borderColor: colors.brassOutline, transform: [{ scale: breathPulse }] },
              ]}
            >
              <Text style={[styles.bigClock, { color: colors.onMedia }]}>{num(clockLabel(silenceLeft ?? phase.seconds))}</Text>
            </Animated.View>
            <Text variant="title" color={colors.onMedia} style={{ marginTop: 28 }}>
              {tr("Silence", "मौन")}
            </Text>
            <Text variant="soft" color={colors.onMediaMuted} style={{ marginTop: 6, textAlign: "center" }}>
              {tr("Rest here. A bell will bring you back.", "यहीं विश्राम करें। एक घंटी आपको लौटा लाएगी।")}
            </Text>
          </View>
          {silenceControls ? (
            <View style={styles.silenceControls}>
              <Button variant="secondary" label={tr("Next part", "अगला भाग")} onPress={advancePhase} />
              <Button variant="text" label={tr("End early · it still counts", "पहले समाप्त करें · फिर भी गिना जाएगा")} onPress={toAfter} />
            </View>
          ) : (
            <Text variant="muted" color={colors.onMediaMuted} style={{ textAlign: "center" }}>
              {tr("Tap anywhere for controls", "नियंत्रण के लिए कहीं भी टैप करें")}
            </Text>
          )}
        </Pressable>
      );
    }
    const cue = lang === "hi" ? phase.text_hi : phase.text_en;
    const left = Math.max(0, total - elapsed);
    return (
      <Screen testID="screen-session-play" padded={false} edges={["top", "left", "right"]} atmosphere="strong">
        <SessionTop
          onClose={() => setStage("before")}
          label={
            isCourse
              ? tr(`Day ${session.day_number} of ${daysCount}`, `${num(daysCount)} में से दिन ${num(session.day_number)}`)
              : title
          }
          right={
            <IconButton
              icon={bed === "off" ? "bellOff" : "headphones"}
              label={tr("Sound underneath", "पीछे की ध्वनि")}
              selected={bed !== "off"}
              onPress={() => setBed(bed === "off" ? "drone" : bed === "drone" ? "bowls" : bed === "bowls" ? "rain" : "off")}
            />
          }
        />
        <ScrollView contentContainerStyle={[styles.body, { flexGrow: 1, paddingBottom: insets.bottom + 32 }]}>
          <View style={styles.phaseRow} accessibilityLabel={tr("Phases", "चरण")}>
            <Text variant="label" color={colors.brassSoft}>
              {tr("Guidance", "निर्देश")}
            </Text>
            <Text variant="muted">{tr(`${clockLabel(left)} left`, `${num(clockLabel(left))} शेष`)}</Text>
          </View>
          <View style={{ flex: 1, justifyContent: "center", paddingVertical: 32 }}>
            <Text variant="title" style={styles.cue}>
              “{cue}”
            </Text>
          </View>
          {showTranscript ? (
            <View style={[styles.transcript, { borderColor: colors.line, backgroundColor: colors.surface }]}>
              {session.phases.map((p, i) =>
                p.type === "speak" ? (
                  <Text key={i} variant={i === phaseIdx ? "body" : "muted"} style={{ marginBottom: 8 }}>
                    {lang === "hi" ? p.text_hi : p.text_en}
                  </Text>
                ) : null
              )}
            </View>
          ) : null}
          <View style={styles.controls}>
            <IconButton
              icon="transcript"
              label={showTranscript ? tr("Hide transcript", "लिखित पाठ छिपाएँ") : tr("Show transcript", "लिखित पाठ दिखाएँ")}
              selected={showTranscript}
              onPress={() => setShowTranscript((v) => !v)}
              size={52}
            />
            <IconButton icon="chevronRight" label={tr("Next cue", "अगला निर्देश")} onPress={advancePhase} size={64} iconSize={26} testID="session-next" />
            <View style={{ width: 52 }} />
          </View>
          <Button
            variant="text"
            testID="session-end-early"
            style={{ alignSelf: "center" }}
            label={tr("End early · it still counts", "पहले समाप्त करें · फिर भी गिना जाएगा")}
            onPress={toAfter}
          />
        </ScrollView>
      </Screen>
    );
  }

  /* ------------------------------------------------------------- milestone */
  if (stage === "milestone" && milestone) {
    const [en, line, hi, lineHi] = MILESTONE_COPY[milestone];
    return (
      <Screen testID="screen-session-milestone" padded atmosphere="strong">
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 10 }}>
          <View style={[styles.markDisc, { backgroundColor: colors.brassTint, borderColor: colors.brassOutline }]}>
            <MilestoneMark motif={milestone === 45 ? "kalasha" : milestone === 21 ? "lotus" : "diya"} size={56} color={colors.brassSoft} />
          </View>
          <Text variant="label" color={colors.brassSoft}>
            {tr("A quiet mark", "एक शांत चिह्न")}
          </Text>
          <Text variant="display" style={{ textAlign: "center" }}>
            {tr(en, hi)}
          </Text>
          <Text variant="soft" style={{ textAlign: "center" }}>
            {tr(line, lineHi)}
          </Text>
          <Text variant="muted" style={{ textAlign: "center", marginTop: 6 }}>
            {tr("Marks are private. No points, no leaderboards.", "चिह्न निजी हैं। न अंक, न सूची।")}
          </Text>
        </View>
        <View style={{ gap: 8, paddingBottom: insets.bottom + 12 }}>
          <Button label={tr("Continue", "आगे बढ़ें")} onPress={() => router.replace(isCourse ? "/meditation" : "/(tabs)/practise")} />
          <Button variant="text" label={tr("See all marks", "सभी चिह्न देखें")} onPress={() => router.replace("/account/progress")} />
        </View>
      </Screen>
    );
  }

  /* ----------------------------------------------------------------- after */
  return (
    <Screen testID="screen-session-done" padded={false} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={[styles.body, { paddingTop: 28, paddingBottom: 170 + insets.bottom }]} showsVerticalScrollIndicator={false}>
        <Text variant="display" accessibilityRole="header">
          {isCourse ? tr(`Day ${session.day_number} complete`, `दिन ${num(session.day_number)} पूर्ण`) : tr("Sit complete", "बैठक पूर्ण")}
        </Text>
        {next ? (
          <Text variant="soft" style={{ marginTop: 8 }}>
            {tr(
              `Day ${nextDay}, ${next.title_en}, is open.`,
              `दिन ${num(nextDay!)}, ${next.title_hi}, खुल गया है।`
            )}
          </Text>
        ) : null}
        <Text variant="section" style={{ marginTop: 26 }}>
          {tr("How is the mind now?", "अब मन कैसा है?")}
        </Text>
        <MoodScale value={moodAfter} onChange={setMoodAfter} label={tr("Mood after", "बाद की मनोदशा")} testID="mood-after" />
        <ClosingVerseCard verse={closing} onPress={() => router.push(`/(tabs)/explore/${closing.chapter}`)} />
        {guestSaved ? (
          <Text variant="muted" style={{ marginTop: 12 }}>
            {tr("Kept on this phone until you sign in.", "साइन इन तक इसी फ़ोन पर रखा गया।")}
          </Text>
        ) : null}
        {saveError ? (
          <Text variant="soft" color={colors.danger} accessibilityRole="alert" style={{ marginTop: 12 }}>
            {tr("Couldn’t save the sit just now. Try again.", "अभी बैठक सहेज नहीं सके। फिर कोशिश करें।")}
          </Text>
        ) : null}
      </ScrollView>
      <DockedBar>
        <Button testID="session-done" label={tr("Done", "पूर्ण")} loading={saving === "done"} disabled={saving != null} onPress={() => void finish("done")} />
        <Button
          variant="text"
          testID="session-write"
          label={tr("Write a line about it", "इस पर एक पंक्ति लिखें")}
          loading={saving === "reflect"}
          disabled={saving != null}
          onPress={() => void finish("reflect")}
        />
      </DockedBar>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingTop: 12 },
  silence: { flex: 1, paddingHorizontal: 24 },
  ring: {
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  bigClock: { fontFamily: "Fraunces_500Medium", fontSize: 52, lineHeight: 62 },
  silenceControls: { gap: 8 },
  phaseRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 },
  cue: { textAlign: "center", fontFamily: "Fraunces_500Medium" },
  transcript: { borderWidth: 1, borderRadius: 18, padding: 16, marginBottom: 16 },
  controls: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 24, marginBottom: 8 },
  markDisc: { width: 112, height: 112, borderRadius: 56, borderWidth: 1, alignItems: "center", justifyContent: "center" },
});
