import React from "react";
import {
  Text as RNText,
  type TextProps as RNTextProps,
  StyleSheet,
} from "react-native";
import { useTextScale } from "@/context/TextScaleContext";
import { useTheme } from "@/context/ThemeContext";
import { useLangOptional } from "@/context/LanguageContext";
import { typeScale } from "@/theme/tokens";

/**
 * Design v3 type. Fraunces for display and headings, Sora for interface and
 * reading, Noto Serif Devanagari for Sanskrit. Hindi gets taller line
 * heights; Devanagari is never uppercased or letter-spaced. 13px is the floor.
 */
type Variant =
  | "display"
  | "title"
  | "section"
  | "head"
  | "body"
  | "soft"
  | "muted"
  | "label"
  | "link"
  | "eyebrow"
  | "sanskrit"
  | "sanskritHero";

type Props = RNTextProps & {
  variant?: Variant;
  color?: string;
};

export function Text({ variant = "body", color, style, ...rest }: Props) {
  const { mode, colors } = useTheme();
  const { multiplier } = useTextScale();
  const lang = useLangOptional();
  const styles = variantStyles(mode, colors, multiplier, lang === "hi");
  return (
    <RNText
      {...rest}
      style={[styles.base, styles[variant], color ? { color } : null, style]}
    />
  );
}

function scale(n: number, m: number) {
  return Math.round(n * m * 10) / 10;
}

// (mode, multiplier, hindi) is a complete cache key: at most 12 sheets.
const styleCache = new Map<string, ReturnType<typeof createVariantStyles>>();

function variantStyles(
  mode: ReturnType<typeof useTheme>["mode"],
  colors: ReturnType<typeof useTheme>["colors"],
  m: number,
  hi: boolean
) {
  const key = `${mode}:${m}:${hi ? "hi" : "en"}`;
  let sheet = styleCache.get(key);
  if (!sheet) {
    sheet = createVariantStyles(colors, m, hi);
    styleCache.set(key, sheet);
  }
  return sheet;
}

function createVariantStyles(
  colors: ReturnType<typeof useTheme>["colors"],
  m: number,
  hi: boolean
) {
  const lh = (k: keyof typeof typeScale) =>
    scale(hi ? typeScale[k].hi : typeScale[k].line, m);
  // 13px is the floor at every text size (handoff §2).
  const fs = (k: keyof typeof typeScale) => Math.max(13, scale(typeScale[k].size, m));
  return StyleSheet.create({
    base: { color: colors.text },
    display: {
      fontFamily: "Fraunces_600SemiBold",
      fontSize: fs("display"),
      lineHeight: lh("display"),
      letterSpacing: hi ? 0 : -0.3,
    },
    title: {
      fontFamily: "Fraunces_600SemiBold",
      fontSize: fs("title"),
      lineHeight: lh("title"),
    },
    section: {
      fontFamily: "Fraunces_600SemiBold",
      fontSize: fs("section"),
      lineHeight: lh("section"),
    },
    head: {
      fontFamily: "Sora_600SemiBold",
      fontSize: fs("subtitle"),
      lineHeight: lh("subtitle"),
    },
    body: {
      fontFamily: "Sora_400Regular",
      fontSize: fs("body"),
      lineHeight: lh("body"),
    },
    soft: {
      fontFamily: "Sora_400Regular",
      fontSize: fs("soft"),
      lineHeight: lh("soft"),
      color: colors.textSoft,
    },
    muted: {
      fontFamily: "Sora_400Regular",
      fontSize: fs("muted"),
      lineHeight: lh("muted"),
      color: colors.textMuted,
    },
    label: {
      fontFamily: "Sora_600SemiBold",
      fontSize: fs("label"),
      lineHeight: lh("label"),
      color: colors.textSoft,
    },
    link: {
      fontFamily: "Sora_600SemiBold",
      fontSize: fs("link"),
      lineHeight: lh("link"),
      color: colors.brassSoft,
    },
    // Sentence case now: no uppercase eyebrows, so English and Hindi share
    // one structure. Kept as an alias of `label` for older call sites.
    eyebrow: {
      fontFamily: "Sora_600SemiBold",
      fontSize: fs("eyebrow"),
      lineHeight: lh("eyebrow"),
      color: colors.textSoft,
    },
    sanskrit: {
      fontFamily: "NotoSerifDevanagari_500Medium",
      fontSize: fs("sanskrit"),
      lineHeight: lh("sanskrit"),
      color: colors.text,
    },
    sanskritHero: {
      fontFamily: "NotoSerifDevanagari_500Medium",
      fontSize: fs("sanskritHero"),
      lineHeight: lh("sanskritHero"),
      color: colors.text,
    },
  });
}
