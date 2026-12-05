import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Reading settings (design v3, board ReadingSettings): which script the verse
 * shows, which translation, whether the recitation plays by itself, and
 * whether the screen stays awake while reading. Kept on this phone.
 */
export type ScriptPref = "devanagari" | "both" | "iast";
export type TranslationPref = "en" | "hi" | "both";
/** How a verse opens (Settings › Your practice). */
export type VerseOpenPref = "plain" | "meaning" | "commentary";
export type ReadingPrefs = {
  script: ScriptPref;
  open: VerseOpenPref;
  /** null follows the app's language. */
  translation: TranslationPref | null;
  autoplay: boolean;
  keepAwake: boolean;
};

export const READING_PREFS_KEY = "mindkshetra-reading-prefs";
const DEFAULTS: ReadingPrefs = {
  script: "both",
  open: "plain",
  translation: null,
  autoplay: false,
  keepAwake: false,
};

let cache: ReadingPrefs | null = null;
const listeners = new Set<(p: ReadingPrefs) => void>();

export function useReadingPrefs() {
  const [prefs, setPrefs] = useState<ReadingPrefs>(cache ?? DEFAULTS);
  useEffect(() => {
    listeners.add(setPrefs);
    if (!cache) {
      void AsyncStorage.getItem(READING_PREFS_KEY)
        .then((raw) => {
          const parsed = raw ? ({ ...DEFAULTS, ...(JSON.parse(raw) as Partial<ReadingPrefs>) } as ReadingPrefs) : DEFAULTS;
          cache = parsed;
          listeners.forEach((l) => l(parsed));
        })
        .catch(() => undefined);
    }
    return () => {
      listeners.delete(setPrefs);
    };
  }, []);
  const update = useCallback((patch: Partial<ReadingPrefs>) => {
    const next = { ...(cache ?? DEFAULTS), ...patch };
    cache = next;
    listeners.forEach((l) => l(next));
    void AsyncStorage.setItem(READING_PREFS_KEY, JSON.stringify(next)).catch(() => undefined);
  }, []);
  return { prefs, update };
}
