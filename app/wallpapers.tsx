import React, { useCallback, useMemo, useState } from "react";
import { Image, Platform, Pressable, Share, StyleSheet, View, useWindowDimensions } from "react-native";
import * as Sharing from "expo-sharing";
import { siteUrl } from "@/api/client";
import { Page, PageTitle } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Note, Segmented } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useNum, useTr } from "@/hooks/useYou";
import catalog from "@/data/wallpapers.json";

/**
 * Wallpapers (design v3: Wallpapers). Paintings from the app, phone-sized,
 * free forever, for personal use. Preview on a lock or home screen, then save
 * or share the image.
 */
type Wallpaper = { id: string; src: string; filename: string; titleEn: string; titleHi: string };

const wallpapers = catalog.wallpapers as Wallpaper[];

export default function WallpapersScreen() {
  const tr = useTr();
  const num = useNum();
  const { lang } = useLanguage();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [frame, setFrame] = useState<"lock" | "home">("lock");
  const [selected, setSelected] = useState(wallpapers[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const wp = useMemo(() => wallpapers.find((w) => w.id === selected) ?? wallpapers[0], [selected]);
  const title = (w: Wallpaper) => (lang === "hi" ? w.titleHi : w.titleEn);
  const tile = Math.floor((Math.min(width, 520) - 40 - 24) / 3);

  const save = useCallback(async () => {
    if (!wp || busy) return;
    setBusy(true);
    const remote = siteUrl(wp.src);
    try {
      if (Platform.OS === "web") {
        const doc = (globalThis as { document?: any }).document;
        if (doc) {
          const a = doc.createElement("a");
          a.href = remote;
          a.download = wp.filename;
          a.target = "_blank";
          a.click();
        }
        return;
      }
      const FileSystem = await import("expo-file-system/legacy");
      const dest = `${FileSystem.cacheDirectory}${wp.filename}`;
      const downloaded = await FileSystem.downloadAsync(remote, dest);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(downloaded.uri, { mimeType: "image/png", UTI: "public.png", dialogTitle: title(wp) });
      } else {
        await Share.share({ message: `${title(wp)}\n${remote}`, url: downloaded.uri });
      }
    } catch {
      await Share.share({ message: `${title(wp)}\n${remote}` }).catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }, [busy, wp, lang]);

  const now = new Date();
  const clock = num(`${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`);

  return (
    <Page
      testID="screen-wallpapers"
      fallback="/profile"
      footer={
        <Button
          testID="wallpapers-save"
          icon="download"
          label={tr("Save or share", "सहेजें या साझा करें")}
          loading={busy}
          onPress={() => void save()}
        />
      }
    >
      <PageTitle subtitle={tr("Paintings from the app, phone-sized · free forever · for personal use", "ऐप के चित्र, फ़ोन के आकार में · सदा निःशुल्क · निजी उपयोग के लिए")}>
        {tr("Wallpapers", "वॉलपेपर")}
      </PageTitle>
      <Segmented
        style={{ marginTop: 16 }}
        options={[
          { value: "lock", label: tr("Lock screen", "लॉक स्क्रीन") },
          { value: "home", label: tr("Home screen", "होम स्क्रीन") },
        ]}
        value={frame}
        onChange={(v) => setFrame(v as "lock" | "home")}
      />
      {wp ? (
        <View style={styles.previewWrap}>
          <View style={[styles.phone, { borderColor: colors.line, backgroundColor: colors.track }]}>
            <Image
              source={{ uri: siteUrl(wp.src) }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
              accessibilityLabel={title(wp)}
            />
            {frame === "lock" ? (
              <View style={styles.lock}>
                <Text style={styles.clock}>{clock}</Text>
              </View>
            ) : (
              <View style={styles.dock}>
                {[0, 1, 2, 3].map((i) => (
                  <View key={i} style={styles.appIcon} />
                ))}
              </View>
            )}
          </View>
          <Text variant="body" style={{ marginTop: 10, textAlign: "center" }}>
            {title(wp)}
          </Text>
        </View>
      ) : null}
      <View style={styles.grid}>
        {wallpapers.map((w) => {
          const on = w.id === selected;
          return (
            <Pressable
              key={w.id}
              testID={`wallpaper-${w.id}`}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={title(w)}
              onPress={() => setSelected(w.id)}
              style={[
                styles.thumb,
                { width: tile, height: Math.round(tile * 1.7), borderColor: on ? colors.brass : colors.line },
              ]}
            >
              <Image source={{ uri: siteUrl(w.src) }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              {on ? (
                <View style={[styles.check, { backgroundColor: colors.brass }]}>
                  <Icon name="check" size={14} color={colors.onBrass} />
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      <Note center>
        {tr(
          "On iPhone choose Save Image; on Android choose Save or your gallery.",
          "iPhone पर ‘Save Image’ चुनें; Android पर ‘Save’ या अपनी गैलरी।"
        )}
      </Note>
    </Page>
  );
}

const styles = StyleSheet.create({
  previewWrap: { alignItems: "center", marginTop: 18 },
  phone: {
    width: 180,
    height: 360,
    borderRadius: 28,
    borderWidth: 1,
    overflow: "hidden",
  },
  lock: { alignItems: "center", paddingTop: 36 },
  clock: {
    fontFamily: "Fraunces_500Medium",
    fontSize: 44,
    lineHeight: 52,
    color: "#f6f3ec",
    textShadowColor: "rgba(0,0,0,0.35)",
    textShadowRadius: 8,
  },
  dock: {
    position: "absolute",
    left: 14,
    right: 14,
    bottom: 14,
    height: 52,
    borderRadius: 18,
    backgroundColor: "rgba(246,243,236,0.22)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  appIcon: { width: 30, height: 30, borderRadius: 9, backgroundColor: "rgba(246,243,236,0.5)" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 20 },
  thumb: { borderRadius: 14, borderWidth: 2, overflow: "hidden" },
  check: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
});
