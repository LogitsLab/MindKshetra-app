import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { useKeepAwake } from "expo-keep-awake";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { DockedBar } from "@/components/Page";
import { Chip, ChipWrap, ChoiceCard, IconButton, Note } from "@/components/ui";
import { BedPicker, SessionTop, clockLabel } from "@/components/practice/SessionUI";
import { MilestoneLine, takeNewMilestone } from "@/components/PracticeMarks";
import { playSoftBell, releaseAmbientPlayers, startAmbient, stopAmbient, type AmbientBed } from "@/audio/ambient";
import { sadhanaApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useReduceMotion } from "@/hooks/useReduceMotion";
import { useNum, useTr } from "@/hooks/useYou";
import type { Milestone } from "@/data/milestones";
import { appendSadhanaLog, localDayStamp, recordGuestPracticeDay } from "@/storage/local";
import { uuidv4 } from "@/utils/uuid";

/**
 * Breathe (design v3: Breath, BreathRun). Box, calm or even; follow the
 * circle. Opens straight into a rhythm when a feeling or a journey asks
 * (?pattern=even&minutes=3&start=1).
 */
const RING = 240;
const MIN_SCALE = 0.55;

type StepKey = "inhale" | "holdIn" | "exhale" | "holdOut";
type Step = { key: StepKey; sec: number; scaleTo: number };
type PatternId = "box" | "calm478" | "even";

const PATTERNS: Record<PatternId, [number, number, number, number]> = {
  box: [4, 4, 4, 4],
  calm478: [4, 7, 8, 0],
  even: [5, 0, 5, 0],
};
const STEP_META: Array<Omit<Step, "sec">> = [
  { key: "inhale", scaleTo: 1 },
  { key: "holdIn", scaleTo: 1 },
  { key: "exhale", scaleTo: MIN_SCALE },
  { key: "holdOut", scaleTo: MIN_SCALE },
];
const DURATIONS = [2, 3, 5, 10] as const;

const PATTERN_COPY: Record<PatternId, { en: string; hi: string; count: string; noteEn: string; noteHi: string }> = {
  box: { en: "Box breath", hi: "बॉक्स श्वास", count: "4 · 4 · 4 · 4", noteEn: "In, hold, out, hold. Steadies a busy mind.", noteHi: "भीतर, रोकें, बाहर, रोकें। व्यस्त मन को स्थिर करता है।" },
  calm478: { en: "Calm breath", hi: "शांत श्वास", count: "4 · 7 · 8", noteEn: "A long out-breath that settles the body.", noteHi: "लंबी बाहरी श्वास जो शरीर को शांत करती है।" },
  even: { en: "Even breath", hi: "सम श्वास", count: "5 · 5", noteEn: "No holding. Good when anxious.", noteHi: "रोकना नहीं। चिंता में अच्छा।" },
};
const STEP_COPY: Record<StepKey, [string, string]> = {
  inhale: ["Breathe in", "श्वास भीतर"],
  holdIn: ["Hold", "रोकें"],
  exhale: ["Breathe out", "श्वास बाहर"],
  holdOut: ["Rest", "विराम"],
};

function buildSteps(pattern: PatternId): Step[] {
  return PATTERNS[pattern].map((sec, i) => ({ ...STEP_META[i], sec })).filter((s) => s.sec > 0);
}

export default function BreathScreen() {
  useKeepAwake();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tr = useTr();
  const num = useNum();
  const { colors } = useTheme();
  const { session } = useAuth();
  const reduceMotion = useReduceMotion();
  const params = useLocalSearchParams<{ pattern?: string; minutes?: string; start?: string }>();
  const initialPattern: PatternId =
    params.pattern === "even" || params.pattern === "calm478" || params.pattern === "box" ? params.pattern : "box";
  const initialMinutes = Number(params.minutes);

  const [stage, setStage] = useState<"setup" | "breathe" | "done">("setup");
  const [pattern, setPattern] = useState<PatternId>(initialPattern);
  const [minutes, setMinutes] = useState<number>(
    Number.isFinite(initialMinutes) && initialMinutes >= 1 && initialMinutes <= 30 ? Math.round(initialMinutes) : 3
  );
  const [bed, setBed] = useState<AmbientBed>("drone");
  const [stepIdx, setStepIdx] = useState(0);
  const [secLeft, setSecLeft] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [breaths, setBreaths] = useState(0);
  const [paused, setPaused] = useState(false);
  const [milestone, setMilestone] = useState<Milestone | null>(null);
  const ring = useRef(new Animated.Value(MIN_SCALE)).current;
  const stepIdxRef = useRef(0);
  const elapsedRef = useRef(0);
  const breathsRef = useRef(0);
  const targetRef = useRef(minutes * 60);
  const stepTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tickTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const loggedRef = useRef(false);
  const clientRefRef = useRef(uuidv4());
  const sessionRef = useRef(session);
  const autoStarted = useRef(false);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  const steps = useMemo(() => buildSteps(pattern), [pattern]);

  useEffect(() => {
    return () => {
      if (stepTimer.current) clearTimeout(stepTimer.current);
      if (tickTimer.current) clearInterval(tickTimer.current);
      stopAmbient();
      releaseAmbientPlayers();
    };
  }, []);

  const clearTimers = () => {
    if (stepTimer.current) clearTimeout(stepTimer.current);
    if (tickTimer.current) clearInterval(tickTimer.current);
    stepTimer.current = null;
    tickTimer.current = null;
  };

  const logSession = useCallback(() => {
    if (loggedRef.current) return;
    const durationSec = Math.max(0, elapsedRef.current);
    if (durationSec <= 0) return;
    loggedRef.current = true;
    const entry = { practice: "pranayama" as const, occurredOn: localDayStamp(), durationSec, clientRef: clientRefRef.current };
    if (sessionRef.current) {
      let timezone: string | undefined;
      try {
        timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
      } catch {
        timezone = undefined;
      }
      sadhanaApi
        .log({ practice: "pranayama", durationSec, clientRef: entry.clientRef, timezone })
        .catch(() => void appendSadhanaLog(entry));
    } else {
      void appendSadhanaLog(entry);
    }
    void recordGuestPracticeDay();
  }, []);

  const finish = useCallback(() => {
    clearTimers();
    void playSoftBell();
    stopAmbient();
    logSession();
    void takeNewMilestone().then(setMilestone);
    setStage("done");
  }, [logSession]);

  // One step of breath: grow or soften the ring, count down, advance.
  useEffect(() => {
    if (stage !== "breathe" || paused) return;
    const step = steps[stepIdx];
    if (!step) return;
    if (step.key === "inhale") {
      breathsRef.current += 1;
      setBreaths(breathsRef.current);
    }
    void Haptics.selectionAsync().catch(() => undefined);
    if (reduceMotion) ring.setValue(step.scaleTo);
    else
      Animated.timing(ring, {
        toValue: step.scaleTo,
        duration: step.sec * 1000,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }).start();
    let left = step.sec;
    setSecLeft(left);
    tickTimer.current = setInterval(() => {
      left -= 1;
      elapsedRef.current += 1;
      setElapsed(elapsedRef.current);
      setSecLeft(Math.max(0, left));
    }, 1000);
    stepTimer.current = setTimeout(() => {
      if (tickTimer.current) clearInterval(tickTimer.current);
      if (elapsedRef.current >= targetRef.current) {
        finish();
        return;
      }
      const next = (stepIdxRef.current + 1) % steps.length;
      stepIdxRef.current = next;
      setStepIdx(next);
    }, step.sec * 1000);
    return () => {
      if (stepTimer.current) clearTimeout(stepTimer.current);
      if (tickTimer.current) clearInterval(tickTimer.current);
    };
  }, [stage, stepIdx, steps, ring, finish, paused, reduceMotion]);

  const begin = useCallback(() => {
    targetRef.current = minutes * 60;
    elapsedRef.current = 0;
    breathsRef.current = 0;
    stepIdxRef.current = 0;
    loggedRef.current = false;
    clientRefRef.current = uuidv4();
    ring.setValue(MIN_SCALE);
    setElapsed(0);
    setBreaths(0);
    setStepIdx(0);
    setPaused(false);
    setMilestone(null);
    setStage("breathe");
    void playSoftBell();
    if (bed !== "off") void startAmbient(0.35, bed);
  }, [bed, minutes, ring]);

  useEffect(() => {
    if (params.start === "1" && !autoStarted.current) {
      autoStarted.current = true;
      begin();
    }
  }, [params.start, begin]);

  const togglePause = () => {
    if (paused) {
      if (bed !== "off") void startAmbient(0.35, bed);
      setPaused(false);
    } else {
      clearTimers();
      stopAmbient();
      ring.stopAnimation();
      setPaused(true);
    }
  };

  const close = () => {
    logSession();
    clearTimers();
    stopAmbient();
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/practise");
  };

  const copy = PATTERN_COPY[pattern];

  if (stage === "setup") {
    return (
      <Screen testID="screen-pranayama" padded={false} edges={["top", "left", "right"]}>
        <SessionTop onClose={close} closeLabel={tr("Back", "वापस")} />
        <ScrollView contentContainerStyle={[styles.body, { paddingBottom: 140 + insets.bottom }]} showsVerticalScrollIndicator={false}>
          <Text variant="display" accessibilityRole="header">
            {tr("Breathe", "श्वास")}
          </Text>
          <Text variant="section" style={styles.head}>
            {tr("Choose a rhythm", "एक लय चुनें")}
          </Text>
          <View style={{ gap: 10, marginTop: 12 }}>
            {(Object.keys(PATTERN_COPY) as PatternId[]).map((p) => (
              <ChoiceCard
                key={p}
                role="radio"
                testID={`breath-${p}`}
                title={tr(PATTERN_COPY[p].en, PATTERN_COPY[p].hi)}
                meta={num(PATTERN_COPY[p].count)}
                subtitle={tr(PATTERN_COPY[p].noteEn, PATTERN_COPY[p].noteHi)}
                selected={pattern === p}
                onPress={() => setPattern(p)}
              />
            ))}
          </View>
          <Text variant="section" style={styles.head}>
            {tr("Length", "अवधि")}
          </Text>
          <ChipWrap style={{ marginTop: 12 }}>
            {DURATIONS.map((m) => (
              <Chip key={m} label={tr(`${m} min`, `${num(m)} मिनट`)} selected={minutes === m} onPress={() => setMinutes(m)} />
            ))}
          </ChipWrap>
          <Text variant="section" style={styles.head}>
            {tr("Sound underneath", "पीछे की ध्वनि")}
          </Text>
          <BedPicker value={bed} onChange={setBed} />
          <Note icon="info">
            {tr(
              "Keep every count comfortable. Stop if you feel light-headed. If you are pregnant, or have high blood pressure or a heart condition, choose even breath and skip the holds.",
              "हर गिनती आरामदायक रखें। चक्कर लगे तो रुकें। गर्भावस्था, उच्च रक्तचाप या हृदय रोग हो तो सम श्वास चुनें और रोकना छोड़ दें।"
            )}
          </Note>
        </ScrollView>
        <DockedBar>
          <Button testID="breath-begin" label={tr(`Begin · ${minutes} min`, `आरंभ करें · ${num(minutes)} मिनट`)} onPress={begin} />
        </DockedBar>
      </Screen>
    );
  }

  if (stage === "breathe") {
    const step = steps[stepIdx];
    const [stepEn, stepHi] = STEP_COPY[step?.key ?? "inhale"];
    return (
      <Screen testID="screen-breath-run" padded={false} edges={["top", "left", "right"]} atmosphere="strong">
        <SessionTop onClose={close} label={`${tr(copy.en, copy.hi)} · ${num(copy.count.replace(/ /g, ""))}`} />
        <View style={styles.run}>
          <View style={{ width: RING, height: RING, alignItems: "center", justifyContent: "center" }}>
            <Animated.View
              style={[
                styles.ring,
                { borderColor: colors.brass, backgroundColor: colors.brassTint, transform: [{ scale: ring }] },
              ]}
            />
            <View style={StyleSheet.absoluteFill}>
              <View style={styles.ringLabel}>
                <Text variant="title" color={colors.text}>
                  {paused ? tr("Paused", "रुका हुआ") : tr(stepEn, stepHi)}
                </Text>
                {!paused ? (
                  <Text style={[styles.count, { color: colors.brassSoft }]}>{num(secLeft)}</Text>
                ) : null}
              </View>
            </View>
          </View>
          <Text variant="soft" style={{ textAlign: "center", marginTop: 28 }}>
            {tr("Follow the circle. In as it grows, out as it softens.", "वृत्त के साथ चलें। बढ़े तो भीतर, घटे तो बाहर।")}
          </Text>
          <Text variant="muted" style={{ marginTop: 10 }}>
            {num(clockLabel(elapsed))} / {num(clockLabel(minutes * 60))}
          </Text>
          <IconButton
            icon={paused ? "play" : "pause"}
            label={paused ? tr("Resume", "फिर शुरू करें") : tr("Pause", "रोकें")}
            onPress={togglePause}
            size={64}
            iconSize={26}
            testID="breath-pause"
          />
        </View>
        <View style={{ paddingBottom: insets.bottom + 20 }}>
          <Button variant="text" style={{ alignSelf: "center" }} label={tr("Finish now", "अभी पूर्ण करें")} onPress={finish} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen testID="screen-breath-done" padded={false} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={[styles.body, { paddingTop: 28, paddingBottom: 170 + insets.bottom }]}>
        <Text variant="display" accessibilityRole="header">
          {tr("Breath complete", "श्वास पूर्ण")}
        </Text>
        <Text variant="soft" style={{ marginTop: 8 }}>
          {tr(
            `${breaths} breaths · ${Math.max(1, Math.round(elapsed / 60))} min of ${copy.en.toLowerCase()}.`,
            `${num(breaths)} श्वास · ${num(Math.max(1, Math.round(elapsed / 60)))} मिनट ${copy.hi}।`
          )}
        </Text>
        <Text variant="soft" style={{ marginTop: 8 }}>
          {tr(
            "Carry the calm with you. Return whenever the mind needs it.",
            "यह शांति साथ ले जाएँ। जब भी मन को ज़रूरत हो, लौट आएँ।"
          )}
        </Text>
        {milestone ? <MilestoneLine milestone={milestone} /> : null}
      </ScrollView>
      <DockedBar>
        <Button testID="breath-done" label={tr("Done", "पूर्ण")} onPress={() => router.replace("/(tabs)/practise")} />
        <Button
          variant="text"
          label={tr("Write a line about it", "इस पर एक पंक्ति लिखें")}
          onPress={() =>
            router.replace({ pathname: "/reflect", params: { kind: "reflection", prompt: tr("What did the breath settle?", "श्वास ने क्या शांत किया?") } })
          }
        />
      </DockedBar>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingTop: 12 },
  head: { marginTop: 26 },
  run: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 24, gap: 6 },
  ring: { position: "absolute", width: RING, height: RING, borderRadius: RING / 2, borderWidth: 1.5 },
  ringLabel: { flex: 1, alignItems: "center", justifyContent: "center" },
  count: { fontFamily: "Fraunces_500Medium", fontSize: 40, lineHeight: 48 },
});
