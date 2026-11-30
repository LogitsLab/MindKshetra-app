import { useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";

/**
 * The "You" avatar at top right of every tab root, plus a bilingual string
 * helper so screens author English and Hindi together.
 */
export function useYou() {
  const { user, isSignedIn } = useAuth();
  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const raw =
    (typeof meta.display_name === "string" && meta.display_name) ||
    (typeof meta.full_name === "string" && meta.full_name) ||
    (typeof meta.name === "string" && meta.name) ||
    "";
  const firstName = raw.trim().split(/\s+/)[0] ?? "";
  const initial = (firstName || user?.email || "").trim().slice(0, 1).toUpperCase();
  return { firstName, initial: initial || "·", isSignedIn };
}

export function useTr() {
  const { lang } = useLanguage();
  return useCallback((en: string, hi: string) => (lang === "hi" ? hi : en), [lang]);
}
