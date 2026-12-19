import React, { useCallback, useEffect, useState } from "react";
import {
  ImageBackground,
  Modal,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Text } from "@/components/Text";
import { useLanguage } from "@/context/LanguageContext";
import { BRAND_INVOCATION, BRAND_INVOCATION_GLOSS } from "@/components/BrandWordmark";
import { useTr } from "@/hooks/useYou";
import { setGuruSeen } from "@/storage/local";
import { images } from "@/theme/assets";
import { spacing } from "@/theme/tokens";
import { GURU_SLIDES, GURU_SLIDE_COUNT, clampSlide } from "@/data/guruStory";

/**
 * The four slides, full screen over the painting.
 *
 * Every colour here is fixed rather than taken from the theme. The slides sit
 * on a dark photograph in both themes, so theme text colours turned nearly
 * black on it in light mode and the titles disappeared. On-media colours are
 * the design's answer for type over artwork, and they do not flip.
 *
 * Type comes from Text's variants rather than explicit sizes: that is what
 * carries the reader's text-size setting, the 13px floor, and the taller
 * Hindi line heights. Devanagari is never letter-spaced, and the invocation
 * is Sanskrit in both languages, so it uses the sanskritHero variant (Noto
 * Serif Devanagari) rather than display, which is Fraunces and has no
 * Devanagari glyphs at all.
 *
 * Tap-to-advance only, no timer. An auto-advancing story is right for content
 * people flick past; this is four paragraphs about a person, and taking it
 * away mid-sentence would be the wrong manners. It also means nothing moves
 * for someone with reduce-motion on.
 */
const ON_MEDIA = "#f6f3ec";
const ON_MEDIA_SOFT = "rgba(246,243,236,0.86)";
const ON_MEDIA_MUTED = "rgba(246,243,236,0.68)";
const ON_MEDIA_BRASS = "#e2c45a";
const ON_MEDIA_PIP = "rgba(246,243,236,0.26)";
/** Brass stays brass over artwork, and its label stays dark, in both themes. */
const BRASS = "#c9a227";
const ON_BRASS = "#07090f";

export function GuruStory({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useLanguage();
  const tr = useTr();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(0);

  // A reopened story starts at the beginning rather than where it was left.
  useEffect(() => {
    if (visible) setI(0);
  }, [visible]);

  const go = useCallback((next: number) => {
    const n = clampSlide(next);
    setI(n);
    if (n === GURU_SLIDE_COUNT - 1) void setGuruSeen();
  }, []);

  const slide = GURU_SLIDES[i];
  const last = i === GURU_SLIDE_COUNT - 1;

  const openPage = () => {
    onClose();
    router.push("/guru");
  };

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      {/* Dark artwork behind: the status bar icons have to be light in both
          themes, or they vanish against the painting. */}
      {visible ? <StatusBar barStyle="light-content" /> : null}
      <ImageBackground source={images.guruSlides} style={styles.fill} resizeMode="cover">
        <LinearGradient
          colors={[
            "rgba(7,9,15,0.60)",
            "rgba(7,9,15,0.18)",
            "rgba(7,9,15,0.84)",
            "rgba(7,9,15,0.98)",
          ]}
          locations={[0, 0.24, 0.56, 1]}
          style={StyleSheet.absoluteFill}
        />

        {/* Tap zones sit under the text, so the link on the last slide wins. */}
        <Pressable
          testID="guru-prev"
          style={[styles.zone, { left: 0, width: width * 0.32 }]}
          onPress={() => go(i - 1)}
          accessibilityRole="button"
          accessibilityLabel={t("guruPrevious")}
        />
        <Pressable
          testID="guru-next"
          style={[styles.zone, { right: 0, width: width * 0.68 }]}
          onPress={() => (last ? onClose() : go(i + 1))}
          accessibilityRole="button"
          accessibilityLabel={last ? t("guruClose") : t("guruNext")}
        />



        {/* A long Hindi slide at Large text can outrun a short screen, and
            Android is not locked to portrait, so the copy scrolls. */}
        {/* box-none: the scroll view itself takes no touches, so a tap on
            empty screen reaches the zones beneath. Its content still pans,
            and a tap on the copy advances via the Pressable below. */}
        <ScrollView
          style={[styles.scroll, { marginTop: insets.top + 64 }]}
          contentContainerStyle={[
            styles.scrollBody,
            { paddingBottom: insets.bottom + spacing.xl },
          ]}
          showsVerticalScrollIndicator={false}
          pointerEvents="box-none"
        >
          {/* Advances on tap for sighted readers, but it is not a control:
              labelled as one it became a single Next button that swallowed
              the slide text and the "His story" link beneath it. The zones
              either side are the labelled controls. */}
          <Pressable
            style={styles.body}
            onPress={() => (last ? onClose() : go(i + 1))}
            accessible={false}
            importantForAccessibility="no"
          >
            {slide.mantra ? (
              <>
                <Text
                  variant="sanskritHero"
                  color={ON_MEDIA_BRASS}
                  accessibilityLanguage="sa"
                >
                  {BRAND_INVOCATION}
                </Text>
                <Text variant="soft" color={ON_MEDIA_SOFT} style={styles.gap}>
                  {tr(BRAND_INVOCATION_GLOSS.en, BRAND_INVOCATION_GLOSS.hi)}
                </Text>
                <Text variant="display" color={ON_MEDIA}>
                  {tr("Om Swami", "ओम स्वामी")}
                </Text>
              </>
            ) : (
              <>
                <Text
                  variant="display"
                  color={slide.closing ? ON_MEDIA_BRASS : ON_MEDIA}
                >
                  {t(slide.titleKey!)}
                </Text>
                <Text variant="body" color={ON_MEDIA_SOFT} style={styles.gap}>
                  {t(slide.bodyKey!)}
                </Text>
              </>
            )}

            {slide.closing ? (
              <>
                <Pressable
                  testID="guru-cta"
                  onPress={openPage}
                  accessibilityRole="button"
                  style={styles.cta}
                >
                  <Text variant="label" color={ON_BRASS}>
                    {t("guruSlide4Cta")} →
                  </Text>
                </Pressable>
                <Text variant="muted" color={ON_MEDIA_MUTED} style={styles.gap}>
                  {tr(
                    "MindKshetra is not affiliated with Om Swami or his ashram, and nothing here is published on their behalf. This page is one person's thanks.",
                    "MindKshetra का ओम स्वामी या उनके आश्रम से कोई संबंध नहीं है, और यहाँ कुछ भी उनकी ओर से प्रकाशित नहीं है। यह पृष्ठ एक व्यक्तिगत आभार है।"
                  )}
                </Text>
              </>
            ) : null}
          </Pressable>
        </ScrollView>

        <View style={[styles.pips, { top: insets.top + spacing.sm }]} pointerEvents="none">
          {GURU_SLIDES.map((s, n) => (
            <View
              key={s.id}
              style={[styles.pip, { backgroundColor: n <= i ? ON_MEDIA_BRASS : ON_MEDIA_PIP }]}
            />
          ))}
        </View>
        <Pressable
          testID="guru-close"
          onPress={onClose}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t("guruClose")}
          style={[styles.close, { top: insets.top + spacing.lg }]}
        >
          <Text style={styles.closeGlyph} color={ON_MEDIA_SOFT}>
            ×
          </Text>
        </Pressable>
      </ImageBackground>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  zone: { position: "absolute", top: 0, bottom: 0 },
  pips: { position: "absolute", left: 16, right: 16, flexDirection: "row", gap: 4 },
  pip: { flex: 1, height: 3, borderRadius: 2 },
  close: {
    position: "absolute",
    right: 12,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  closeGlyph: { fontSize: 24, lineHeight: 28 },
  scroll: { flex: 1 },
  // The copy sits at the foot of the screen until it is too tall to, and then
  // it scrolls from the top instead of being clipped.
  scrollBody: { flexGrow: 1, justifyContent: "flex-end", paddingHorizontal: 22 },
  body: {},
  gap: { marginTop: spacing.sm },
  cta: {
    marginTop: spacing.md,
    alignSelf: "flex-start",
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: BRASS,
  },
});
