import React from "react";
import { ActivityIndicator, Image, Platform, StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";
import { Redirect, Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon, type IconName } from "@/components/Icon";
import { Text } from "@/components/Text";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useOnboardingDone } from "@/hooks/useOnboardingDone";
import { images } from "@/theme/assets";
import { useSegments } from "expo-router";
import { WalkthroughOverlay } from "@/components/onboarding/WalkthroughOverlay";
import { spacing } from "@/theme/tokens";

/**
 * Design v3 tab bar: 90 high including the home-indicator area; five tabs —
 * Today · Gita · Madhav · Practice · Jyotish. Active tab: brass-tint pill
 * behind the icon and a brassSoft label. Madhav's icon is his 26px portrait
 * (brass ring when active, desaturated when not). Labels are 13px, the floor.
 */
const TAB_ROW = spacing.tabBar;

function TabGlyph({ name, focused }: { name: IconName; focused: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.pill, focused && { backgroundColor: colors.brassTint }]}>
      <Icon name={name} size={22} color={focused ? colors.brassSoft : colors.textMuted} />
    </View>
  );
}

function MadhavGlyph({ focused }: { focused: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.pill, focused && { backgroundColor: colors.brassTint }]}>
      <View
        style={[
          styles.portraitRing,
          {
            borderColor: focused ? colors.brassSoft : colors.line,
            borderWidth: focused ? 1.5 : 1,
          },
        ]}
      >
        <Image
          source={images.madhavPortrait}
          style={[
            styles.portrait,
            // Desaturated when not active (filter is honoured where the
            // platform supports it; the opacity carries it elsewhere).
            !focused && ({ opacity: 0.82, filter: [{ saturate: 0.55 }] } as object),
          ]}
          resizeMode="cover"
        />
      </View>
    </View>
  );
}

function TabLabel({ label, focused }: { label: string; focused: boolean }) {
  const { colors } = useTheme();
  return (
    <Text
      numberOfLines={1}
      style={{
        fontFamily: "Sora_600SemiBold",
        fontSize: 13,
        lineHeight: 16,
        color: focused ? colors.brassSoft : colors.textMuted,
        marginTop: 3,
      }}
    >
      {label}
    </Text>
  );
}

export default function TabsLayout() {
  const { colors, mode } = useTheme();
  const { lang } = useLanguage();
  const insets = useSafeAreaInsets();
  // Must match index + useOnboardingRouting: signed-in counts as done.
  const { ready, authLoading, done } = useOnboardingDone();
  // Above the early returns: this layout returns a spinner while auth loads
  // and a redirect before onboarding is done, so a hook below them would
  // change the hook count between renders and crash the shell.
  const segments = useSegments();

  if (!ready || authLoading) {
    return (
      <View style={[styles.block, { backgroundColor: colors.void }]}>
        <ActivityIndicator color={colors.brass} />
      </View>
    );
  }

  if (!done) {
    return <Redirect href="/onboarding" />;
  }

  // Absolute tab bars must include the bottom inset or Android system nav
  // (3-button / gesture bar) draws on top of the tabs.
  const bottomInset = Math.max(insets.bottom, Platform.OS === "android" ? 12 : Platform.OS === "web" ? 14 : 0);
  const hi = lang === "hi";
  const onHome = segments[segments.length - 1] === "home";

  const L = {
    today: hi ? "आज" : "Today",
    gita: hi ? "गीता" : "Gita",
    madhav: hi ? "माधव" : "Madhav",
    practice: hi ? "अभ्यास" : "Practice",
    jyotish: hi ? "ज्योतिष" : "Jyotish",
  };

  return (
    <View style={{ flex: 1 }}>
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          position: "absolute",
          backgroundColor: Platform.OS === "ios" ? "transparent" : colors.navBg,
          borderTopColor: colors.hairline,
          borderTopWidth: 1,
          height: TAB_ROW + bottomInset,
          paddingBottom: bottomInset,
          paddingTop: 6,
          paddingHorizontal: 4,
          elevation: 0,
        },
        tabBarBackground:
          Platform.OS === "ios"
            ? () => (
                <View style={StyleSheet.absoluteFill}>
                  <BlurView
                    intensity={mode === "dark" ? 40 : 60}
                    tint={mode === "dark" ? "dark" : "light"}
                    style={StyleSheet.absoluteFill}
                  />
                  <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.navBg }]} />
                </View>
              )
            : undefined,
        tabBarActiveTintColor: colors.brassSoft,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarItemStyle: { paddingTop: 0 },
        tabBarIconStyle: { width: 54, height: 30 },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: L.today,
          tabBarButtonTestID: "tab-home",
          tabBarAccessibilityLabel: L.today,
          tabBarIcon: ({ focused }) => <TabGlyph name="sunrise" focused={focused} />,
          tabBarLabel: ({ focused }) => <TabLabel label={L.today} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="explore/index"
        options={{
          title: L.gita,
          tabBarButtonTestID: "tab-gita",
          tabBarAccessibilityLabel: L.gita,
          tabBarIcon: ({ focused }) => <TabGlyph name="book" focused={focused} />,
          tabBarLabel: ({ focused }) => <TabLabel label={L.gita} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="madhav-tab"
        options={{
          title: L.madhav,
          tabBarButtonTestID: "tab-madhav",
          tabBarAccessibilityLabel: L.madhav,
          tabBarIcon: ({ focused }) => <MadhavGlyph focused={focused} />,
          tabBarLabel: ({ focused }) => <TabLabel label={L.madhav} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="practise"
        options={{
          title: L.practice,
          tabBarButtonTestID: "tab-practise",
          tabBarAccessibilityLabel: L.practice,
          tabBarIcon: ({ focused }) => <TabGlyph name="diya" focused={focused} />,
          tabBarLabel: ({ focused }) => <TabLabel label={L.practice} focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="astrology/index"
        options={{
          title: L.jyotish,
          tabBarButtonTestID: "tab-jyotish",
          tabBarAccessibilityLabel: L.jyotish,
          tabBarIcon: ({ focused }) => <TabGlyph name="moonStar" focused={focused} />,
          tabBarLabel: ({ focused }) => <TabLabel label={L.jyotish} focused={focused} />,
        }}
      />
      {/* Reachable from the tabs, kept off the bar. A chapter and the
          feelings are pages of their own (design v3: no tab bar there; a
          chapter docks "Continue at …"). "You" is the avatar at top right on
          every tab root; paths live under Practice. */}
      <Tabs.Screen name="explore/[chapter]" options={{ href: null, tabBarStyle: { display: "none" } }} />
      <Tabs.Screen name="mood/index" options={{ href: null, tabBarStyle: { display: "none" } }} />
      <Tabs.Screen name="mood/[id]" options={{ href: null, tabBarStyle: { display: "none" } }} />
      <Tabs.Screen name="path" options={{ href: null, tabBarStyle: { display: "none" } }} />
      <Tabs.Screen name="profile" options={{ href: null, tabBarStyle: { display: "none" } }} />
    </Tabs>
    {/* The first run only, and only once they have landed on Today. */}
    {onHome ? <WalkthroughOverlay /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  pill: {
    width: 54,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  portraitRing: {
    width: 28,
    height: 28,
    borderRadius: 14,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  portrait: {
    width: 26,
    height: 26,
    borderRadius: 13,
  },
});
