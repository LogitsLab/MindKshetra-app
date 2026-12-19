import "react-native-reanimated";
import React, { useCallback, useEffect, useState } from "react";
import { Pressable, Text as RNText, View } from "react-native";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { useFonts, Fraunces_500Medium, Fraunces_600SemiBold } from "@expo-google-fonts/fraunces";
import {
  NotoSerifDevanagari_500Medium,
  NotoSerifDevanagari_600SemiBold,
} from "@expo-google-fonts/noto-serif-devanagari";
import { Sora_400Regular, Sora_600SemiBold } from "@expo-google-fonts/sora";
import * as SplashScreen from "expo-splash-screen";
import { ThemeProvider, useTheme } from "@/context/ThemeContext";
import { LanguageProvider } from "@/context/LanguageContext";
import { TextScaleProvider } from "@/context/TextScaleContext";
import { OnboardingProvider } from "@/context/OnboardingContext";
import { AuthProvider } from "@/context/AuthContext";
import { MadhavProvider } from "@/context/MadhavContext";
import { FluteProvider } from "@/context/FluteContext";
import { warmAudioManifest } from "@/audio/manifest";
import { BootReveal, BootRevealContext, useBootRevealing } from "@/components/BootReveal";
import { useWalkthroughDone } from "@/hooks/useWalkthroughDone";
import { AskMadhavBadge } from "@/components/AskMadhavBadge";
import { badgeAllowed } from "@/components/askMadhav";
import { OnboardingGate } from "@/components/OnboardingGate";
import { useOnboarding } from "@/context/OnboardingContext";
import { useDailyVisit } from "@/hooks/useDailyVisit";
import { useNotificationObserver } from "@/notifications/handlers";
import { useOnboardingRouting } from "@/hooks/useOnboardingRouting";
import { useSegments } from "expo-router";

SplashScreen.preventAutoHideAsync().catch(() => undefined);

/** App always boots at app/index.tsx, which routes by onboarding status. */
export const unstable_settings = {
  initialRouteName: "index",
};

function RootNavigator() {
  const { mode, colors } = useTheme();
  const { ready } = useOnboarding();
  const segments = useSegments();
  const onOnboarding = segments[0] === "onboarding";
  const booting = useBootRevealing();
  const { show: walkthrough } = useWalkthroughDone();

  useOnboardingRouting();
  useDailyVisit();
  // Notification taps → in-app routes (warm and cold start). One mount.
  useNotificationObserver();
  // Pull audio manifest once so Listen isn’t blocked on first tap.
  useEffect(() => {
    warmAudioManifest();
    // Usage counts can be switched off in Settings; read the choice once.
    void import("@/storage/local").then((m) => m.loadUsageCounts());
  }, []);
  // Meta App Events + ATT — no-ops until Facebook App ID is configured.
  useEffect(() => {
    void import("@/analytics/meta").then((m) => m.initMetaSdk());
  }, []);
  // Register the VOTD widget kind (createWidget side effect) on native builds.
  useEffect(() => {
    void import("../widgets/VerseOfTheDay").catch(() => undefined);
  }, []);

  // Never return bare null — that flashes pure black between splash and Stack.
  if (!ready) {
    return <View style={{ flex: 1, backgroundColor: colors.void }} />;
  }

  return (
    <>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      <Stack
        initialRouteName="index"
        screenOptions={{
          // Design v3: every screen draws its own top bar (a round back or
          // close, the screen's name centred, one action), so no native header.
          headerShown: false,
          contentStyle: { backgroundColor: colors.void },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
        <Stack.Screen name="(tabs)" options={{ title: "Home" }} />
        <Stack.Screen
          name="madhav"
          options={{ presentation: "modal", animation: "slide_from_bottom" }}
        />
        <Stack.Screen name="search" options={{ animation: "fade" }} />
        <Stack.Screen name="sign-in" options={{ animation: "slide_from_bottom" }} />
      </Stack>
      {badgeAllowed({ onOnboarding, booting, walkthrough }) ? <AskMadhavBadge /> : null}
    </>
  );
}

/**
 * When a screen fails to render (design v3: LoadError). This sits outside the
 * providers, so it speaks both languages and uses the palette directly.
 */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <View style={{ flex: 1, backgroundColor: "#07090f", justifyContent: "center", paddingHorizontal: 24 }}>
      <RNText accessibilityRole="header" style={{ color: "#f3f0e9", fontSize: 26, lineHeight: 32, fontFamily: "Fraunces_600SemiBold" }}>
        Couldn’t load this
      </RNText>
      <RNText style={{ color: "#f3f0e9", fontSize: 22, lineHeight: 34, marginTop: 4, fontFamily: "NotoSerifDevanagari_600SemiBold" }}>
        यह लोड नहीं हो सका
      </RNText>
      <RNText style={{ color: "#c8cdca", fontSize: 15, lineHeight: 22, marginTop: 12, fontFamily: "Sora_400Regular" }}>
        Something went quiet on our side. Your saved things are safe; trying again is usually enough.
      </RNText>
      <RNText style={{ color: "#c8cdca", fontSize: 15, lineHeight: 26, marginTop: 6, fontFamily: "NotoSerifDevanagari_500Medium" }}>
        हमारी ओर कुछ रुक गया। आपकी सहेजी चीज़ें सुरक्षित हैं; फिर कोशिश करना प्रायः काफ़ी होता है।
      </RNText>
      <Pressable
        accessibilityRole="button"
        onPress={() => void retry()}
        style={({ pressed }) => ({
          marginTop: 24,
          minHeight: 52,
          borderRadius: 26,
          borderWidth: 1,
          borderColor: "rgba(201,162,39,0.6)",
          alignItems: "center",
          justifyContent: "center",
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <RNText style={{ color: "#e2c45a", fontSize: 16, fontFamily: "Sora_600SemiBold" }}>Try again · फिर कोशिश करें</RNText>
      </Pressable>
    </View>
  );
}

/** Cold-start Krishna still over the navigator; once per JS boot. */
function AppWithBootReveal() {
  const [revealing, setRevealing] = useState(true);
  const onFinished = useCallback(() => setRevealing(false), []);
  return (
    <BootRevealContext.Provider value={revealing}>
      <View style={{ flex: 1, backgroundColor: "#07090f" }}>
        <RootNavigator />
        {revealing ? <BootReveal active onFinished={onFinished} /> : null}
      </View>
    </BootRevealContext.Provider>
  );
}

export default function RootLayout() {
  const [loaded, fontError] = useFonts({
    Fraunces_500Medium,
    Fraunces_600SemiBold,
    // Fraunces has no Devanagari coverage (see docs/design/VISUAL_SYSTEM.md);
    // Sanskrit/Hindi display text gets a real serif instead of a silent
    // system-font fallback.
    NotoSerifDevanagari_500Medium,
    NotoSerifDevanagari_600SemiBold,
    Sora_400Regular,
    Sora_600SemiBold,
  });

  // If font loading errors or hangs, boot with system fonts after 2s rather
  // than blocking on the splash screen forever.
  const [fontsTimedOut, setFontsTimedOut] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setFontsTimedOut(true), 2000);
    return () => clearTimeout(timer);
  }, []);

  const ready = loaded || fontError != null || fontsTimedOut;

  // Do not hide the native splash here — BootReveal dismisses it once the
  // random still has loaded, so cold start never flashes two artworks.

  // Match splash / theme void so font boot never flashes system black.
  if (!ready) {
    return <View style={{ flex: 1, backgroundColor: "#07090f" }} />;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: "#07090f" }}>
      <KeyboardProvider statusBarTranslucent navigationBarTranslucent>
        <ThemeProvider>
          <TextScaleProvider>
            <LanguageProvider>
              <OnboardingProvider>
                <AuthProvider>
                  <MadhavProvider>
                    <FluteProvider>
                      <OnboardingGate>
                        <AppWithBootReveal />
                      </OnboardingGate>
                    </FluteProvider>
                  </MadhavProvider>
                </AuthProvider>
              </OnboardingProvider>
            </LanguageProvider>
          </TextScaleProvider>
        </ThemeProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
