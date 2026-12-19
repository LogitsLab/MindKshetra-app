import React, { useCallback, useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { Button } from "@/components/Button";
import { Text } from "@/components/Text";
import { Icon } from "@/components/Icon";
import { Card, TextLink } from "@/components/ui";
import { YouTubeEmbed } from "@/components/YouTubeEmbed";
import { stopNarration } from "@/audio/narration";
import {
  CHAPTER_AUDIO_CREDIT,
  chapterAudioEmbedUrl,
  chapterAudioPlaylistUrl,
  chapterAudioTrack,
  chapterAudioWatchUrl,
} from "@/data/chapterAudio";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";

type Props = {
  chapter: number;
};

/**
 * The whole chapter in one sitting: Sanskrit recitation with spoken
 * translation, in the reader's own language, from the rights holder's own
 * YouTube recording.
 *
 * TWO WAYS TO LISTEN, on purpose. Play keeps the reader in the app, which is
 * what most taps want. Open on YouTube hands off to the real app, which is
 * what a 26-43 minute sit wants: the in-app player stops when the screen
 * locks, and making it carry on would be the background player the Developer
 * Policies forbid. Neither is a fallback for the other.
 *
 * The embed is mounted only after a tap, so a chapter screen makes no request
 * to Google unless it is asked to.
 */
export function ChapterTranslationAudio({ chapter }: Props) {
  const { lang, t } = useLanguage();
  const { colors } = useTheme();
  const [playing, setPlaying] = useState(false);
  const track = chapterAudioTrack(chapter, lang);

  // Changing chapter must tear the player down, or the previous chapter keeps
  // playing behind the new one's card.
  useEffect(() => {
    setPlaying(false);
  }, [chapter, lang]);

  const open = useCallback(async (url: string) => {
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
      /* nothing can open it — leave the card as it was */
    }
  }, []);

  const play = useCallback(() => {
    // Our own recitation and the chapter recording must never overlap.
    stopNarration();
    setPlaying(true);
  }, []);

  if (!track) {
    return (
      <Card>
        <Text variant="eyebrow" color={colors.brassSoft}>
          {t("chapterTranslationSoon")}
        </Text>
        <Text variant="soft" style={{ marginTop: 8 }}>
          {t("chapterTranslationSoonBlurb")}
        </Text>
        <View style={{ marginTop: 12 }}>
          <TextLink
            label={t("chapterTranslationOpen")}
            onPress={() => void open(chapterAudioPlaylistUrl(lang))}
          />
        </View>
      </Card>
    );
  }

  return (
    <Card>
      <Text variant="eyebrow" color={colors.brassSoft}>
        {t("chapterTranslationEyebrow")}
      </Text>
      <Text variant="soft" style={{ marginTop: 8 }}>
        {track.kind === "chanting"
          ? t("chapterTranslationBlurbChanting")
          : t("chapterTranslationBlurb")}
      </Text>

      {playing ? (
        <View style={{ marginTop: 16 }}>
          <YouTubeEmbed
            url={chapterAudioEmbedUrl(track)}
            title={t("chapterTranslationFrameTitle")}
          />
          <View style={{ marginTop: 12 }}>
            <Button
              label={t("chapterTranslationClose")}
              variant="secondary"
              onPress={() => setPlaying(false)}
            />
          </View>
        </View>
      ) : (
        // The player sits on the page rather than behind a text button, so
        // the recording reads as part of the chapter. Still a facade: the same
        // 16:9 frame the embed will fill, and nothing is fetched from YouTube
        // until this is pressed.
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("chapterTranslationPlay")}
          onPress={play}
          style={{
            marginTop: 16,
            aspectRatio: 16 / 9,
            minHeight: 200,
            width: "100%",
            backgroundColor: "#000",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              borderWidth: 2,
              borderColor: colors.brass,
              backgroundColor: "rgba(7,9,15,0.55)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="play" size={24} color={colors.brassSoft} />
          </View>
          <Text variant="body" color={colors.onMedia} style={{ marginTop: 12 }}>
            {t("chapterTranslationPlay")}
          </Text>
        </Pressable>
      )}

      <Text variant="muted" style={{ marginTop: 12 }}>
        {t("chapterTranslationMinutes").replace("{n}", String(track.minutes))}
        {" · "}
        {t("chapterTranslationCredit").replace(
          "{name}",
          CHAPTER_AUDIO_CREDIT[track.kind]
        )}
      </Text>
      <View style={{ marginTop: 8 }}>
        <TextLink
          label={t("chapterTranslationOpen")}
          onPress={() => void open(chapterAudioWatchUrl(track))}
        />
      </View>
    </Card>
  );
}
