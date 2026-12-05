import React, { useState } from "react";
import { Image, Linking, Share, StyleSheet, View } from "react-native";
import * as Sharing from "expo-sharing";
import { LinearGradient } from "expo-linear-gradient";
import { Sheet } from "@/components/Sheet";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { BrandMark } from "@/components/BrandMark";
import { Segmented, Tile, TileGrid } from "@/components/ui";
import { getApiUrl } from "@/api/client";
import { eventsApi } from "@/api/endpoints";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useNum, useTr } from "@/hooks/useYou";
import { images } from "@/theme/assets";
import { firstPada } from "@/utils/verseDisplay";
import type { Sloka } from "@/types";

type Format = "image" | "text";

/**
 * Share a verse (design v3, board VotdShare): a preview of the card, the
 * format, then WhatsApp, Save and More, with one brass "Share" for the rest.
 * The short-video reel is not public yet, so it is not offered.
 */
export function ShareVerseSheet({
  sloka,
  gloss,
  visible,
  onClose,
  nakshatra,
}: {
  sloka: Sloka;
  gloss: string;
  visible: boolean;
  onClose: () => void;
  nakshatra?: string | null;
}) {
  const { colors } = useTheme();
  const { lang } = useLanguage();
  const tr = useTr();
  const n = useNum();
  const [format, setFormat] = useState<Format>("image");
  const [busy, setBusy] = useState(false);
  const ref = `${sloka.chapter}.${sloka.verse_number}`;
  const link = `${getApiUrl()}/sloka/${sloka.id}`;
  const text = `${firstPada(sloka.sanskrit_devanagari)}\n${gloss}\n— ${lang === "hi" ? "गीता" : "Gita"} ${ref} · MindKshetra\n${link}`;

  const shareImage = async (title: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const params = new URLSearchParams({ format: "stories" });
      if (nakshatra?.trim()) params.set("nakshatra", nakshatra.trim());
      const url = `${getApiUrl()}/api/og/verse/${sloka.id}?${params.toString()}`;
      const FileSystem = await import("expo-file-system/legacy");
      const dest = `${FileSystem.cacheDirectory}mindkshetra-verse-${sloka.id}.png`;
      const file = await FileSystem.downloadAsync(url, dest);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, { mimeType: "image/png", dialogTitle: title });
      } else {
        await Share.share({ message: text, url: file.uri });
      }
      void eventsApi.send("share_card", { method: "image", slokaId: sloka.id });
    } catch {
      await Share.share({ message: text }).catch(() => undefined);
    } finally {
      setBusy(false);
    }
  };

  const shareText = async () => {
    const result = await Share.share({ message: text }).catch(() => null);
    if (result?.action === Share.sharedAction) void eventsApi.send("share_card", { method: "text", slokaId: sloka.id });
  };

  const whatsapp = async () => {
    const url = `whatsapp://send?text=${encodeURIComponent(text)}`;
    const ok = await Linking.canOpenURL(url).catch(() => false);
    if (ok) {
      await Linking.openURL(url).catch(() => undefined);
      void eventsApi.send("share_card", { method: "whatsapp", slokaId: sloka.id });
    } else {
      await shareText();
    }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={tr("Share this verse", "यह श्लोक साझा करें")}>
      <View
        accessible
        accessibilityLabel={tr("Share image preview", "साझा छवि का पूर्वावलोकन")}
        style={[styles.preview, { backgroundColor: colors.track }]}
      >
        <Image source={images.pathMood} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <LinearGradient
          colors={["rgba(7,9,15,0.30)", "rgba(7,9,15,0.82)"]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.previewBody}>
          <Text style={{ fontFamily: "NotoSerifDevanagari_500Medium", fontSize: 18, lineHeight: 32, color: colors.onMedia, textAlign: "center" }}>
            {firstPada(sloka.sanskrit_devanagari)}
          </Text>
          <Text style={{ fontFamily: "Sora_400Regular", fontSize: 14, lineHeight: 20, color: colors.onMediaMuted, textAlign: "center", marginTop: 8 }}>
            {gloss}
          </Text>
          <View style={styles.previewBrand}>
            <BrandMark size={16} />
            <Text style={{ fontFamily: "Sora_600SemiBold", fontSize: 13, lineHeight: 18, color: colors.onMedia }}>
              MindKshetra · {n(ref)}
            </Text>
          </View>
        </View>
      </View>
      <View style={{ marginTop: 16 }}>
        <Segmented<Format>
          value={format}
          onChange={setFormat}
          options={[
            { value: "image", label: tr("Image", "छवि") },
            { value: "text", label: tr("Text", "पाठ") },
          ]}
        />
      </View>
      <View style={{ marginTop: 12 }}>
        <TileGrid columns={3}>
          <Tile compact icon="phone" title="WhatsApp" onPress={() => void whatsapp()} />
          <Tile compact icon="download" title={tr("Save", "सहेजें")} onPress={() => void shareImage(tr("Save", "सहेजें"))} />
          <Tile compact icon="more" title={tr("More", "और")} onPress={() => void (format === "image" ? shareImage(tr("Share", "साझा करें")) : shareText())} />
        </TileGrid>
      </View>
      <View style={{ marginTop: 16 }}>
        <Button
          label={format === "image" ? tr("Share image", "छवि साझा करें") : tr("Share text", "पाठ साझा करें")}
          loading={busy}
          onPress={() => void (format === "image" ? shareImage(tr("Share", "साझा करें")) : shareText())}
        />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  preview: { height: 220, borderRadius: 20, overflow: "hidden", justifyContent: "flex-end" },
  previewBody: { padding: 18 },
  previewBrand: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 12 },
});
