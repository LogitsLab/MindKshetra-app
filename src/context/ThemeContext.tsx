import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useColorScheme } from "react-native";
import {
  darkColors,
  lightColors,
  type AppearancePreference,
  type ThemeColors,
  type ThemeMode,
} from "@/theme/tokens";
import { getStoredTheme, setStoredTheme } from "@/storage/local";

type ThemeContextValue = {
  /** The theme in effect right now. */
  mode: ThemeMode;
  colors: ThemeColors;
  /** What the person chose in Settings → Appearance (System by default). */
  preference: AppearancePreference;
  setPreference: (pref: AppearancePreference) => void;
  toggle: () => void;
  setMode: (mode: ThemeMode) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [preference, setPreferenceState] = useState<AppearancePreference>("system");

  useEffect(() => {
    getStoredTheme().then((stored) => {
      if (stored) setPreferenceState(stored);
    });
  }, []);

  const setPreference = useCallback((next: AppearancePreference) => {
    setPreferenceState(next);
    void setStoredTheme(next);
  }, []);

  // Night is the brand default when the phone reports nothing.
  const mode: ThemeMode =
    preference === "system" ? (system === "light" ? "light" : "dark") : preference;

  const setMode = useCallback((next: ThemeMode) => setPreference(next), [setPreference]);

  const toggle = useCallback(() => {
    setPreference(mode === "dark" ? "light" : "dark");
  }, [mode, setPreference]);

  const value = useMemo(
    () => ({
      mode,
      colors: mode === "dark" ? darkColors : lightColors,
      preference,
      setPreference,
      toggle,
      setMode,
    }),
    [mode, preference, setPreference, toggle, setMode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme requires ThemeProvider");
  return ctx;
}
