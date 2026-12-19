import React, { useCallback, useEffect, useState } from "react";
import {
  ImageBackground,
  Modal,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Text } from "@/components/Text";
import { useLanguage } from "@/context/LanguageContext";
import { BRAND_INVOCATION, BRAND_INVOCATION_GLOSS } from "@/components/BrandWordmark";
import { useTr } from "@/hooks/useYou";
import { useTheme } from "@/context/ThemeContext";
import { setGuruSeen } from "@/storage/local";
import { images } from "@/theme/assets";
import { spacing } from "@/theme/tokens";
import { GURU_SLIDES, GURU_SLIDE_COUNT, clampSlide } from "@/data/guruStory";

/**
 * The four slides, full screen.
 *
 * Tap-to-advance only, no timer. An auto-advancing story is right for content
 * people flick past; this is four paragraphs about a person, and taking it
 * away mid-sentence would be the wrong manners. It also means nothing moves
 * for someone with reduce-motion on.
 *
 * Reaching the last slide marks the story seen, which clears the dot on the
 * button. Leaving early does not: the invitation stands until it is taken.
 */
export function GuruStory({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useLanguage();
  const tr = useTr();
  const { colors } = useTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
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

        <View style={styles.pips} pointerEvents="none">
          {GURU_SLIDES.map((s, n) => (
            <View
              key={s.id}
              style={[
                styles.pip,
                { backgroundColor: n <= i ? colors.brassSoft : "rgba(246,243,236,0.26)" },
              ]}
            />
          ))}
        </View>

        <Pressable
          testID="guru-close"
          onPress={onClose}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t("guruClose")}
          style={styles.close}
        >
          <Text style={{ fontSize: 24, color: "rgba(246,243,236,0.82)" }}>×</Text>
        </Pressable>

        <View style={styles.body} pointerEvents="box-none">
          {slide.mantra ? (
            <>
              <Text variant="display" color={colors.brassSoft} style={styles.mantra}>
                {BRAND_INVOCATION}
              </Text>
              <Text style={styles.gloss}>{tr(BRAND_INVOCATION_GLOSS.en, BRAND_INVOCATION_GLOSS.hi)}</Text>
              <Text variant="display" style={styles.name}>
                {tr("Om Swami", "ओम स्वामी")}
              </Text>
            </>
          ) : (
            <>
              <Text
                variant="display"
                color={slide.closing ? colors.brassSoft : undefined}
                style={slide.closing ? styles.closing : styles.title}
              >
                {t(slide.titleKey!)}
              </Text>
              <Text style={styles.text}>{t(slide.bodyKey!)}</Text>
            </>
          )}

          {slide.closing ? (
            <>
              <Pressable
                testID="guru-cta"
                onPress={openPage}
                accessibilityRole="button"
                style={[styles.cta, { backgroundColor: colors.brass }]}
              >
                <Text style={[styles.ctaText, { color: colors.void }]}>
                  {t("guruSlide4Cta")} →
                </Text>
              </Pressable>
              <Text style={styles.fine}>
                {tr(
                  "MindKshetra is not affiliated with Om Swami or his ashram, and nothing here is published on their behalf. This page is one person's thanks.",
                  "MindKshetra का ओम स्वामी या उनके आश्रम से कोई संबंध नहीं है, और यहाँ कुछ भी उनकी ओर से प्रकाशित नहीं है। यह पृष्ठ एक व्यक्तिगत आभार है।"
                )}
              </Text>
            </>
          ) : null}
        </View>
      </ImageBackground>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  zone: { position: "absolute", top: 0, bottom: 0 },
  pips: {
    position: "absolute",
    left: 16,
    right: 16,
    top: 56,
    flexDirection: "row",
    gap: 4,
  },
  pip: { flex: 1, height: 3, borderRadius: 2 },
  close: { position: "absolute", right: 12, top: 72, width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  body: { position: "absolute", left: 22, right: 22, bottom: 40 },
  mantra: { fontSize: 29, lineHeight: 48 },
  gloss: { marginTop: 3, fontSize: 14, lineHeight: 22, color: "rgba(246,243,236,0.80)" },
  name: { fontSize: 34, lineHeight: 43 },
  title: { fontSize: 25, lineHeight: 34 },
  closing: { fontSize: 40, lineHeight: 52 },
  text: { marginTop: 9, fontSize: 14, lineHeight: 22, color: "rgba(246,243,236,0.86)" },
  cta: {
    marginTop: spacing.md,
    alignSelf: "flex-start",
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: { fontSize: 14, fontWeight: "600" },
  fine: { marginTop: 12, fontSize: 11, lineHeight: 17, color: "rgba(246,243,236,0.60)" },
});
