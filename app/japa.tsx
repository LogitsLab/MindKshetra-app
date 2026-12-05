import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { useKeepAwake } from "expo-keep-awake";
import Svg, { Circle } from "react-native-svg";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { DockedBar } from "@/components/Page";
import { Sheet } from "@/components/Sheet";
import { Chip, ChipWrap, ChoiceCard, IconButton, Note, Segmented } from "@/components/ui";
import { SessionTop } from "@/components/practice/SessionUI";
import { MilestoneLine, takeNewMilestone } from "@/components/PracticeMarks";
import { fieldInputProps } from "@/components/KeyboardForm";
import { sadhanaApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useNum, useTr } from "@/hooks/useYou";
import { CUSTOM_MANTRA_ID, looksDevanagari, mantras, type Mantra } from "@/data/mantras";
import { hasJapaChant, japaChantDurationMs, playJapaChant, stopJapaChant } from "@/audio/japa";
import type { Milestone } from "@/data/milestones";
import {
  appendSadhanaLog,
  getJapaPrefs,
  getJapaStats,
  localDayStamp,
  recordGuestPracticeDay,
  recordJapaBeads,
  setJapaPrefs,
  type JapaMode,
  type JapaStats,
  type JapaTarget,
} from "@/storage/local";
import { uuidv4 } from "@/utils/uuid";
import type { ThemeColors } from "@/theme/tokens";

/**
 * Japa (design v3: Japa, JapaMantras). A 108-bead mala: tap anywhere on it,
 * a soft pulse for each bead, a stronger one for the guru bead. Rounds keep
 * going; Finish for today logs what was counted.
 */
const RING_SIZE = 248;
const BEAD_R = 2.6;
const GURU_R = 4.5;
const TARGETS: JapaTarget[] = [27, 54, 108];
const DAILY_GOAL = 108;

function customMantra(naam: string): Mantra {
  const trimmed = naam.trim();
  const devanagari = looksDevanagari(trimmed) ? trimmed : "";
  const iast = looksDevanagari(trimmed) ? "" : trimmed;
  return {
    id: CUSTOM_MANTRA_ID,
    devanagari: devanagari || trimmed,
    iast: iast || trimmed,
    meaning_en: "The name you brought to this mala.",
    meaning_hi: "वह नाम जो आप इस माला पर लाए।",
  };
}

export default function JapaScreen() {
  useKeepAwake();
  const router = useRouter();
  const { colors } = useTheme();
  const { t, lang } = useLanguage();
  const { session } = useAuth();

  // One continuous surface: land on the mala; the setup opens inline.
  const [editing, setEditing] = useState(false);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [mantraId, setMantraId] = useState(mantras[0].id);
  const [customNaam, setCustomNaam] = useState("");
  const [target, setTarget] = useState<JapaTarget>(108);
  const [mode, setMode] = useState<JapaMode>("self");
  const [total, setTotal] = useState(0);
  const [milestone, setMilestone] = useState<Milestone | null>(null);
  const [malaFlash, setMalaFlash] = useState(false);
  const [chantPlaying, setChantPlaying] = useState(false);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [stats, setStats] = useState<JapaStats | null>(null);
  const statsBaseRef = useRef(0);
  const reduceMotion = useRef(false);
  const pulse = useRef(new Animated.Value(1)).current;
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chantTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const totalRef = useRef(0);
  const startedAtRef = useRef<number | null>(null);
  const loggedRef = useRef(false);
  const clientRefRef = useRef(uuidv4());
  const sessionRef = useRef(session);
  const modeRef = useRef(mode);
  const mantraRef = useRef<Mantra>(mantras[0]);
  const targetRef = useRef(target);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);
  useEffect(() => {
    targetRef.current = target;
  }, [target]);

  const mantra: Mantra = useMemo(() => {
    if (mantraId === CUSTOM_MANTRA_ID) return customMantra(customNaam);
    return mantras.find((m) => m.id === mantraId) ?? mantras[0];
  }, [mantraId, customNaam]);

  useEffect(() => {
    mantraRef.current = mantra;
  }, [mantra]);

  useEffect(() => {
    let alive = true;
    void getJapaPrefs().then((prefs) => {
      if (!alive) return;
      setMantraId(prefs.mantraId);
      setCustomNaam(prefs.customNaam);
      setTarget(prefs.target);
      setMode(prefs.mode);
      setPrefsLoaded(true);
    });
    void getJapaStats().then((s) => {
      if (!alive) return;
      setStats(s);
      statsBaseRef.current = s.dayBeads;
    });
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (alive) reduceMotion.current = enabled;
    });
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (enabled) => {
        reduceMotion.current = enabled;
      }
    );
    return () => {
      alive = false;
      sub.remove();
      if (flashTimer.current) clearTimeout(flashTimer.current);
      if (chantTimer.current) clearTimeout(chantTimer.current);
      if (previewTimer.current) clearTimeout(previewTimer.current);
      stopJapaChant();
    };
  }, []);

  // Persist the setup as it is edited — there is no explicit "begin" step now.
  useEffect(() => {
    if (!prefsLoaded) return;
    void setJapaPrefs({ mantraId, customNaam, target, mode });
  }, [prefsLoaded, mantraId, customNaam, target, mode]);

  // Malas loop: counting past the target opens a fresh round rather than
  // stopping. The ring shows the current round's position; the tally and round
  // count carry the whole session.
  const rounds = Math.floor(total / target);
  const beadInRound = total % target;
  const roundComplete = total > 0 && beadInRound === 0;
  const displayBead = total === 0 ? 0 : roundComplete ? target : beadInRound;
  const currentRound = total === 0 ? 1 : roundComplete ? rounds : rounds + 1;
  const litCount = malaFlash || roundComplete ? target : beadInRound;
  const todayBeads = statsBaseRef.current + total;
  const goalMet = todayBeads >= DAILY_GOAL;
  const meaning = lang === "hi" ? mantra.meaning_hi : mantra.meaning_en;
  const hiEyebrow =
    lang === "hi"
      ? { letterSpacing: 0, textTransform: "none" as const }
      : null;
  const customEmpty = mantraId === CUSTOM_MANTRA_ID && !customNaam.trim();

  const playTapMotion = (nextTotal: number) => {
    if (reduceMotion.current) {
      pulse.setValue(1);
      return;
    }
    const malaDone = nextTotal % targetRef.current === 0;
    Animated.sequence([
      Animated.timing(pulse, {
        toValue: malaDone ? 1.12 : 1.05,
        duration: malaDone ? 120 : 70,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(pulse, {
        toValue: 1,
        duration: malaDone ? 220 : 140,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
  };

  const chantAssisted = () => {
    const id = mantraRef.current.id;
    void playJapaChant(id).then((ok) => {
      if (!ok) {
        setChantPlaying(false);
        return;
      }
      setChantPlaying(true);
      if (chantTimer.current) clearTimeout(chantTimer.current);
      chantTimer.current = setTimeout(
        () => setChantPlaying(false),
        japaChantDurationMs(id)
      );
    });
  };

  const previewMantra = (id: string) => {
    if (previewTimer.current) clearTimeout(previewTimer.current);
    if (previewId === id) {
      stopJapaChant();
      setPreviewId(null);
      return;
    }
    void playJapaChant(id, { interrupt: true }).then((ok) => {
      if (!ok) {
        setPreviewId(null);
        return;
      }
      setPreviewId(id);
      previewTimer.current = setTimeout(
        () => setPreviewId(null),
        japaChantDurationMs(id) + 150
      );
    });
  };

  const onTap = () => {
    if (editing) return;
    if (startedAtRef.current == null) startedAtRef.current = Date.now();
    if (modeRef.current === "assisted") chantAssisted();
    const next = totalRef.current + 1;
    totalRef.current = next;
    setTotal(next);
    playTapMotion(next);
    if (next % targetRef.current === 0) {
      // A round just closed — celebrate it, then keep counting into the next.
      setMalaFlash(true);
      if (flashTimer.current) clearTimeout(flashTimer.current);
      flashTimer.current = setTimeout(() => setMalaFlash(false), 420);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      void takeNewMilestone().then(setMilestone);
    } else {
      void Haptics.selectionAsync();
    }
  };

  const logSession = useCallback(() => {
    if (loggedRef.current) return;
    const count = totalRef.current;
    if (count <= 0) return;
    loggedRef.current = true;
    stopJapaChant();
    const durationSec = startedAtRef.current
      ? Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000))
      : undefined;
    const entry = {
      practice: "japa" as const,
      occurredOn: localDayStamp(),
      count,
      durationSec,
      clientRef: clientRefRef.current,
    };
    if (sessionRef.current) {
      let timezone: string | undefined;
      try {
        timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
      } catch {
        timezone = undefined;
      }
      sadhanaApi
        .log({
          practice: "japa",
          count,
          durationSec,
          clientRef: entry.clientRef,
          timezone,
        })
        .catch(() => {
          void appendSadhanaLog(entry);
        });
    } else {
      void appendSadhanaLog(entry);
    }
    // Device-local tally for lifetime + daily-goal insight (independent of the
    // server log so guests get stats too).
    void recordJapaBeads(count).then(setStats);
    void recordGuestPracticeDay();
  }, []);

  useEffect(() => () => logSession(), [logSession]);

  const openEditor = () => {
    stopJapaChant();
    setChantPlaying(false);
    setEditing(true);
  };

  const closeEditor = () => {
    if (previewTimer.current) clearTimeout(previewTimer.current);
    stopJapaChant();
    setPreviewId(null);
    setEditing(false);
  };

  const tr = useTr();
  const num = useNum();
  const insets = useSafeAreaInsets();
  const malasToday = Math.floor(todayBeads / target);

  const finishForToday = () => {
    logSession();
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/practise");
  };

  const reset = () => {
    logSession();
    totalRef.current = 0;
    setTotal(0);
    startedAtRef.current = null;
    loggedRef.current = false;
    clientRefRef.current = uuidv4();
    void getJapaStats().then((s) => {
      setStats(s);
      statsBaseRef.current = s.dayBeads;
    });
  };

  return (
    <Screen testID="screen-japa" padded={false} edges={["top", "left", "right"]}>
      <SessionTop
        onClose={finishForToday}
        closeLabel={tr("Back", "वापस")}
        label={tr("Japa", "जप")}
        right={<IconButton icon="mala" label={tr("Choose mantra", "मंत्र चुनें")} onPress={openEditor} testID="japa-choose" />}
      />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: 130 + insets.bottom }]} showsVerticalScrollIndicator={false}>
        <Pressable accessibilityRole="button" onPress={openEditor} style={styles.mantra}>
          <Text variant="sanskrit" style={{ textAlign: "center" }}>
            {customEmpty ? tr("Write your own name to chant", "जपने के लिए अपना नाम लिखें") : mantra.devanagari}
          </Text>
          {mantra.iast && mantra.iast !== mantra.devanagari ? (
            <Text variant="muted" style={{ textAlign: "center", fontStyle: "italic" }}>
              {mantra.iast}
            </Text>
          ) : null}
        </Pressable>

        <Pressable
          testID="japa-bead"
          accessibilityRole="button"
          accessibilityLabel={tr("Count a bead", "एक मनका गिनें")}
          accessibilityHint={tr(
            `${displayBead} of ${target} · round ${currentRound}`,
            `${target} में से ${displayBead} · चक्र ${currentRound}`
          )}
          onPress={onTap}
          disabled={customEmpty}
          style={styles.malaWrap}
        >
          <Animated.View style={{ transform: [{ scale: pulse }] }}>
            <MalaRing beadCount={target} litCount={litCount} colors={colors} />
          </Animated.View>
          <View style={styles.malaCenter} pointerEvents="none">
            <Text style={[styles.count, { color: malaFlash ? colors.brassSoft : colors.text }]}>{num(displayBead)}</Text>
            <Text variant="muted">
              {tr(`of ${target} · round ${currentRound}`, `${num(target)} में से · चक्र ${num(currentRound)}`)}
            </Text>
          </View>
        </Pressable>

        <Text variant="muted" style={{ textAlign: "center", marginTop: 8 }}>
          {tr(
            "Tap anywhere on the mala. A soft pulse marks each bead, a stronger one the guru bead.",
            "माला पर कहीं भी टैप करें। हर मनके पर हल्का स्पंदन, गुरु मनके पर गहरा।"
          )}
        </Text>
        <ChipWrap style={styles.chips}>
          <Chip
            testID="japa-recitation"
            icon={mode === "assisted" ? "headphones" : "bellOff"}
            label={mode === "assisted" ? tr("Recitation on", "पाठ चालू") : tr("Recitation off", "पाठ बंद")}
            selected={mode === "assisted"}
            onPress={() => setMode(mode === "assisted" ? "self" : "assisted")}
          />
          <Chip testID="japa-reset" icon="refresh" label={tr("Reset", "रीसेट")} onPress={reset} />
        </ChipWrap>
        {mode === "assisted" && !hasJapaChant(mantra.id) ? (
          <Note center>{tr("No recitation for this mantra yet; count in silence.", "इस मंत्र का पाठ अभी नहीं है; मौन में गिनें।")}</Note>
        ) : null}
        <Text variant="soft" style={{ textAlign: "center", marginTop: 16 }}>
          {tr(
            `Today: ${malasToday} ${malasToday === 1 ? "mala" : "malas"} · counted ${todayBeads} beads`,
            `आज: ${num(malasToday)} माला · ${num(todayBeads)} मनके`
          )}
          {goalMet ? tr(" · the day’s mala is complete", " · आज की माला पूर्ण") : ""}
        </Text>
        {stats ? (
          <Text variant="muted" style={{ textAlign: "center", marginTop: 4 }}>
            {tr(`${stats.lifetimeBeads + total} beads altogether`, `कुल ${num(stats.lifetimeBeads + total)} मनके`)}
          </Text>
        ) : null}
        {milestone ? <MilestoneLine milestone={milestone} /> : null}
        {chantPlaying ? (
          <Text variant="muted" style={{ textAlign: "center", marginTop: 8 }}>
            {tr("Reciting…", "पाठ हो रहा है…")}
          </Text>
        ) : null}
      </ScrollView>
      <DockedBar>
        <Button testID="japa-finish" variant="secondary" label={tr("Finish for today", "आज के लिए पूर्ण करें")} onPress={finishForToday} />
      </DockedBar>

      <Sheet visible={editing} onClose={closeEditor} title={tr("Mantra", "मंत्र")}>
        <View style={{ gap: 8 }}>
          {mantras.map((m) => (
            <ChoiceCard
              key={m.id}
              role="radio"
              testID={`japa-mantra-${m.id}`}
              title={m.devanagari}
              subtitle={m.iast}
              selected={mantraId === m.id}
              onPress={() => setMantraId(m.id)}
            >
              {hasJapaChant(m.id) ? (
                <Button
                  variant="text"
                  icon={previewId === m.id ? "stop" : "play"}
                  label={previewId === m.id ? tr("Stop", "रोकें") : tr("Listen", "सुनें")}
                  onPress={() => previewMantra(m.id)}
                />
              ) : null}
            </ChoiceCard>
          ))}
          <ChoiceCard
            role="radio"
            testID="japa-mantra-custom"
            title={tr("Your own name or mantra", "अपना नाम या मंत्र")}
            selected={mantraId === CUSTOM_MANTRA_ID}
            onPress={() => setMantraId(CUSTOM_MANTRA_ID)}
          >
            {mantraId === CUSTOM_MANTRA_ID ? (
              <TextInput
                value={customNaam}
                onChangeText={setCustomNaam}
                placeholder={tr("Write it here", "यहाँ लिखें")}
                placeholderTextColor={colors.textMuted}
                {...fieldInputProps}
                style={[styles.customInput, { color: colors.text, borderColor: colors.line, backgroundColor: colors.field }]}
              />
            ) : null}
          </ChoiceCard>
        </View>
        <Text variant="label" style={{ marginTop: 18 }}>
          {tr("Beads per round", "प्रति चक्र मनके")}
        </Text>
        <Segmented
          style={{ marginTop: 8 }}
          options={TARGETS.map((n) => ({ value: String(n), label: num(n) }))}
          value={String(target)}
          onChange={(v) => setTarget(Number(v) as JapaTarget)}
        />
        <Button
          testID="japa-use-mantra"
          style={{ marginTop: 18 }}
          label={tr("Use this mantra", "यह मंत्र चुनें")}
          disabled={mantraId === CUSTOM_MANTRA_ID && !customNaam.trim()}
          onPress={closeEditor}
        />
      </Sheet>
    </Screen>
  );
}

function MalaRing({
  beadCount,
  litCount,
  colors,
}: {
  beadCount: number;
  litCount: number;
  colors: ThemeColors;
}) {
  const dots = useMemo(() => {
    const center = RING_SIZE / 2;
    const radius = center - GURU_R - 2;
    return Array.from({ length: beadCount }, (_, i) => {
      const angle = (i / beadCount) * Math.PI * 2 - Math.PI / 2;
      return {
        key: i,
        cx: center + Math.cos(angle) * radius,
        cy: center + Math.sin(angle) * radius,
        r: i === 0 ? GURU_R : BEAD_R,
        guru: i === 0,
      };
    });
  }, [beadCount]);

  return (
    <Svg
      pointerEvents="none"
      width={RING_SIZE}
      height={RING_SIZE}
      style={styles.ring}
    >
      {dots.map((dot) => {
        const filled = litCount > 0 && dot.key < litCount;
        const latest = litCount > 0 && dot.key === litCount - 1;
        return (
          <Circle
            key={dot.key}
            cx={dot.cx}
            cy={dot.cy}
            r={latest ? dot.r + 0.8 : dot.r}
            fill={
              latest
                ? colors.brassSoft
                : filled || dot.guru
                  ? colors.brass
                  : colors.line
            }
            opacity={latest ? 1 : filled ? 0.95 : dot.guru ? 0.75 : 0.4}
          />
        );
      })}
    </Svg>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingTop: 8 },
  mantra: { alignItems: "center", gap: 4, marginTop: 8, minHeight: 56, justifyContent: "center" },
  malaWrap: { alignSelf: "center", width: RING_SIZE + 40, height: RING_SIZE + 40, alignItems: "center", justifyContent: "center", marginTop: 12 },
  ring: {},
  malaCenter: { position: "absolute", alignItems: "center" },
  count: { fontFamily: "Fraunces_500Medium", fontSize: 56, lineHeight: 66 },
  chips: { justifyContent: "center", marginTop: 16 },
  customInput: { marginTop: 10, minHeight: 48, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontSize: 16 },
});
