import React, { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  BackHandler,
  Image,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { usePathname, useRouter } from "expo-router";
import { FullWindowOverlay } from "react-native-screens";
import * as Haptics from "expo-haptics";
import Svg, { Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "@/components/Icon";
import { useLanguage } from "@/context/LanguageContext";
import { useMadhav } from "@/context/MadhavContext";
import { useTheme } from "@/context/ThemeContext";
import { images } from "@/theme/assets";
import { ASK_MADHAV_COPY, badgeVisibleOn, routeHasTabBar } from "@/components/askMadhav";
import { spacing } from "@/theme/tokens";

export { ASK_MADHAV_COPY, badgeVisibleOn, routeHasTabBar };

/**
 * Ask Madhav — the floating launcher (design D3, same as the website).
 *
 * A 60px portrait circle in a brass ring with a gap of page colour, and a
 * small brass chat badge. Tap opens a card above it: "Parth, I am Madhav." /
 * "What’s on your mind today?", two starters and a question box. A starter or
 * a typed question opens a new conversation with Madhav already answering.
 * Tap the circle again (or long-press on a verse) for the chat itself.
 * While a reply streams a brass halo pulses around the circle.
 */

const CIRCLE = 60;
const RING = CIRCLE + 9; // 3px gap of page colour + 1.5px brass, both sides

export function AskMadhavBadge() {
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors, mode } = useTheme();
  const { lang } = useLanguage();
  const { streaming, slokaId, badgeVerseId, ask, askAboutVerse, attachVerse, resetVerseToScreen } = useMadhav();
  // Today (a tab) marks its verse only while focused; a verse screen grounds
  // the chat itself. The focused tab's verse wins.
  const holdVerse = badgeVerseId ?? slokaId;
  const halo = useRef(new Animated.Value(1)).current;
  const [reduceMotion, setReduceMotion] = useState(false);
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [keyboard, setKeyboard] = useState(0);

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

  // A new screen closes the card.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Lift the card above the keyboard while typing.
  useEffect(() => {
    const showEvt = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvt = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const show = Keyboard.addListener(showEvt, (e) => setKeyboard(e.endCoordinates.height));
    const hide = Keyboard.addListener(hideEvt, () => setKeyboard(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // Android back closes the card before it leaves the screen.
  useEffect(() => {
    if (!open) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setOpen(false);
      return true;
    });
    return () => sub.remove();
  }, [open]);

  if (!badgeVisibleOn(pathname)) return null;

  const c = ASK_MADHAV_COPY[lang === "hi" ? "hi" : "en"];
  const dark = mode === "dark";
  const cardBg = dark ? colors.raised : colors.field;
  const overTabs = routeHasTabBar(pathname);
  const bottomInset = Math.max(insets.bottom, Platform.OS === "android" ? 12 : 0);
  // 14 above the tab bar over a tab screen, 32 from the bottom without one,
  // and just above the keyboard while typing in the card.
  const restBottom = overTabs
    ? spacing.tabBar + bottomInset + 14
    : Math.max(spacing.fabNoTabs, bottomInset + 8);
  const bottom = open && keyboard > 0 ? keyboard + 12 : restBottom;
  const cardWidth = Math.min(300, width - 32);

  const close = () => {
    Keyboard.dismiss();
    setOpen(false);
  };

  const openChat = (prompt?: string) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Keyboard.dismiss();
    setOpen(false);
    setQuestion("");
    // A new conversation keeps only the verse screen that is open now.
    resetVerseToScreen();
    if (prompt) ask(prompt);
    router.push("/madhav?mode=new");
  };

  const askVerse = () => {
    if (!holdVerse) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Keyboard.dismiss();
    setOpen(false);
    askAboutVerse(holdVerse);
    router.push("/madhav?mode=new");
  };

  const submit = () => {
    const q = question.trim();
    if (q) openChat(q);
  };

  const chipStyle = [styles.chip, { backgroundColor: colors.brassTint }];
  const chipText = [styles.chipText, { color: colors.brassSoft }];

  const launcher = (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {open ? (
        <Pressable
          testID="madhav-card-backdrop"
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={StyleSheet.absoluteFill}
          onPress={close}
        />
      ) : null}
      <View pointerEvents="box-none" style={[styles.wrap, { right: spacing.fabInset, bottom }]}>
        {open ? (
          <View
            testID="madhav-card"
            accessibilityViewIsModal
            style={[
              styles.card,
              {
                width: cardWidth,
                backgroundColor: cardBg,
                borderColor: colors.line,
                shadowColor: dark ? "#000" : "#4a3818",
                shadowOpacity: dark ? 0.45 : 0.18,
              },
            ]}
          >
            <View style={styles.head}>
              <View style={styles.greet}>
                <Text style={[styles.hello, { color: colors.text }]}>{c.hello}</Text>
                <Text style={[styles.sub, { color: colors.textMuted }]}>{c.sub}</Text>
              </View>
              <Pressable
                testID="madhav-card-close"
                accessibilityRole="button"
                accessibilityLabel={c.close}
                hitSlop={8}
                onPress={close}
                style={styles.close}
              >
                <Icon name="close" size={14} color={colors.textMuted} strokeWidth={2} />
              </Pressable>
            </View>
            <View style={styles.chips}>
              <Pressable
                testID="madhav-chip-anxious"
                accessibilityRole="button"
                hitSlop={4}
                onPress={() => openChat(c.anxiousPrompt)}
                style={({ pressed }) => [...chipStyle, { opacity: pressed ? 0.75 : 1 }]}
              >
                <Text style={chipText}>{c.anxious}</Text>
              </Pressable>
              <Pressable
                testID="madhav-chip-verse"
                accessibilityRole="button"
                hitSlop={4}
                onPress={() => {
                  if (holdVerse) askVerse();
                  else {
                    close();
                    router.push("/verse-of-the-day");
                  }
                }}
                style={({ pressed }) => [...chipStyle, { opacity: pressed ? 0.75 : 1 }]}
              >
                <Text style={chipText}>{holdVerse ? c.thisVerse : c.todayVerse}</Text>
              </Pressable>
            </View>
            <View style={[styles.field, { backgroundColor: colors.void, borderColor: colors.line }]}>
              <TextInput
                testID="madhav-quick-input"
                value={question}
                onChangeText={setQuestion}
                placeholder={c.placeholder}
                placeholderTextColor={colors.textMuted}
                accessibilityLabel={c.open}
                returnKeyType="send"
                onSubmitEditing={submit}
                maxLength={500}
                style={[styles.input, { color: colors.text }]}
              />
              <Pressable
                testID="madhav-quick-send"
                accessibilityRole="button"
                accessibilityLabel={c.send}
                accessibilityState={{ disabled: !question.trim() }}
                disabled={!question.trim()}
                onPress={submit}
                style={[
                  styles.send,
                  { backgroundColor: question.trim() ? colors.brass : colors.brassTint },
                ]}
              >
                <Icon
                  name="arrowUp"
                  size={18}
                  strokeWidth={2}
                  color={question.trim() ? colors.onBrass : colors.brassSoft}
                />
              </Pressable>
            </View>
            <View
              pointerEvents="none"
              style={[
                styles.tail,
                { backgroundColor: cardBg, borderColor: colors.line },
              ]}
            />
          </View>
        ) : null}

        {streaming ? (
          <Animated.View
            pointerEvents="none"
            style={[styles.halo, { backgroundColor: colors.brassTint, transform: [{ scale: halo }] }]}
          />
        ) : null}
        <Pressable
          testID="madhav-fab"
          accessibilityRole="button"
          accessibilityLabel={streaming ? c.replying : c.open}
          accessibilityHint={c.hint}
          accessibilityState={{ expanded: open }}
          onPress={() => {
            if (open) {
              openChat();
              return;
            }
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setOpen(true);
          }}
          onLongPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
            setOpen(false);
            // Design v3 (MadhavStates 5): holding brings the verse in; nothing is sent.
            if (holdVerse) attachVerse(holdVerse);
            router.push("/madhav?mode=new");
          }}
          style={({ pressed }) => [
            styles.ring,
            {
              backgroundColor: colors.void,
              borderColor: colors.brass,
              opacity: pressed ? 0.9 : 1,
              shadowColor: dark ? "#000" : "#4a3818",
              shadowOpacity: dark ? 0.45 : 0.2,
            },
          ]}
        >
          <Image source={images.madhavPortrait} style={styles.portrait} resizeMode="cover" />
          {open ? null : (
            <View
              pointerEvents="none"
              style={[styles.badge, { backgroundColor: colors.brass, borderColor: colors.void }]}
            >
              <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M4 5h16v11H9l-5 4z"
                  stroke={colors.onBrass}
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            </View>
          )}
        </Pressable>
      </View>
    </View>
  );

  // On iOS the root-level overlay is painted behind nested navigators;
  // FullWindowOverlay draws the launcher above every navigator and passes
  // touches through everywhere except the launcher itself.
  return Platform.OS === "ios" ? <FullWindowOverlay>{launcher}</FullWindowOverlay> : launcher;
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    zIndex: 50,
    width: RING,
    height: RING,
  },
  ring: {
    width: RING,
    height: RING,
    borderRadius: RING / 2,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    shadowRadius: 13,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  portrait: {
    width: CIRCLE,
    height: CIRCLE,
    borderRadius: CIRCLE / 2,
  },
  badge: {
    position: "absolute",
    left: -2,
    top: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  halo: {
    position: "absolute",
    left: -8,
    top: -8,
    width: RING + 16,
    height: RING + 16,
    borderRadius: (RING + 16) / 2,
  },
  card: {
    position: "absolute",
    right: 0,
    bottom: RING + 12,
    borderRadius: 18,
    borderWidth: 1,
    paddingTop: 12,
    paddingBottom: 12,
    paddingLeft: 16,
    paddingRight: 12,
    gap: 10,
    shadowRadius: 13,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  head: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  greet: {
    flex: 1,
  },
  hello: {
    fontFamily: "Sora_600SemiBold",
    fontSize: 15,
    lineHeight: 22,
  },
  sub: {
    fontFamily: "Sora_400Regular",
    fontSize: 14,
    lineHeight: 20,
  },
  close: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  chip: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 19,
    justifyContent: "center",
  },
  chipText: {
    fontFamily: "Sora_600SemiBold",
    fontSize: 14,
    lineHeight: 18,
  },
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 46,
    paddingLeft: 14,
    paddingRight: 3,
    borderRadius: 23,
    borderWidth: 1,
  },
  input: {
    flex: 1,
    height: 44,
    fontFamily: "Sora_400Regular",
    fontSize: 15,
  },
  send: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  // A rotated square pointing from the card down at the circle.
  tail: {
    position: "absolute",
    right: RING / 2 - 6,
    bottom: -7,
    width: 12,
    height: 12,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    transform: [{ rotate: "45deg" }],
  },
});
