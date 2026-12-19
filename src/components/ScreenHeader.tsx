import React from "react";
import { Pressable, StyleSheet, View, type ViewStyle } from "react-native";
import { useRouter } from "expo-router";
import { BrandNavLabel } from "@/components/BrandWordmark";
import { BrandMark } from "@/components/BrandMark";
import { Text } from "@/components/Text";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { Icon } from "@/components/Icon";
import { Avatar } from "@/components/ui";
import { FluteSwitch } from "@/components/FluteSwitch";
import { GuruButton } from "@/components/GuruButton";
import { useYou } from "@/hooks/useYou";
import { spacing } from "@/theme/tokens";

/** Stack `headerRight` lockup — mark + name, once (credit lives on Home/boot). */
export function HeaderBrandRight() {
  return (
    <View style={styles.brandRight}>
      <BrandMark size={16} />
      <BrandNavLabel showCredit={false} />
    </View>
  );
}

/** Back chevron for nested screens without a Stack header. */
export function BackButton({ fallback = "/(tabs)/home" }: { fallback?: string }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useLanguage();

  return (
    <Pressable
      testID="nav-back"
      accessibilityRole="button"
      accessibilityLabel={t("goBack")}
      hitSlop={12}
      onPress={() => {
        if (router.canGoBack()) router.back();
        else router.replace(fallback as never);
      }}
      style={({ pressed }) => [
        styles.back,
        {
          backgroundColor: colors.raised,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <Icon name="chevronLeft" size={20} color={colors.text} />
    </Pressable>
  );
}

/**
 * Top right of every tab root: the background flute's switch, then You
 * (design: Sound › A, App).
 */
export function YouActions({ initial, onMedia = false }: { initial: string; onMedia?: boolean }) {
  const router = useRouter();
  return (
    <View style={styles.you}>
      {/* Three controls: the flute keeps its switch, Om Swami sits beside
          it, and You stays last. A phone has the width for all three -- the
          row is 42px each with 8px between: 142px against a 390pt screen. */}
      <FluteSwitch onMedia={onMedia} />
      <GuruButton onMedia={onMedia} />
      <Avatar testID="you-avatar" initial={initial} onMedia={onMedia} onPress={() => router.push("/profile")} />
    </View>
  );
}

type ScreenHeaderProps = {
  title?: string;
  subtitle?: string;
  /** Show back control (chapter, mood detail, etc.) */
  showBack?: boolean;
  /** Where back goes if history is empty */
  backFallback?: string;
  /** Left slot when not using title (e.g. brand mark) */
  leading?: React.ReactNode;
  /** The wordmark lockup at right (off by default in design v3). */
  showBrand?: boolean;
  /** Tab roots: "You" is the avatar at top right. */
  you?: boolean;
  style?: ViewStyle;
};

/**
 * Shared top chrome: optional back, title/leading, brand credit.
 */
export function ScreenHeader({
  title,
  subtitle,
  showBack = false,
  backFallback,
  leading,
  showBrand = false,
  you = false,
  style,
}: ScreenHeaderProps) {
  const { colors } = useTheme();
  const router = useRouter();
  const { initial } = useYou();

  return (
    <View style={[styles.row, style]}>
      <View style={styles.left}>
        {showBack ? (
          <BackButton fallback={backFallback} />
        ) : leading ? (
          leading
        ) : null}
        {title || subtitle ? (
          <View
            style={[
              styles.copy,
              showBack || leading ? { marginLeft: spacing.sm } : null,
            ]}
          >
            {title ? (
              <Text
                variant={showBack ? "title" : "display"}
                numberOfLines={showBack ? 2 : 1}
                style={showBack ? styles.titleNested : styles.title}
              >
                {title}
              </Text>
            ) : null}
            {subtitle ? (
              <Text
                variant="soft"
                numberOfLines={2}
                style={{ marginTop: 2 }}
                color={colors.textSoft}
              >
                {subtitle}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
      {you ? (
        <YouActions initial={initial} />
      ) : showBrand ? (
        <HeaderBrandRight />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
    minHeight: 44,
  },
  you: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  brandRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flexShrink: 0,
  },
  left: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    minWidth: 0,
  },
  copy: {
    flex: 1,
    minWidth: 0,
  },
  title: {},
  titleNested: {},
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
});
