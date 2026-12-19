import React, { useState } from "react";
import { Image, Linking, Pressable, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Page } from "@/components/Page";
import { Text } from "@/components/Text";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { GuruStory } from "@/components/GuruStory";
import { OM_SWAMI_URL } from "@/data/guruStory";
import { images } from "@/theme/assets";
import { spacing } from "@/theme/tokens";

/**
 * /guru — where "His story" from the last slide lands.
 *
 * Deliberately short and link-out. This is a dedication by the person who
 * built MindKshetra, and the honest thing for it to do is say so, say why,
 * and then send people to his own writing rather than keeping them here. No
 * sign-up, no donation ask, nothing to tap but a way out.
 */
export default function GuruScreen() {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const [storyOpen, setStoryOpen] = useState(false);

  return (
    <Page title={t("guruPageTitle")} fallback="/(tabs)/home">
      <View style={styles.hero}>
        <Image source={images.guruPainting} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <LinearGradient
          colors={["rgba(7,9,15,0.45)", "rgba(7,9,15,0.10)", "rgba(7,9,15,0.88)"]}
          locations={[0, 0.3, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.heroCopy}>
          <Text variant="display" color={colors.brassSoft} style={styles.mantra}>
            {t("guruSlide1Mantra")}
          </Text>
          <Text variant="display" style={styles.heroName}>
            {t("guruSlide1Name")}
          </Text>
        </View>
      </View>

      <Text style={styles.lede}>{t("guruPageLede")}</Text>

      <Text variant="title" style={styles.h2}>
        {t("guruPageWhyTitle")}
      </Text>
      <Text style={styles.body}>{t("guruPageWhyBody")}</Text>

      <Text variant="title" style={styles.h2}>
        {t("guruPageReadTitle")}
      </Text>
      <Text style={styles.body}>{t("guruPageReadBody")}</Text>

      <Pressable
        testID="guru-outlink"
        onPress={() => void Linking.openURL(OM_SWAMI_URL)}
        accessibilityRole="link"
        style={[styles.cta, { backgroundColor: colors.brass }]}
      >
        <Text style={[styles.ctaText, { color: colors.void }]}>{t("guruPageReadLink")} ↗</Text>
      </Pressable>

      <Pressable
        testID="guru-replay"
        onPress={() => setStoryOpen(true)}
        accessibilityRole="button"
        style={styles.replay}
      >
        <Text style={[styles.replayText, { color: colors.brassSoft }]}>
          {t("guruPageBackToSlides")}
        </Text>
      </Pressable>

      <Text style={[styles.fine, { color: colors.textMuted }]}>{t("guruDisclaimer")}</Text>

      <GuruStory visible={storyOpen} onClose={() => setStoryOpen(false)} />
    </Page>
  );
}

const styles = StyleSheet.create({
  hero: {
    height: 280,
    marginHorizontal: -spacing.lg,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  heroCopy: { padding: spacing.lg },
  mantra: { fontSize: 26, lineHeight: 44 },
  heroName: { fontSize: 32, lineHeight: 41, color: "#f6f3ec" },
  lede: { marginTop: spacing.lg, fontSize: 15, lineHeight: 25 },
  h2: { marginTop: spacing.xl },
  body: { marginTop: spacing.sm, fontSize: 15, lineHeight: 25 },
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
  replay: { marginTop: spacing.xl, minHeight: 44, justifyContent: "center" },
  replayText: { fontSize: 14, fontWeight: "600", textDecorationLine: "underline" },
  fine: { marginTop: spacing.xl, fontSize: 12, lineHeight: 19 },
});
