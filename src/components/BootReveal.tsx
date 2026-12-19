import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  ImageBackground,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as SplashScreen from "expo-splash-screen";
import { BrandMark } from "@/components/BrandMark";
import {
  BRAND_CREDIT,
  BRAND_INVOCATION,
  BRAND_INVOCATION_GLOSS,
  BRAND_NAME,
} from "@/components/BrandWordmark";
import { Text } from "@/components/Text";
import { useTr } from "@/hooks/useYou";
import { bootRevealPool } from "@/theme/assets";
import { spacing } from "@/theme/tokens";

/** Minimum time the random still is held (tap-to-skip waits for this too). */
const MIN_HOLD_MS = 1000;
/** Auto-dismiss if the user does not tap. */
const MAX_HOLD_MS = 2000;
const FADE_MS = 420;
const REDUCE_HOLD_MS = 600;
const REDUCE_FADE_MS = 160;
/** Absolute failsafe so a flaky animation never traps the home screen. */
const HARD_DISMISS_MS = 3500;

/**
 * True while the cold-start still is on screen (until its fade-out ends).
 * Overlays that draw above the whole app, such as the Ask Madhav launcher,
 * read this to stay hidden during boot.
 */
export const BootRevealContext = React.createContext(false);

export function useBootRevealing(): boolean {
  return React.useContext(BootRevealContext);
}

type Props = {
  /** When true, reveal may finish (fonts/app shell ready). */
  active: boolean;
  onFinished: () => void;
};

/**
 * Full-bleed mythic still — one random pick from bootRevealPool.
 * Native splash stays a solid void until this image has loaded, so cold start
 * never flashes two different artworks. Tap to skip after the min hold.
 */
export function BootReveal({ active, onFinished }: Props) {
  const tr = useTr();
  const gloss = tr(BRAND_INVOCATION_GLOSS.en, BRAND_INVOCATION_GLOSS.hi);
  const source = useMemo(
    () => bootRevealPool[Math.floor(Math.random() * bootRevealPool.length)]!,
    []
  );
  const opacity = useRef(new Animated.Value(1)).current;
  const [reduceMotion, setReduceMotion] = useState(false);
  const [imageReady, setImageReady] = useState(false);
  const finished = useRef(false);
  const minElapsed = useRef(false);
  const skipRequested = useRef(false);
  // Keep latest callback/motion without resetting hold timers on parent re-renders
  // (Auth/Language/Theme hydrate under the same tree and used to restart the clock).
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const sub = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduceMotion
    );
    return () => sub.remove();
  }, []);

  // Hide the native void splash only once the random still is on screen.
  useEffect(() => {
    if (!active || !imageReady) return;
    SplashScreen.hideAsync().catch(() => undefined);
  }, [active, imageReady]);

  // Cached images may skip onLoad — don't leave the native splash stuck.
  useEffect(() => {
    if (!active || imageReady) return;
    const t = setTimeout(() => setImageReady(true), 400);
    return () => clearTimeout(t);
  }, [active, imageReady]);

  const complete = React.useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    const fade = reduceMotionRef.current ? REDUCE_FADE_MS : FADE_MS;
    Animated.timing(opacity, {
      toValue: 0,
      duration: fade,
      useNativeDriver: true,
    }).start(() => {
      onFinishedRef.current();
    });
  }, [opacity]);

  useEffect(() => {
    if (!active || !imageReady) return;
    const minHold = reduceMotion ? REDUCE_HOLD_MS : MIN_HOLD_MS;
    const maxHold = reduceMotion ? REDUCE_HOLD_MS + 200 : MAX_HOLD_MS;

    const minTimer = setTimeout(() => {
      minElapsed.current = true;
      if (skipRequested.current) complete();
    }, minHold);

    const maxTimer = setTimeout(() => {
      complete();
    }, maxHold);

    const hardTimer = setTimeout(() => {
      if (finished.current) return;
      finished.current = true;
      onFinishedRef.current();
    }, HARD_DISMISS_MS);

    return () => {
      clearTimeout(minTimer);
      clearTimeout(maxTimer);
      clearTimeout(hardTimer);
    };
  }, [active, imageReady, reduceMotion, complete]);

  const onSkip = () => {
    skipRequested.current = true;
    if (minElapsed.current) complete();
  };

  if (!active) return null;

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.root, { opacity }]}
      pointerEvents="box-none"
    >
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onSkip}
        accessibilityRole="button"
        accessibilityLabel="Continue"
      >
        <ImageBackground
          source={source}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          onLoad={() => setImageReady(true)}
          onError={() => setImageReady(true)}
        >
          <LinearGradient
            colors={[
              "rgba(7,9,15,0.55)",
              "rgba(7,9,15,0.12)",
              "rgba(7,9,15,0.72)",
            ]}
            locations={[0, 0.45, 1]}
            style={StyleSheet.absoluteFill}
          />
          <View
            style={styles.brandWrap}
            pointerEvents="none"
            accessible
            accessibilityRole="header"
            accessibilityLabel={`${BRAND_NAME} ${BRAND_CREDIT}. ${BRAND_INVOCATION} ${gloss}`}
          >
            <BrandMark size={44} />
            <Text variant="display" color="#F4F0E6" style={styles.brandName}>
              {BRAND_NAME}
            </Text>
            <Text variant="eyebrow" color="rgba(244,240,230,0.72)" style={styles.brandCredit}>
              {BRAND_CREDIT}
            </Text>
            <Text style={styles.brandInvocation}>{BRAND_INVOCATION}</Text>
            <Text style={styles.brandGloss}>{gloss}</Text>
          </View>
        </ImageBackground>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    zIndex: 100,
    elevation: 100,
    backgroundColor: "#07090f",
  },
  brandWrap: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "flex-end",
    paddingBottom: 64,
    paddingHorizontal: spacing.lg,
  },
  brandName: {
    marginTop: 10,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.4,
    textAlign: "center",
  },
  brandCredit: {
    marginTop: 6,
    fontFamily: "Sora_600SemiBold",
    fontSize: 13,
    lineHeight: 18,
    color: "rgba(244, 240, 230, 0.78)",
    textAlign: "center",
  },
  /** 20 above, so the invocation reads as its own line and not as a tagline
   *  for the studio credit. No letterSpacing: see BRAND_INVOCATION. */
  brandInvocation: {
    marginTop: 20,
    fontFamily: "NotoSerifDevanagari_500Medium",
    fontSize: 19,
    lineHeight: 32,
    color: "#E2C45A",
    textAlign: "center",
  },
  brandGloss: {
    marginTop: 2,
    fontFamily: "Sora_400Regular",
    fontSize: 12,
    lineHeight: 18,
    color: "rgba(244, 240, 230, 0.62)",
    textAlign: "center",
  },
});
