import React from "react";
import { Image, Linking, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { Page } from "@/components/Page";
import { Text } from "@/components/Text";
import { Group, IconButton, Note, Row } from "@/components/ui";
import {
  BRAND_INVOCATION,
  BRAND_INVOCATION_GLOSS,
} from "@/components/BrandWordmark";
import { useTheme } from "@/context/ThemeContext";
import { useTr } from "@/hooks/useYou";
import { images } from "@/theme/assets";
import { spacing } from "@/theme/tokens";

const OS_ME = "https://os.me";
/** 3:2, the painting's own ratio: a taller crop loses the fire. */
const HERO_RATIO = 3 / 2;

/**
 * /guru — gratitude, not a profile. The dedication comes first and the
 * biography serves it, so the page opens with the bow rather than arriving
 * at it. Reached from Help and about; nothing links here automatically.
 *
 * One language at a time (useTr), like the rest of the app. The invocation
 * is Sanskrit and shows in both, with its meaning under it in the reader's
 * language. Devanagari is never uppercased or letter-spaced.
 */
export default function GuruScreen() {
  const tr = useTr();
  const router = useRouter();
  const { colors } = useTheme();

  const hero = (
    <View style={styles.hero}>
      <Image source={images.guruPortrait} style={styles.heroImage} resizeMode="cover" accessibilityIgnoresInvertColors />
      <LinearGradient
        colors={["rgba(7,9,15,0.55)", "rgba(7,9,15,0)", "rgba(7,9,15,0.55)", "#07090f"]}
        locations={[0, 0.32, 0.72, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.heroBack}>
        <IconButton
          testID="nav-back"
          icon="chevronLeft"
          onMedia
          label={tr("Back", "वापस")}
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/support?view=about"))}
        />
      </View>
      <View style={styles.heroCaption} pointerEvents="none">
        <Text accessibilityLanguage="sa" style={styles.invocation}>
          {BRAND_INVOCATION}
        </Text>
        <Text style={styles.gloss}>{tr(BRAND_INVOCATION_GLOSS.en, BRAND_INVOCATION_GLOSS.hi)}</Text>
      </View>
    </View>
  );

  return (
    <Page testID="screen-guru" header={hero} atmosphere="none" badge>
      <Text variant="display" accessibilityRole="header" style={{ marginTop: 4 }}>
        {tr("Om Swami", "ओम स्वामी")}
      </Text>

      <View style={[styles.dedication, { borderColor: colors.brassOutline, backgroundColor: colors.brassTint }]}>
        <Text variant="soft">
          {tr(
            "MindKshetra exists because of Swami ji. The idea of it, and whatever care has gone into it, began in his teaching.",
            "MindKshetra स्वामी जी के कारण है। इसका विचार, और इसमें जो भी श्रद्धा लगी है, उन्हीं की शिक्षा से आरंभ हुई।"
          )}
        </Text>
        <Text variant="soft" style={{ marginTop: 10 }}>
          {tr(
            "He gave away everything he had built and walked into the Himalayas alone. What he found there he has spent the years since giving away too, in books, in talks, in apps that cost nothing to use. He asks for nothing back. That is the measure we hold this work to, and we fall short of it daily.",
            "उन्होंने अपना बनाया हुआ सब कुछ त्याग दिया और अकेले हिमालय चले गए। वहाँ जो पाया, उसे भी वे वर्षों से बाँटते आ रहे हैं, पुस्तकों में, प्रवचनों में, ऐसे ऐप में जिनके लिए कुछ नहीं देना पड़ता। वे बदले में कुछ नहीं माँगते। यही मान हम इस कार्य के लिए रखते हैं, और रोज़ उससे कम पड़ते हैं।"
          )}
        </Text>
        <Text variant="soft" style={{ marginTop: 10 }}>
          {tr(
            "We bow at his lotus feet, and offer MindKshetra there, such as it is.",
            "हम उनके चरण-कमलों में प्रणाम करते हैं, और MindKshetra, जैसा भी है, उन्हीं के श्रीचरणों में अर्पित करते हैं।"
          )}
        </Text>
      </View>
      <Text variant="muted" style={styles.signature}>
        MindKshetra
      </Text>

      <Text variant="soft" style={{ marginTop: 20 }}>
        {tr(
          "Before he was a monk he ran a software company with offices across four countries. In 2010 he gave all of it away, took initiation that March, and went into the Himalayas alone, where he meditated for thirteen months in complete solitude.",
          "संन्यास से पहले वे एक सॉफ़्टवेयर कंपनी चलाते थे, जिसके कार्यालय चार देशों में थे। 2010 में उन्होंने वह सब त्याग दिया, उसी मार्च में दीक्षा ली, और अकेले हिमालय चले गए, जहाँ तेरह महीने पूर्ण एकांत में साधना की।"
        )}
      </Text>
      <Text variant="soft" style={{ marginTop: 12 }}>
        {tr(
          "He has written more than fifteen books since, including a retelling of the Bhagavad Gita, built os.me so that anyone could write, and made the Black Lotus and Sadhana apps. He lives at Sri Badrika Ashram in the Himalayan foothills, beside the Giri Ganga, where each year the ashram gives close to seventy five lakh rupees in scholarships to students across the state, none of it spent on management or on him.",
          "तब से उन्होंने पंद्रह से अधिक पुस्तकें लिखी हैं, जिनमें भगवद्गीता का पुनर्कथन भी है, os.me बनाया ताकि कोई भी लिख सके, और ब्लैक लोटस तथा साधना ऐप बनाए। वे हिमालय की तलहटी में, गिरि गंगा के तट पर, श्री बद्रिका आश्रम में रहते हैं, जहाँ हर वर्ष आश्रम लगभग पचहत्तर लाख रुपये विद्यार्थियों को छात्रवृत्ति में देता है, और उसमें से कुछ भी प्रबंधन या उन पर ख़र्च नहीं होता।"
        )}
      </Text>

      <Group style={{ marginTop: 22 }}>
        <Row
          icon="external"
          title="os.me"
          subtitle={tr("His writing, books and courses", "उनका लेखन, पुस्तकें और पाठ्यक्रम")}
          external
          onPress={() => void Linking.openURL(OS_ME)}
        />
      </Group>

      <Note style={{ marginTop: 18 }}>
        {tr(
          "MindKshetra is not affiliated with Om Swami or his ashram, and nothing here is published on their behalf. This page is one person's thanks.",
          "MindKshetra का ओम स्वामी या उनके आश्रम से कोई संबंध नहीं है, और यहाँ कुछ भी उनकी ओर से प्रकाशित नहीं है। यह पृष्ठ एक व्यक्तिगत आभार है।"
        )}
      </Note>
    </Page>
  );
}

const styles = StyleSheet.create({
  hero: {
    marginHorizontal: -spacing.page,
    marginTop: -8,
    aspectRatio: HERO_RATIO,
    width: undefined,
    position: "relative",
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
  heroBack: {
    position: "absolute",
    left: spacing.md,
    top: spacing.md,
  },
  heroCaption: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 22,
    alignItems: "center",
  },
  /** No letterSpacing and no uppercase: Devanagari conjuncts break. */
  invocation: {
    fontFamily: "NotoSerifDevanagari_500Medium",
    fontSize: 23,
    lineHeight: 38,
    color: "#E2C45A",
    textAlign: "center",
  },
  gloss: {
    marginTop: 2,
    fontSize: 12,
    lineHeight: 18,
    color: "rgba(244,240,230,0.70)",
    textAlign: "center",
  },
  dedication: {
    marginTop: 18,
    padding: spacing.md,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  signature: {
    marginTop: 12,
    textAlign: "right",
  },
});
