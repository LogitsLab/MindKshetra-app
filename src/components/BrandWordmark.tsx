import React from "react";
import { StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { Text } from "@/components/Text";
import { useTheme } from "@/context/ThemeContext";
import { spacing } from "@/theme/tokens";

export const BRAND_NAME = "MindKshetra";
export const BRAND_CREDIT = "by LogitsLab";
/**
 * Gurū-vandanā under the boot lockup. Devanagari: never uppercased and never
 * letter-spaced (it breaks conjunct ligatures), so it must not reuse the
 * `eyebrow` text variant. The website imports the same pair.
 */
export const BRAND_INVOCATION = "ॐ गुरुवे नमः";
export const BRAND_INVOCATION_GLOSS = {
  en: "I bow to my Guru.",
  hi: "मैं अपने गुरु को प्रणाम करता हूँ।",
} as const;

type CreditProps = {
  tone?: "brass" | "muted";
  style?: StyleProp<TextStyle>;
};

/** Small studio credit — shown with the product name on every screen. */
export function BrandCredit({ tone = "muted", style }: CreditProps) {
  const { colors } = useTheme();
  return (
    <Text
      style={[styles.credit, style]}
      color={tone === "brass" ? colors.brassSoft : colors.textMuted}
    >
      {BRAND_CREDIT}
    </Text>
  );
}

type NavProps = {
  /** Extra nodes after the name stack (e.g. streak). */
  trailing?: React.ReactNode;
  /** Studio credit under the name — on by default. */
  showCredit?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * Header lockup: name (+ optional studio credit).
 */
export function BrandNavLabel({
  trailing,
  showCredit = true,
  style,
}: NavProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.navWrap, style]}>
      <View style={[styles.navStack, !showCredit && styles.navStackFlat]}>
        <Text variant="muted" color={colors.textSoft} style={styles.navName}>
          {BRAND_NAME}
        </Text>
        {showCredit ? (
          <BrandCredit tone="muted" style={styles.navCredit} />
        ) : null}
      </View>
      {trailing}
    </View>
  );
}

type HeroProps = {
  fontSize?: number;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  nameStyle?: StyleProp<TextStyle>;
};

/** Home / page hero — product name only (no studio credit). */
export function BrandHeroTitle({
  fontSize = 40,
  accessibilityLabel = BRAND_NAME,
  style,
  nameStyle,
}: HeroProps) {
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={accessibilityLabel}
      style={style}
    >
      <Text
        variant="display"
        style={[{ fontSize, lineHeight: fontSize + 4 }, nameStyle]}
      >
        {BRAND_NAME}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  credit: {
    fontFamily: "Sora_400Regular",
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.35,
  },
  navWrap: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: spacing.xs,
    flexShrink: 1,
  },
  navStack: {
    flexDirection: "column",
    alignItems: "flex-start",
    justifyContent: "center",
    flexShrink: 1,
  },
  navStackFlat: {
    alignItems: "flex-start",
  },
  navName: {
    lineHeight: 18,
    fontFamily: "Sora_600SemiBold",
    fontSize: 13,
  },
  navCredit: {
    marginTop: 1,
    fontSize: 13,
    lineHeight: 16,
    letterSpacing: 0.2,
  },
});
