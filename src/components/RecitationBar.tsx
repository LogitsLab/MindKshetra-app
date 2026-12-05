import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { resolveRecitationUrl } from "@/audio/manifest";
import {
  getNarrationSession,
  playUrl,
  prefetchAudioUrl,
  stopNarrationIfOwner,
} from "@/audio/narration";
import { Icon } from "@/components/Icon";
import { Text } from "@/components/Text";
import { ProgressBar } from "@/components/ui";
import { useTheme } from "@/context/ThemeContext";
import { useNum, useTr } from "@/hooks/useYou";

function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * The verse's recorded recitation as a pill (design v3, boards Verse, Votd,
 * SVerse): play or pause, a thin progress line, "Recitation · 0:41". Only a
 * real recording plays; with none the control says so and stays off.
 */
export function RecitationBar({
  chapter,
  verse,
  autoplay,
  testID,
}: {
  chapter: number;
  verse: number;
  autoplay?: boolean;
  testID?: string;
}) {
  const { colors } = useTheme();
  const tr = useTr();
  const n = useNum();
  const [ready, setReady] = useState<boolean | null>(null);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const owner = useRef<number | null>(null);
  const gen = useRef(0);
  const autoplayed = useRef(false);

  useEffect(() => {
    let cancelled = false;
    setReady(null);
    setPosition(0);
    setDuration(0);
    autoplayed.current = false;
    void resolveRecitationUrl(chapter, verse).then((url) => {
      if (cancelled) return;
      setReady(Boolean(url));
      prefetchAudioUrl(url);
    });
    return () => {
      cancelled = true;
      if (owner.current != null) stopNarrationIfOwner(owner.current);
      owner.current = null;
      setPlaying(false);
    };
  }, [chapter, verse]);

  const toggle = useCallback(async () => {
    if (playing) {
      if (owner.current != null) stopNarrationIfOwner(owner.current);
      owner.current = null;
      setPlaying(false);
      return;
    }
    const my = ++gen.current;
    setBusy(true);
    const url = await resolveRecitationUrl(chapter, verse);
    if (my !== gen.current) return;
    if (!url) {
      setBusy(false);
      return;
    }
    const done = () => {
      if (my !== gen.current) return;
      owner.current = null;
      setPlaying(false);
      setBusy(false);
      setPosition(0);
    };
    const ok = await playUrl(url, {
      onStart: () => {
        if (my !== gen.current) return;
        owner.current = getNarrationSession();
        setPlaying(true);
        setBusy(false);
      },
      onProgress: (t, d) => {
        if (my !== gen.current) return;
        setPosition(t);
        if (d > 0) setDuration(d);
      },
      onDone: done,
      onStopped: done,
      onError: done,
    });
    if (!ok) done();
  }, [playing, chapter, verse]);

  useEffect(() => {
    if (autoplay && ready && !autoplayed.current) {
      autoplayed.current = true;
      void toggle();
    }
  }, [autoplay, ready, toggle]);

  const disabled = ready === false;
  const label = disabled
    ? tr("Recitation not recorded yet", "पाठ अभी रिकॉर्ड नहीं हुआ")
    : duration > 0
      ? tr(`Recitation · ${clock(playing ? position : duration)}`, `पाठ · ${n(clock(playing ? position : duration))}`)
      : tr("Recitation", "पाठ");

  return (
    <View style={[styles.pill, { backgroundColor: colors.field, borderColor: colors.cardEdge }]} testID={testID}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={playing ? tr("Pause recitation", "पाठ रोकें") : tr("Play recitation", "पाठ सुनें")}
        accessibilityState={{ disabled: disabled || ready == null, busy }}
        disabled={disabled || ready == null || busy}
        onPress={() => void toggle()}
        style={({ pressed }) => [
          styles.play,
          { backgroundColor: pressed ? colors.surfaceHover : colors.mist, opacity: disabled ? 0.4 : 1 },
        ]}
      >
        {busy ? (
          <ActivityIndicator size="small" color={colors.brassSoft} />
        ) : (
          <Icon name={playing ? "pause" : "play"} size={20} color={colors.text} />
        )}
      </Pressable>
      <ProgressBar value={duration > 0 ? position / duration : 0} style={{ flex: 1 }} />
      <Text variant="muted">{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingLeft: 10,
    paddingRight: 14,
    borderRadius: 28,
    borderWidth: 1,
  },
  play: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
});
