import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { OpenSit } from "@/components/OpenSit";
import { Text } from "@/components/Text";
import { Icon } from "@/components/Icon";
import { Card, Note } from "@/components/ui";
import { meditationApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useNum, useTr } from "@/hooks/useYou";
import { sleepAudioUrl, sleepEvening } from "@/data/meditationAudio";
import { markSleepEvening, readSleepEvenings } from "@/storage/meditationStats";

/**
 * Sleep, seven evenings (design v3: Sleep). A short wind-down; one evening
 * opens the next. Companionship for rest, not a treatment for sleep.
 */
export default function SleepScreen() {
  const { day } = useLocalSearchParams<{ day: string }>();
  const router = useRouter();
  const tr = useTr();
  const num = useNum();
  const { colors } = useTheme();
  const { isSignedIn } = useAuth();
  const [done, setDone] = useState<number[] | null>(null);
  const requested = Math.min(7, Math.max(1, Number(day) || 1));

  useEffect(() => {
    let alive = true;
    (async () => {
      const local = await readSleepEvenings();
      let server: number[] = [];
      if (isSignedIn) {
        try {
          server = (await meditationApi.progress("sleep-7")).completedDays ?? [];
        } catch {
          server = [];
        }
      }
      if (alive) setDone(Array.from(new Set([...local, ...server])));
    })();
    return () => {
      alive = false;
    };
  }, [isSignedIn]);

  const completed = done ?? [];
  const tonight = (() => {
    for (let d = 1; d <= 7; d += 1) if (!completed.includes(d)) return d;
    return 7;
  })();
  const open = (d: number) => d === 1 || completed.includes(d) || completed.includes(d - 1);
  const n = done && open(requested) ? requested : tonight;
  const session = sleepEvening(n);

  if (!session?.audio_url) return null;

  const evenings = Array.from({ length: 7 }, (_, i) => sleepEvening(i + 1)).filter(Boolean);

  return (
    <OpenSit
      key={n}
      testID="screen-sleep"
      title={tr("Sleep", "नींद")}
      label={tr(session.title_en, session.title_hi)}
      sessionId={session.id}
      seconds={session.duration_minutes * 60}
      streamUrl={sleepAudioUrl(session.audio_url)}
      fadeOut
      skipMoodIfUntouched
      beginLabel={n === tonight ? tr("Begin tonight’s wind-down", "आज रात का विश्राम शुरू करें") : tr(`Begin evening ${n}`, `संध्या ${num(n)} शुरू करें`)}
      onSaved={() => {
        void markSleepEvening(n);
      }}
      before={
        <>
          <Text variant="section" style={{ marginTop: 18 }}>
            {tr("Seven evenings", "सात संध्याएँ")}
          </Text>
          <Text variant="soft" style={{ marginTop: 6 }}>
            {tr(
              "A short wind-down for the end of the day. One evening opens the next. This is companionship for rest, not a treatment for sleep.",
              "दिन के अंत के लिए एक छोटा विश्राम। एक संध्या अगली खोलती है। यह आराम का साथ है, निद्रा का उपचार नहीं।"
            )}
          </Text>
          <Card lamp style={{ marginTop: 18 }}>
            <Text variant="label" color={colors.brassSoft}>
              {n === tonight ? tr(`Tonight · evening ${n}`, `आज रात · संध्या ${num(n)}`) : tr(`Evening ${n}`, `संध्या ${num(n)}`)}
            </Text>
            <Text variant="title" style={{ marginTop: 4 }}>
              {tr(session.title_en, session.title_hi)}
            </Text>
            <Text variant="soft" style={{ marginTop: 4 }}>
              {tr(session.theme_en, session.theme_hi)} · {tr(`${session.duration_minutes} min`, `${num(session.duration_minutes)} मिनट`)}
            </Text>
          </Card>
          <Text variant="section" style={{ marginTop: 24 }}>
            {tr("All evenings", "सभी संध्याएँ")}
          </Text>
          <View style={{ gap: 8, marginTop: 10 }}>
            {evenings.map((e) => {
              const d = e!.day_number;
              const isDone = completed.includes(d);
              const can = open(d);
              const current = d === n;
              return (
                <Pressable
                  key={d}
                  testID={`sleep-evening-${d}`}
                  disabled={!can || current}
                  accessibilityRole="button"
                  onPress={() => router.setParams({ day: String(d) })}
                  style={[
                    styles.row,
                    {
                      backgroundColor: current ? colors.brassTint : colors.surface,
                      borderColor: current ? colors.brassOutline : colors.line,
                      opacity: can ? 1 : 0.5,
                    },
                  ]}
                >
                  <View style={[styles.mark, isDone ? { backgroundColor: colors.brass } : { borderWidth: 1, borderColor: colors.line }]}>
                    {isDone ? <Icon name="check" size={14} color={colors.onBrass} /> : <Text variant="muted">{num(d)}</Text>}
                  </View>
                  <Text variant="body" style={{ flex: 1 }}>
                    {tr(e!.title_en, e!.title_hi)}
                  </Text>
                  <Text variant="muted" color={d === tonight ? colors.brassSoft : colors.textMuted}>
                    {d === tonight && !isDone ? tr("Tonight", "आज रात") : tr(`${e!.duration_minutes} min`, `${num(e!.duration_minutes)} मिनट`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Note>
            {tr(
              "Plays with the screen locked. The voice fades out; nothing to tap at the end.",
              "स्क्रीन लॉक होने पर भी चलता है। आवाज़ धीरे से थमती है; अंत में कुछ दबाना नहीं।"
            )}
          </Note>
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  mark: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
});
