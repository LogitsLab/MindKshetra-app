import React, { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { usePathname, useRouter } from "expo-router";
import { FullWindowOverlay } from "react-native-screens";
import * as Haptics from "expo-haptics";
import Svg, { Defs, Path, Text as SvgText, TextPath } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLanguage } from "@/context/LanguageContext";
import { useMadhav } from "@/context/MadhavContext";
import { useTheme } from "@/context/ThemeContext";
import { images } from "@/theme/assets";
import { spacing } from "@/theme/tokens";

/**
 * Ask Madhav — the floating 76px round badge (design v3, handoff §3).
 *
 * Field-coloured disc with a 1.5px brass inner ring; Madhav's 36px portrait
 * (1.5px brassSoft ring) sits 7px above centre; "Ask Madhav" / "माधव से पूछें"
 * runs along the lower half of the ring on an arc of radius 29.5.
 * Tap: new conversation. Hold: new conversation about the verse on screen.
 * While a reply streams the arc reads "Replying…" and a 7px halo pulses.
 */

/** Routes that sit inside the tab navigator, so the badge clears the tab bar. */
export function routeHasTabBar(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return (
    pathname === "/" ||
    pathname === "/home" ||
    pathname === "/practise" ||
    pathname === "/madhav-tab" ||
    pathname.startsWith("/explore") ||
    pathname.startsWith("/mood") ||
    pathname === "/astrology" ||
    pathname === "/path" ||
    pathname === "/profile"
  );
}

/**
 * Where the badge shows: the other four tabs and pages people read or browse.
 * It steps aside on the Madhav tab and screens, in sessions and timers, forms,
 * sheets, onboarding, Care, and wherever a screen docks its own action bar.
 */
export function badgeVisibleOn(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const hiddenPrefixes = [
    "/madhav", // the Madhav tab (/madhav-tab) and every Madhav screen
    "/onboarding",
    "/auth",
    "/care",
    "/meditation/", // a day's session, sleep, silent timer, daily sits
    "/japa",
    "/pranayama",
    "/sadhana",
    "/astrology/members/new",
    "/astrology/incognito",
    "/account/personalize",
    "/journal",
    "/support",
    "/community",
    "/u/",
  ];
  if (hiddenPrefixes.some((p) => pathname.startsWith(p))) return false;
  return true;
}

export function AskMadhavBadge() {
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, mode } = useTheme();
  const { lang } = useLanguage();
  const { streaming, slokaId, badgeVerseId, askAboutVerse, resetVerseToScreen } = useMadhav();
  // Today (a tab) marks its verse only while focused; a verse screen grounds
  // the chat itself. The focused tab's verse wins.
  const holdVerse = badgeVerseId ?? slokaId;
  const halo = useRef(new Animated.Value(1)).current;
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!streaming || reduceMotion) {
      halo.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(halo, { toValue: 1.08, duration: 700, useNativeDriver: true }),
        Animated.timing(halo, { toValue: 1, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [streaming, reduceMotion, halo]);

  if (!badgeVisibleOn(pathname)) return null;

  const overTabs = routeHasTabBar(pathname);
  const bottomInset = Math.max(insets.bottom, Platform.OS === "android" ? 12 : 0);
  // 104 from the bottom over a 90-high tab bar (56 + a 34 home indicator):
  // the badge floats 14 above the bar. 32 from the bottom without one.
  const bottom = overTabs
    ? spacing.tabBar + bottomInset + 14
    : Math.max(spacing.fabNoTabs, bottomInset + 8);

  const hi = lang === "hi";
  const label = streaming
    ? hi
      ? "उत्तर आ रहा है…"
      : "Replying…"
    : hi
      ? "माधव से पूछें"
      : "Ask Madhav";
  const disc = mode === "dark" ? "rgba(18,28,35,0.97)" : "rgba(255,253,249,0.98)";

  const badge = (
    <View pointerEvents="box-none" style={[styles.wrap, { right: spacing.fabInset, bottom }]}>
      {streaming ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.halo,
            { backgroundColor: colors.brassTint, transform: [{ scale: halo }] },
          ]}
        />
      ) : null}
      <Pressable
        testID="madhav-fab"
        accessibilityRole="button"
        accessibilityLabel={hi ? "माधव से पूछें" : "Ask Madhav"}
        accessibilityHint={
          hi
            ? "नई बातचीत। दबाए रखें: स्क्रीन के श्लोक के बारे में पूछें।"
            : "New conversation. Hold to ask about the verse on screen."
        }
        onPress={() => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          // A new conversation keeps only the verse screen that is open now.
          resetVerseToScreen();
          router.push("/madhav?mode=new");
        }}
        onLongPress={() => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          if (holdVerse) askAboutVerse(holdVerse);
          router.push("/madhav?mode=new");
        }}
        style={({ pressed }) => [
          styles.disc,
          {
            backgroundColor: disc,
            borderColor: colors.brass,
            opacity: pressed ? 0.9 : 1,
            shadowColor: mode === "dark" ? "#000" : "#4a3818",
            shadowOpacity: mode === "dark" ? 0.45 : 0.18,
          },
        ]}
      >
        <Image
          source={images.madhavPortrait}
          style={[styles.portrait, { borderColor: colors.brassSoft }]}
          resizeMode="cover"
        />
        <Svg
          pointerEvents="none"
          width={76}
          height={76}
          viewBox="0 0 76 76"
          style={styles.arc}
        >
          <Defs>
            <Path id="ask-madhav-arc" d="M 8.5 38.0 A 29.5 29.5 0 0 0 67.5 38.0" />
          </Defs>
          <SvgText
            fill={colors.brassSoft}
            fontFamily={hi ? "NotoSerifDevanagari_600SemiBold" : "Sora_600SemiBold"}
            fontSize={13}
            fontWeight="600"
            textAnchor="middle"
            wordSpacing={hi ? 3 : 1}
          >
            <TextPath href="#ask-madhav-arc" startOffset="50%">
              {label}
            </TextPath>
          </SvgText>
        </Svg>
      </Pressable>
    </View>
  );

  // On iOS the root-level overlay is painted behind nested navigators;
  // FullWindowOverlay draws the badge above every navigator and passes
  // touches through everywhere except the badge itself.
  return Platform.OS === "ios" ? <FullWindowOverlay>{badge}</FullWindowOverlay> : badge;
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    zIndex: 50,
    width: 76,
    height: 76,
  },
  halo: {
    position: "absolute",
    left: -7,
    top: -7,
    width: 90,
    height: 90,
    borderRadius: 45,
  },
  disc: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 1.5,
    shadowRadius: 13,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  // Children are laid out inside the 1.5 disc border, so offsets subtract it.
  // The 36px portrait at (20, 13) wears a 1.5 ring outside it: a 39 box.
  portrait: {
    position: "absolute",
    left: 20 - 1.5 - 1.5,
    top: 13 - 1.5 - 1.5,
    width: 39,
    height: 39,
    borderRadius: 19.5,
    borderWidth: 1.5,
  },
  arc: {
    position: "absolute",
    left: -1.5,
    top: -1.5,
  },
});
