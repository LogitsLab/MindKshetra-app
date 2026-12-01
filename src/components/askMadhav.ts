/**
 * The Ask Madhav launcher's rules and words, kept free of React Native so they
 * can be tested on their own. The component is AskMadhavBadge.tsx.
 */

/** Routes that sit inside the tab navigator, so the launcher clears the tab bar. */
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
 * Where the launcher shows: the other four tabs and pages people read or
 * browse. It steps aside on the Madhav tab and screens, in sessions and
 * timers, forms, onboarding, Care, and wherever a screen docks its own bar.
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
    "/journal",
    "/support",
    "/community",
    "/u/",
  ];
  if (hiddenPrefixes.some((p) => pathname.startsWith(p))) return false;
  return true;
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
