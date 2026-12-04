/**
 * The background flute (design: website canvas › Sound › option A, the app
 * half). A soft flute loop that plays when MindKshetra opens (if that is on),
 * steps aside while anything else plays, and never plays on Care.
 *
 * This module holds what can be tested without a device: the settings, the
 * quiet screens, the words, and the "something else is playing" register.
 * src/context/FluteContext.tsx holds the player.
 *
 * The loop is Kiran Baral's flute cover "Krish Theme · Krishna Theme · Shri
 * Krishna Govinda Hare Murari", the clip MindKshetra chose, used with his
 * permission. It is the same file the website plays, and it is not covered by
 * the project's AGPL licence (see the website repo's
 * data/meditation/AUDIO-CREDITS.md).
 */

export type FluteLevel = "low" | "medium" | "high";
export const FLUTE_LEVELS: FluteLevel[] = ["low", "medium", "high"];
export const FLUTE_VOLUME: Record<FluteLevel, number> = { low: 0.16, medium: 0.3, high: 0.5 };

export type FlutePrefs = { autoplay: boolean; level: FluteLevel };
export const FLUTE_DEFAULTS: FlutePrefs = { autoplay: true, level: "medium" };

/** AsyncStorage: { autoplay, level }. Same key as the website's localStorage. */
export const FLUTE_PREFS_KEY = "mindkshetra-flute";

export function parseFlutePrefs(raw: string | null | undefined): FlutePrefs {
  try {
    const v = JSON.parse(raw || "{}") as Partial<FlutePrefs>;
    return {
      autoplay: typeof v.autoplay === "boolean" ? v.autoplay : FLUTE_DEFAULTS.autoplay,
      level: FLUTE_LEVELS.includes(v.level as FluteLevel) ? (v.level as FluteLevel) : FLUTE_DEFAULTS.level,
    };
  } catch {
    return { ...FLUTE_DEFAULTS };
  }
}

/**
 * Screens where the flute stays quiet: Care always; sessions and practices
 * that bring their own sound (meditation, japa, prāṇāyāma, sādhana); and
 * onboarding and sign-in.
 */
const QUIET_SCREENS = ["/care", "/japa", "/pranayama", "/sadhana", "/onboarding", "/auth"];

export function fluteQuietOn(pathname: string | null | undefined): boolean {
  if (!pathname) return true;
  // A session, a sleep story, the silent timer, a daily sit; the hub is not.
  if (pathname.startsWith("/meditation/")) return true;
  return QUIET_SCREENS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/* ------------------------------------------- "Something else is playing" */

type HoldListener = (held: boolean) => void;
const holds = new Set<symbol>();
const holdListeners = new Set<HoldListener>();

function emitHold() {
  const held = holds.size > 0;
  holdListeners.forEach((l) => l(held));
}

/**
 * Other sound (a verse, a chapter, a session bed) calls this as it starts and
 * the returned release as it stops. The flute steps aside while any hold is
 * open and comes back after. Calling release twice is harmless.
 */
export function holdFlute(): () => void {
  const id = Symbol("flute-hold");
  holds.add(id);
  emitHold();
  return () => {
    if (holds.delete(id)) emitHold();
  };
}

export function fluteHeld(): boolean {
  return holds.size > 0;
}

export function onFluteHold(cb: HoldListener): () => void {
  holdListeners.add(cb);
  cb(holds.size > 0);
  return () => {
    holdListeners.delete(cb);
  };
}

/* ------------------------------------------------------------------ Words */

/** Where the credit in Settings › Sound links. */
export const FLUTE_CREDIT_URL = "https://www.instagram.com/kiranbaralofficial/";

export const FLUTE_COPY = {
  en: {
    name: "Background flute",
    playing: "Playing softly",
    paused: "Paused",
    play: "Play the background flute",
    pause: "Pause the background flute",
    volume: "Volume",
    low: "Low",
    medium: "Medium",
    high: "High",
    onOpenShort: "Plays softly when you open MindKshetra",
    rule: "Pauses by itself for verses, sessions and videos, and never plays on Care.",
    sound: "Sound",
    creditBy: "Flute:",
    artist: "Kiran Baral",
  },
  hi: {
    name: "पृष्ठभूमि बाँसुरी",
    playing: "धीमे बज रही है",
    paused: "रुकी है",
    play: "पृष्ठभूमि बाँसुरी चलाएँ",
    pause: "पृष्ठभूमि बाँसुरी रोकें",
    volume: "आवाज़",
    low: "धीमी",
    medium: "मध्यम",
    high: "तेज़",
    onOpenShort: "MindKshetra खोलने पर धीमे बजती है",
    rule: "श्लोक, सत्र और वीडियो के लिए अपने-आप रुक जाती है, और देखभाल वाले पेज पर कभी नहीं बजती।",
    sound: "ध्वनि",
    creditBy: "बाँसुरी वादन:",
    artist: "किरण बराल",
  },
} as const;
