import React, { useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { createAudioPlayer, type AudioPlayer } from "expo-audio";
import { playSoftBell, prepareSleepPlayback, startAmbient, stopAmbient, type AmbientBed } from "@/audio/ambient";
import { Button } from "@/components/Button";
import { DockedBar } from "@/components/Page";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { IconButton } from "@/components/ui";
import { MoodScale, SessionTop, clockLabel } from "@/components/practice/SessionUI";
import { meditationApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useNum, useTr } from "@/hooks/useYou";
import { queueMeditationGuestCompletion } from "@/storage/meditationQueue";
import { recordMeditationSit } from "@/storage/meditationStats";
import { uuidv4 } from "@/utils/uuid";

/**
 * An open sit with a clock (design v3: Timer → TimerRun, the sound library
 * and the sleep evenings). A bell to begin and to end, an optional interval
 * bell, pause, and ending early that still counts.
 */
export function OpenSit({
  title,
  label,
  sessionId,
  seconds,
  bed = "off",
  intervalMin = 0,
  bellStart = true,
  bellEnd = true,
  streamUrl,
  fadeOut = false,
  skipMoodIfUntouched = false,
  before,
  beginLabel,
  onSaved,
  doneHref = "/(tabs)/practise",
  testID,
}: {
  title: string;
  /** The quiet line under the clock ("Silent sit"). */
  label?: string;
  sessionId: string;
  seconds: number;
  bed?: AmbientBed;
  intervalMin?: number;
  bellStart?: boolean;
  bellEnd?: boolean;
  streamUrl?: string;
  fadeOut?: boolean;
  skipMoodIfUntouched?: boolean;
  before?: React.ReactNode;
  beginLabel?: string;
  onSaved?: () => void;
  doneHref?: "/(tabs)/practise" | "/meditation/library";
  testID?: string;
}) {
  const tr = useTr();
  const num = useNum();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { isSignedIn } = useAuth();
  const router = useRouter();
  const [stage, setStage] = useState<"ready" | "play" | "mood">("ready");
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const [mood, setMood] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const touched = useRef(false);
  const player = useRef<AudioPlayer | null>(null);
  const elapsedRef = useRef(0);
  const endsAt = useRef<Date | null>(null);

  useEffect(() => {
    return () => {
      player.current?.pause();
      player.current?.remove();
      stopAmbient();
    };
  }, []);

  const startSound = () => {
    if (streamUrl) {
      if (player.current) {
        player.current.play();
        return;
      }
      void (async () => {
        await prepareSleepPlayback();
        const p = createAudioPlayer({ uri: streamUrl });
        p.loop = false;
        p.volume = 0.7;
        p.play();
        player.current = p;
      })();
    } else if (bed !== "off") {
      void startAmbient(0.35, bed);
    }
  };

  const stopSound = () => {
    player.current?.pause();
    stopAmbient();
  };

  const begin = () => {
    touched.current = false;
    elapsedRef.current = 0;
    setElapsed(0);
    setPaused(false);
    endsAt.current = new Date(Date.now() + seconds * 1000);
    setStage("play");
    if (!streamUrl && bellStart) void playSoftBell();
    startSound();
  };

  useEffect(() => {
    if (stage !== "play" || paused) return;
    const id = setInterval(() => {
      elapsedRef.current += 1;
      const e = elapsedRef.current;
      setElapsed(e);
      const remain = seconds - e;
      if (!streamUrl && intervalMin > 0 && e % (intervalMin * 60) === 0 && remain > 0) void playSoftBell();
      if (fadeOut && player.current && remain <= 15) player.current.volume = Math.max(0, (remain / 15) * 0.7);
      if (remain <= 0) {
        clearInterval(id);
        stopSound();
        if (!streamUrl && bellEnd) void playSoftBell();
        if (skipMoodIfUntouched && !touched.current) void save(false);
        else setStage("mood");
      }
    }, 1000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, paused, seconds, intervalMin, streamUrl, fadeOut, skipMoodIfUntouched, bellEnd]);

  const togglePause = () => {
    if (paused) {
      endsAt.current = new Date(Date.now() + (seconds - elapsedRef.current) * 1000);
      startSound();
      setPaused(false);
    } else {
      stopSound();
      setPaused(true);
    }
  };

  const endEarly = () => {
    stopSound();
    if (!streamUrl && bellEnd) void playSoftBell();
    setStage("mood");
  };

  const save = async (askMood: boolean) => {
    setSaving(true);
    const sat = Math.max(1, Math.min(seconds, elapsedRef.current || seconds));
    await recordMeditationSit(sat);
    const body = {
      sessionId,
      durationSec: sat,
      clientRef: uuidv4(),
      ...(askMood && mood != null ? { moodAfter: mood } : {}),
    };
    try {
      if (isSignedIn) await meditationApi.complete(body);
      else await queueMeditationGuestCompletion(body);
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (!/locked/i.test(message)) await queueMeditationGuestCompletion(body);
    }
    onSaved?.();
    setSaving(false);
    router.replace(doneHref);
  };

  const close = () => {
    stopSound();
    if (router.canGoBack()) router.back();
    else router.replace(doneHref);
  };

  if (stage === "ready") {
    return (
      <Screen testID={testID ?? "screen-open-sit"} padded={false} edges={["top", "left", "right"]}>
        <SessionTop onClose={close} closeLabel={tr("Back", "वापस")} />
        <ScrollView contentContainerStyle={[styles.body, { paddingBottom: 140 + insets.bottom }]} showsVerticalScrollIndicator={false}>
          <Text variant="display" accessibilityRole="header">
            {title}
          </Text>
          {before}
        </ScrollView>
        <DockedBar>
          <Button testID="open-sit-begin" label={beginLabel ?? tr("Begin", "आरंभ करें")} onPress={begin} />
        </DockedBar>
      </Screen>
    );
  }

  if (stage === "play") {
    const left = Math.max(0, seconds - elapsed);
    const ends = endsAt.current
      ? num(`${String(endsAt.current.getHours()).padStart(2, "0")}:${String(endsAt.current.getMinutes()).padStart(2, "0")}`)
      : "";
    return (
      <Screen testID="screen-open-sit-run" padded={false} edges={["top", "left", "right"]} atmosphere="strong">
        <View
          style={{ flex: 1 }}
          onTouchStart={() => {
            touched.current = true;
          }}
        >
          <SessionTop onClose={endEarly} closeLabel={tr("End", "समाप्त")} />
          <View style={styles.run}>
            <Text style={[styles.clock, { color: colors.text }]} accessibilityLabel={tr(`${clockLabel(left)} left`, `${clockLabel(left)} शेष`)}>
              {num(clockLabel(left))}
            </Text>
            <Text variant="muted">{tr(`of ${clockLabel(seconds)}`, `${num(clockLabel(seconds))} में से`)}</Text>
            <Text variant="soft" style={{ marginTop: 18, textAlign: "center" }}>
              {paused
                ? tr("Paused", "रुका हुआ")
                : streamUrl
                  ? tr(`${label ?? title} · fades out at the end`, `${label ?? title} · अंत में धीरे से थमेगा`)
                  : bellEnd
                    ? tr(`${label ?? title} · ends with a bell at ${ends}`, `${label ?? title} · ${ends} पर घंटी से समाप्त`)
                    : tr(`${label ?? title} · ends at ${ends}`, `${label ?? title} · ${ends} पर समाप्त`)}
            </Text>
            <IconButton
              icon={paused ? "play" : "pause"}
              label={paused ? tr("Resume", "फिर शुरू करें") : tr("Pause", "रोकें")}
              onPress={togglePause}
              size={72}
              iconSize={28}
              testID="open-sit-pause"
            />
          </View>
          <View style={{ paddingBottom: insets.bottom + 20, paddingHorizontal: 20 }}>
            <Button variant="text" testID="open-sit-end" style={{ alignSelf: "center" }} label={tr("End early", "पहले समाप्त करें")} onPress={endEarly} />
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen testID="screen-open-sit-done" padded={false} edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={[styles.body, { paddingTop: 28, paddingBottom: 140 + insets.bottom }]}>
        <Text variant="display" accessibilityRole="header">
          {tr("Sit complete", "बैठक पूर्ण")}
        </Text>
        <Text variant="soft" style={{ marginTop: 8 }}>
          {tr(
            `${Math.max(1, Math.round(elapsed / 60))} min of ${title}. It counts.`,
            `${num(Math.max(1, Math.round(elapsed / 60)))} मिनट — ${title}। यह गिना गया।`
          )}
        </Text>
        <Text variant="section" style={{ marginTop: 26 }}>
          {tr("How is the mind now?", "अब मन कैसा है?")}
        </Text>
        <MoodScale value={mood} onChange={setMood} label={tr("Mood after", "बाद की मनोदशा")} testID="open-sit-mood" />
      </ScrollView>
      <DockedBar>
        <Button testID="open-sit-done" label={tr("Done", "पूर्ण")} loading={saving} onPress={() => void save(true)} />
      </DockedBar>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingTop: 12 },
  run: { flex: 1, alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 24 },
  clock: { fontFamily: "Fraunces_500Medium", fontSize: 64, lineHeight: 76 },
});
