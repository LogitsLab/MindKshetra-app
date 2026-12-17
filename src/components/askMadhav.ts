/**
 * The Ask Madhav launcher's rules and words, kept free of React Native so they
 * can be tested on their own. The component is AskMadhavBadge.tsx.
 */

/** The five tab roots: there the launcher clears the tab bar. */
const TAB_ROOTS = new Set(["/", "/home", "/explore", "/madhav-tab", "/practise", "/astrology"]);

/** Routes that show the tab bar, so the launcher clears it. */
export function routeHasTabBar(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return TAB_ROOTS.has(pathname.replace(/\/+$/, "") || "/");
}

/**
 * Screens that keep the launcher out of the way: the Madhav tab and every
 * Madhav screen, sessions and timers, forms, sheets, onboarding, Care, and
 * every screen that docks its own action bar (design v3, handoff §3).
 */
const HIDDEN_PREFIXES = [
  "/madhav", // the Madhav tab (/madhav-tab) and every Madhav screen
  "/onboarding",
  "/auth",
  "/sign-in",
  "/care",
  "/search",
  "/meditation/", // a day's session, sleep, the silent timer, a daily sit
  "/japa",
  "/pranayama",
  "/sadhana",
  "/journal",
  "/account/", // settings, account, profile, notifications, personalize
  "/settings",
  "/notifications",
  "/privacy",
  "/support",
  "/about",
  "/dana",
  "/wallpapers",
  "/community",
  "/u/",
  "/astrology/members/new",
  "/astrology/incognito",
  "/astrology/milan",
  "/panchang-city",
  "/verse-of-the-day",
  "/sloka/",
  "/explore/",
];

/** Pages that dock their own action bar at the foot. */
const DOCKED = [
  /^\/meditation\/?$/, // the course: "Begin Day 12"
  /^\/paths\/[^/]+$/, // a journey: "Begin day 3"
  /^\/astrology\/members\/?$/, // saved charts: "Add a birth chart"
  /^\/astrology\/members\/[^/]+\/?$/, // a chart: "Read your chart"
];

/**
 * Where the launcher shows: the other four tabs and pages people read or
 * browse (saved, feelings, Panchang, Muhurat, horoscope, chart depths,
 * readings, transits, You, progress).
 */
export function badgeVisibleOn(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  if (pathname === "/account/progress" || pathname === "/account/achievements") return true;
  if (HIDDEN_PREFIXES.some((p) => pathname.startsWith(p))) return false;
  if (DOCKED.some((re) => re.test(pathname))) return false;
  return true;
}

/**
 * Whether the launcher may mount at all, before the route check: never during
 * onboarding, never over the cold-start boot still (on iOS the launcher sits
 * in a FullWindowOverlay, which draws above BootReveal), and never over the
 * first-run walkthrough, where it would cover the card's Next control.
 */
export function badgeAllowed(state: {
  onOnboarding: boolean;
  booting: boolean;
  walkthrough: boolean;
}): boolean {
  return !state.onOnboarding && !state.booting && !state.walkthrough;
}

export const ASK_MADHAV_COPY = {
  en: {
    open: "Ask Madhav",
    replying: "Madhav is replying",
    hint: "Opens a short card. Tap again for the chat.",
    hello: "Parth, I am Madhav.",
    sub: "What’s on your mind today?",
    anxious: "I’m anxious",
    anxiousPrompt: "I’m feeling anxious. Help me find some calm.",
    todayVerse: "Today’s verse",
    thisVerse: "About this verse",
    placeholder: "Or ask anything…",
    send: "Send",
    close: "Close",
  },
  hi: {
    open: "माधव से पूछें",
    replying: "माधव उत्तर दे रहे हैं",
    hint: "एक छोटा कार्ड खुलता है। बातचीत के लिए फिर से दबाएँ।",
    hello: "पार्थ, मैं माधव हूँ।",
    sub: "आज आपके मन में क्या है?",
    anxious: "मन बेचैन है",
    anxiousPrompt: "मेरा मन बेचैन है। मुझे शांत होने में मदद करें।",
    todayVerse: "आज का श्लोक",
    thisVerse: "इस श्लोक के बारे में",
    placeholder: "या कुछ भी पूछें…",
    send: "भेजें",
    close: "बंद करें",
  },
} as const;
