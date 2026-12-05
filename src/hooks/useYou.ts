import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { PERSONALIZATION_STORAGE_KEY } from "@/data/personalization";

const DEVANAGARI_DIGITS = ["०", "१", "२", "३", "४", "५", "६", "७", "८", "९"];

/** Latin digits → Devanagari digits (the Hindi boards set every number this way). */
export function toDevanagariDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, (d) => DEVANAGARI_DIGITS[Number(d)]);
}

/** Numbers in the reader's script: Devanagari digits in Hindi, Latin in English. */
export function localDigits(value: string | number, lang: string): string {
  return lang === "hi" ? toDevanagariDigits(value) : String(value);
}

/**
 * The name someone gave in Journey setup. Guests have no account metadata, so
 * the onboarding draft is the only place their name lives.
 */
function useDraftName(): string {
  const [name, setName] = useState("");
  useEffect(() => {
    let alive = true;
    void AsyncStorage.getItem(PERSONALIZATION_STORAGE_KEY)
      .then((raw) => {
        if (!alive || !raw) return;
        try {
          const parsed = JSON.parse(raw) as { displayName?: unknown };
          if (typeof parsed.displayName === "string") setName(parsed.displayName.trim());
        } catch {
          /* a draft that does not parse is no name */
        }
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return name;
}

/**
 * The "You" avatar at top right of every tab root, plus a bilingual string
 * helper so screens author English and Hindi together.
 */
export function useYou() {
  const { user, isSignedIn, isAnonymous } = useAuth();
  const draftName = useDraftName();
  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const raw =
    (typeof meta.display_name === "string" && meta.display_name) ||
    (typeof meta.full_name === "string" && meta.full_name) ||
    (typeof meta.name === "string" && meta.name) ||
    draftName ||
    "";
  const firstName = raw.trim().split(/\s+/)[0] ?? "";
  const fullName = raw.trim();
  const initial = (firstName || user?.email || "").trim().slice(0, 1).toUpperCase();
  return {
    firstName,
    fullName,
    email: isAnonymous ? null : user?.email ?? null,
    initial,
    isSignedIn,
    /** Signed in with an account (not a guest session). */
    isMember: Boolean(isSignedIn && !isAnonymous),
  };
}

export function useTr() {
  const { lang } = useLanguage();
  return useCallback((en: string, hi: string) => (lang === "hi" ? hi : en), [lang]);
}

/** Digits in the reader's script, for counts, dates and verse references. */
export function useNum() {
  const { lang } = useLanguage();
  return useCallback((value: string | number) => localDigits(value, lang), [lang]);
}
