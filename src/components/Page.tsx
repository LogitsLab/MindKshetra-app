/**
 * Design v3 page scaffolding (claude/design-v3-handoff.md §3–4).
 *
 * - `TopBar`: the stack header — a 44px round back (or close) on the left,
 *   the screen's name centred in Sora 600 16, and one 44px action or an
 *   equal spacer on the right.
 * - `Page`: a stack screen. 20px side padding on the 390 reference, the
 *   page atmosphere behind, and bottom padding that keeps content clear of
 *   the Ask Madhav badge (132 without a tab bar) or of a docked action bar.
 * - `PageTitle`: the display heading (Fraunces 30) that opens most pages.
 */
import React, { type ReactNode } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useRouter, type Href } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { IconButton } from "@/components/ui";
import { YouActions } from "@/components/ScreenHeader";
import { useYou } from "@/hooks/useYou";
import { KeyboardFormScroll } from "@/components/KeyboardForm";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { spacing } from "@/theme/tokens";

type TopBarProps = {
  title?: string;
  /** "back" (chevron) or "close" (×). Off for screens that own their exit. */
  leading?: "back" | "close" | "none";
  /** Where the leading control goes when there is no history. */
  fallback?: Href;
  onLeading?: () => void;
  /** One or two 44px actions on the right. */
  actions?: ReactNode;
  /** Over a painting: veiled discs and ivory text. */
  onMedia?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function TopBar({
  title,
  leading = "back",
  fallback = "/(tabs)/home",
  onLeading,
  actions,
  onMedia,
  style,
}: TopBarProps) {
  const router = useRouter();
  const { colors } = useTheme();
  const { lang } = useLanguage();
  const hi = lang === "hi";
  const go = () => {
    if (onLeading) return onLeading();
    if (router.canGoBack()) router.back();
    else router.replace(fallback);
  };
  return (
    <View style={[styles.bar, style]}>
      {leading === "none" ? (
        <View style={styles.spacer} />
      ) : (
        <IconButton
          testID="nav-back"
          icon={leading === "close" ? "close" : "chevronLeft"}
          label={
            leading === "close" ? (hi ? "बंद करें" : "Close") : hi ? "वापस" : "Back"
          }
          onMedia={onMedia}
          onPress={go}
        />
      )}
      <Text
        numberOfLines={1}
        accessibilityRole="header"
        style={[
          styles.barTitle,
          { color: onMedia ? colors.onMedia : colors.text, lineHeight: hi ? 28 : 22 },
        ]}
      >
        {title ?? ""}
      </Text>
      {actions ? <View style={styles.actions}>{actions}</View> : <View style={styles.spacer} />}
    </View>
  );
}

type PageProps = {
  children: ReactNode;
  title?: string;
  leading?: TopBarProps["leading"];
  fallback?: Href;
  onLeading?: () => void;
  actions?: ReactNode;
  /** A docked action bar at the foot (the badge steps aside for it). */
  footer?: ReactNode;
  /** Ask Madhav floats over this page: keep 132 clear at the foot. */
  badge?: boolean;
  /** Forms: the keyboard-aware scroll keeps the focused field in view. */
  keyboard?: boolean;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
  atmosphere?: "default" | "strong" | "soft" | "none";
  /** Replaces the top bar entirely (painting heroes draw their own). */
  header?: ReactNode;
};

export function Page({
  children,
  title,
  leading = "back",
  fallback,
  onLeading,
  actions,
  footer,
  badge = false,
  keyboard = false,
  scroll = true,
  refreshing,
  onRefresh,
  contentStyle,
  testID,
  atmosphere = "default",
  header,
}: PageProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const bottom = footer
    ? 128 + insets.bottom
    : badge
      ? spacing.contentBottomNoTabs
      : Math.max(48, insets.bottom + 32);
  const top = header ?? (
    <TopBar
      title={title}
      leading={leading}
      fallback={fallback}
      onLeading={onLeading}
      actions={actions}
    />
  );
  const padStyle = [{ paddingHorizontal: spacing.page, paddingTop: 8, paddingBottom: bottom }, contentStyle];
  const refresh =
    onRefresh != null ? (
      <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} tintColor={colors.brass} />
    ) : undefined;

  return (
    <Screen testID={testID} padded={false} edges={["top", "left", "right"]} atmosphere={atmosphere}>
      {scroll ? (
        keyboard ? (
          <KeyboardFormScroll contentContainerStyle={padStyle} showsVerticalScrollIndicator={false}>
            {top}
            {children}
          </KeyboardFormScroll>
        ) : (
          <ScrollView
            contentContainerStyle={padStyle}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            refreshControl={refresh}
          >
            {top}
            {children}
          </ScrollView>
        )
      ) : (
        <View style={[{ flex: 1 }, padStyle]}>
          {top}
          {children}
        </View>
      )}
      {footer ? <DockedBar>{footer}</DockedBar> : null}
    </Screen>
  );
}

type TabPageProps = {
  title: string;
  subtitle?: string;
  children: ReactNode;
  testID?: string;
  refreshing?: boolean;
  onRefresh?: () => void;
  atmosphere?: "default" | "strong" | "soft" | "none";
};

/**
 * A tab root: the display title and a muted line, the flute switch and You at
 * top right, and room at the foot for the tab bar and the Ask Madhav badge
 * (204 over a 90-high bar).
 */
export function TabPage({ title, subtitle, children, testID, refreshing, onRefresh, atmosphere }: TabPageProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { initial } = useYou();
  const bottom = Math.max(spacing.contentBottom - 34 + insets.bottom, 170);
  return (
    <Screen testID={testID} padded={false} edges={["top", "left", "right"]} atmosphere={atmosphere}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: spacing.page, paddingTop: 12, paddingBottom: bottom }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          onRefresh ? (
            <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} tintColor={colors.brass} />
          ) : undefined
        }
      >
        <View style={styles.tabHead}>
          <View style={{ flex: 1 }}>
            <Text variant="display" accessibilityRole="header">
              {title}
            </Text>
            {subtitle ? (
              <Text variant="muted" style={{ marginTop: 4 }}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          <YouActions initial={initial} />
        </View>
        {children}
      </ScrollView>
    </Screen>
  );
}

/**
 * A page's own action bar, docked at the foot over a fade into the page
 * ground (the Ask Madhav badge steps aside wherever one is docked).
 */
export function DockedBar({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { colors, mode } = useTheme();
  const ground = colors.void;
  const clear = mode === "dark" ? "rgba(7,9,15,0)" : "rgba(245,240,230,0)";
  const solid = mode === "dark" ? "rgba(7,9,15,0.96)" : "rgba(245,240,230,0.96)";
  return (
    <View pointerEvents="box-none" style={[styles.docked, { paddingBottom: Math.max(insets.bottom, 12) + 10 }]}>
      <LinearGradient
        pointerEvents="none"
        colors={[clear, solid, ground]}
        locations={[0, 0.28, 1]}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </View>
  );
}

/** The display heading that opens a page (Fraunces 30; Hindi 30/44). */
export function PageTitle({
  children,
  subtitle,
  style,
}: {
  children: ReactNode;
  subtitle?: string;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ marginTop: 20 }, style]}>
      <Text variant="display" accessibilityRole="header">
        {children}
      </Text>
      {subtitle ? (
        <Text variant="soft" style={{ marginTop: 6 }}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    marginTop: 4,
  },
  barTitle: {
    flex: 1,
    textAlign: "center",
    paddingHorizontal: 4,
    fontFamily: "Sora_600SemiBold",
    fontSize: 16,
  },
  spacer: { width: 44, height: 44 },
  tabHead: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 20 },
  actions: { flexDirection: "row", alignItems: "center", gap: 8, minWidth: 44, justifyContent: "flex-end" },
  docked: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.page,
    paddingTop: 24,
    gap: 8,
  },
});
