import React, { useState } from "react";
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/Text";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useTr } from "@/hooks/useYou";
import { useWalkthroughDone } from "@/hooks/useWalkthroughDone";
import { spacing } from "@/theme/tokens";

/** Mirrors (tabs)/_layout: five equal tabs inside 4px of side padding. */
const TAB_COUNT = 5;
const TAB_SIDE_PADDING = 4;

type Step = {
  /** Index into the tab row, left to right. */
  tab: number;
  en: { title: string; body: string };
  hi: { title: string; body: string };
};

/**
 * The five tabs, in the order they sit on screen. Copy is authored in both
 * languages and only one is shown, the same as everywhere else in the app.
 */
const STEPS: Step[] = [
  {
    tab: 0,
    en: {
      title: "Today",
      body: "Your day starts here. The verse, how your mind is, one practice. Lost for what to do? Come back to Today.",
    },
    hi: {
      title: "आज",
      body: "आपका दिन यहाँ से। श्लोक, आपका मन, एक अभ्यास। समझ न आए तो आज पर लौट आएँ।",
    },
  },
  {
    tab: 1,
    en: {
      title: "Gita",
      body: "All 701 verses across 18 chapters. Read straight through, or jump to what matches how you feel.",
    },
    hi: {
      title: "गीता",
      body: "18 अध्यायों में सभी 701 श्लोक। क्रम से पढ़ें, या जो मन में है उसके अनुसार चुनें।",
    },
  },
  {
    tab: 2,
    en: {
      title: "Madhav",
      body: "Ask anything, in either language. Every answer names the verse it came from, so you can read the source yourself.",
    },
    hi: {
      title: "माधव",
      body: "किसी भी भाषा में कुछ भी पूछें। हर उत्तर उस श्लोक का नाम देता है जिससे वह आया, मूल आप स्वयं पढ़ सकते हैं।",
    },
  },
  {
    tab: 3,
    en: {
      title: "Practice",
      body: "Japa, meditation and pranayama. Finish one and it marks your day. Your streak builds here, quietly.",
    },
    hi: {
      title: "अभ्यास",
      body: "जप, ध्यान और प्राणायाम। एक पूरा करें और आपका दिन अंकित हो जाता है। निरंतरता यहीं बनती है।",
    },
  },
  {
    tab: 4,
    en: {
      title: "Jyotish",
      body: "Your chart and the day's panchang, read through the Gita. Informational only, never medical or financial advice.",
    },
    hi: {
      title: "ज्योतिष",
      body: "आपकी कुंडली और आज का पंचांग, गीता की दृष्टि से। केवल जानकारी के लिए, चिकित्सा या वित्तीय सलाह नहीं।",
    },
  },
];

/**
 * First-run walkthrough: five coach marks over the tab bar, then done.
 *
 * Never a blocker. Skip is one tap and always reachable, and the scrim is
 * deliberately not dismiss-on-tap, which loses people mid-sentence. Reduce
 * Motion is respected by having no entrance animation at all: the card is
 * simply there, and swaps instantly between steps.
 */
export function WalkthroughOverlay() {
  const { show, markSeen } = useWalkthroughDone();
  const [step, setStep] = useState(0);
  const { colors } = useTheme();
  const tr = useTr();
  const { lang } = useLanguage();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  if (!show) return null;

  const current = STEPS[step];
  if (!current) return null;
  const copy = lang === "hi" ? current.hi : current.en;
  const last = step === STEPS.length - 1;

  const bottomInset = Math.max(
    insets.bottom,
    Platform.OS === "android" ? 12 : Platform.OS === "web" ? 14 : 0
  );
  const tabBarHeight = spacing.tabBar + bottomInset;
  const tabWidth = (width - TAB_SIDE_PADDING * 2) / TAB_COUNT;
  const ringLeft = TAB_SIDE_PADDING + current.tab * tabWidth;
  const caretLeft = ringLeft + tabWidth / 2 - 7;

  const finish = () => {
    markSeen();
    AccessibilityInfo.announceForAccessibility?.(
      tr("Tour finished", "झलक पूरी हुई")
    );
  };

  return (
    <View style={StyleSheet.absoluteFill} testID="walkthrough">
      {/* Dims the content, leaves the tab row readable underneath. Swallows
          taps on purpose: Skip is the way out, not a stray tap. */}
      <Pressable
        accessible={false}
        style={[styles.scrim, { bottom: tabBarHeight }]}
        onPress={() => undefined}
      />

      <View
        pointerEvents="none"
        style={[
          styles.ring,
          {
            left: ringLeft,
            bottom: bottomInset + 3,
            width: tabWidth,
            borderColor: colors.brassOutline,
            backgroundColor: colors.brassTint,
          },
        ]}
      />

      <View
        pointerEvents="none"
        style={[
          styles.caret,
          { left: caretLeft, bottom: tabBarHeight + 27, backgroundColor: colors.sheet, borderColor: colors.brassOutline },
        ]}
      />

      <View
        style={[
          styles.card,
          { bottom: tabBarHeight + 34, backgroundColor: colors.sheet, borderColor: colors.brassOutline },
        ]}
        accessibilityViewIsModal
      >
        <View style={styles.progressRow}>
          <View style={styles.dots}>
            {STEPS.map((s, i) => (
              <View
                key={s.tab}
                style={[
                  styles.dot,
                  { backgroundColor: i === step ? colors.brass : colors.line },
                ]}
              />
            ))}
          </View>
          <Text variant="muted">
            {tr(`${step + 1} of ${STEPS.length}`, `${STEPS.length} में से ${step + 1}`)}
          </Text>
        </View>

        <Text variant="title" accessibilityRole="header" style={{ marginTop: 12 }}>
          {copy.title}
        </Text>
        <Text variant="soft" style={{ marginTop: 10 }}>
          {copy.body}
        </Text>

        <View style={styles.actions}>
          <Pressable
            testID="walkthrough-skip"
            accessibilityRole="button"
            hitSlop={8}
            onPress={finish}
            style={styles.skip}
          >
            <Text variant="muted">{tr("Skip tour", "छोड़ें")}</Text>
          </Pressable>
          <Pressable
            testID="walkthrough-next"
            accessibilityRole="button"
            onPress={() => (last ? finish() : setStep((s) => s + 1))}
            style={({ pressed }) => [
              styles.next,
              { backgroundColor: colors.brass, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <Text style={[styles.nextLabel, { color: colors.onBrass }]}>
              {last ? tr("Finish", "पूरा") : tr("Next", "आगे")}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    backgroundColor: "rgba(3,5,8,0.80)",
  },
  ring: {
    position: "absolute",
    height: spacing.tabBar - 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  caret: {
    position: "absolute",
    width: 14,
    height: 14,
    transform: [{ rotate: "45deg" }],
    borderRightWidth: 1,
    borderBottomWidth: 1,
  },
  card: {
    position: "absolute",
    left: spacing.md,
    right: spacing.md,
    padding: spacing.lg - 4,
    borderRadius: 20,
    borderWidth: 1,
  },
  progressRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dots: { flexDirection: "row", gap: 5 },
  dot: { width: 16, height: 3, borderRadius: 2 },
  actions: {
    marginTop: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  skip: { minHeight: 44, justifyContent: "center", paddingRight: 8 },
  next: {
    minHeight: 44,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  nextLabel: { fontFamily: "Sora_600SemiBold", fontSize: 14 },
});
