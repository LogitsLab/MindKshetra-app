import React, { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { Icon } from "@/components/Icon";
import { Text } from "@/components/Text";
import { Card, TextLink } from "@/components/ui";
import { YouTubeEmbed } from "@/components/YouTubeEmbed";
import { stopNarration } from "@/audio/narration";
import {
  COURSE_CREDIT,
  COURSE_EPISODES,
  COURSE_PLAYLIST_URL,
  courseEmbedUrl,
  courseWatchUrl,
  getWatchedEpisodes,
  toggleWatchedEpisode,
  type CourseEpisode,
} from "@/data/meditationCourse";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { radii, spacing } from "@/theme/tokens";

/**
 * Om Swami's eleven-part meditation course, with a tick per talk.
 *
 * The ticks are the point: these are 18-48 minute talks, so a reader comes
 * back across weeks and needs to see where they stopped. They are stored on
 * this device only — `medCourseLocalNote` says so, because a checklist that
 * silently fails to follow someone to their laptop is worse than one that
 * admits it won't.
 *
 * Tapping a talk hands it to the YouTube app, which gives background playback
 * and lock-screen controls that an in-app browser tab does not. Our narration
 * is stopped first so a running sit and a talk cannot overlap.
 */
export function MeditationCourse() {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const [watched, setWatched] = useState<number[]>([]);
  /** False until storage has been read, so progress never flashes 0. */
  const [ready, setReady] = useState(false);
  /** At most one player is mounted: eleven WebViews would crush the screen. */
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getWatchedEpisodes().then((list) => {
      if (cancelled) return;
      setWatched(list);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggle = useCallback((n: number) => {
    void toggleWatchedEpisode(n).then(setWatched);
  }, []);

  const play = useCallback((n: number) => {
    // A running sit and a talk must never overlap.
    stopNarration();
    setOpen((current) => (current === n ? null : n));
  }, []);

  const openUrl = useCallback(async (url: string) => {
    stopNarration();
    try {
      if (await Linking.canOpenURL(url)) {
        await Linking.openURL(url);
        return;
      }
    } catch {
      /* fall through to the in-app browser */
    }
    try {
      await WebBrowser.openBrowserAsync(url);
    } catch {
      /* nothing can open it — leave the row as it was */
    }
  }, []);

  const total = COURSE_EPISODES.length;
  const done = watched.length;
  const fill = (key: Parameters<typeof t>[0], vars: Record<string, number>) =>
    Object.entries(vars).reduce(
      (acc, [k, v]) => acc.replace(`{${k}}`, String(v)),
      t(key)
    );

  const renderRow = (ep: CourseEpisode) => {
    const isDone = watched.includes(ep.n);
    const isOpen = open === ep.n;
    return (
      <View key={ep.n}>
        <View style={[styles.row, { borderTopColor: colors.line }]}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: isDone }}
            accessibilityLabel={
              isDone ? t("medCourseTickOff") : t("medCourseTickOn")
            }
            onPress={() => toggle(ep.n)}
            hitSlop={8}
            style={[
              styles.tick,
              {
                borderColor: isDone ? colors.brass : colors.line,
                backgroundColor: isDone ? colors.brass : "transparent",
              },
            ]}
          >
            {isDone ? <Icon name="check" size={14} color={colors.onBrass} /> : null}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: isOpen }}
            accessibilityLabel={`${ep.n}. ${ep.title} — ${
              isOpen ? t("medCourseClose") : t("medCourseWatch")
            }`}
            onPress={() => play(ep.n)}
            style={styles.rowBody}
          >
            <Text
              variant="soft"
              color={isDone ? colors.textMuted : undefined}
              style={styles.rowTitle}
            >
              <Text variant="soft" color={colors.brassSoft}>
                {ep.n}.{" "}
              </Text>
              {ep.title}
            </Text>
            <Text variant="muted" style={{ marginTop: 2 }}>
              {fill("medCourseMinutes", { n: ep.minutes })}
            </Text>
          </Pressable>

          <Icon
            name={isOpen ? "pause" : "play"}
            size={16}
            color={colors.brassSoft}
          />
        </View>

        {isOpen ? (
          <View style={styles.player}>
            <YouTubeEmbed
              url={courseEmbedUrl(ep)}
              title={t("medCourseFrameTitle")}
            />
            <View style={{ marginTop: 10 }}>
              <TextLink
                label={t("medCourseOpen")}
                onPress={() => void openUrl(courseWatchUrl(ep))}
              />
            </View>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <Card>
      <Text variant="eyebrow" color={colors.brassSoft}>
        {t("medCourseEyebrow")}
      </Text>
      <Text variant="soft" style={{ marginTop: 10, lineHeight: 22 }}>
        {t("medCourseIntro")}
      </Text>

      <Text variant="muted" style={{ marginTop: 12 }}>
        {ready && done > 0
          ? fill("medCourseProgress", { done, total })
          : fill("medCourseNoneYet", { total })}
        {" · "}
        {t("medCourseLocalNote")}
      </Text>

      <View style={{ marginTop: spacing.md }}>
        {COURSE_EPISODES.map(renderRow)}
      </View>

      <Text variant="muted" style={{ marginTop: 12 }}>
        {t("medCourseCredit").replace("{name}", COURSE_CREDIT)}
      </Text>
      <View style={{ marginTop: 8 }}>
        <TextLink
          label={t("medCourseOpen")}
          onPress={() => void openUrl(COURSE_PLAYLIST_URL)}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  tick: {
    width: 24,
    height: 24,
    borderRadius: radii.sm,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  rowBody: { flex: 1, minWidth: 0, minHeight: 44, justifyContent: "center" },
  player: { paddingLeft: 32, paddingBottom: 14 },
  rowTitle: { lineHeight: 20 },
});
