import AsyncStorage from "@react-native-async-storage/async-storage";
import { setUsageCountsFlag, usageCountsAllowed } from "@/analytics/usage";
import { normalizeDays } from "@/data/journeys";
import type { PanchangDay, SadhanaLogEntry } from "@/types";

/**
 * Per-journey guest progress: `mindkshetra-journey-<id>` → { completedDays }.
 * One key per journey rather than one blob, matching the web's storage format
 * so the two sides describe device-local progress the same way.
 */
const JOURNEY_KEY_PREFIX = "mindkshetra-journey-";

const KEYS = {
  theme: "mindkshetra-theme",
  lang: "mindkshetra-lang",
  textScale: "mindkshetra-text-scale",
  onboarding: "mindkshetra-onboarding-complete",
  onboardingVersion: "mindkshetra-onboarding-version",
  chatSession: "mindkshetra-chat-session",
  guestProgress: "mindkshetra-guest-progress",
  verseCache: "mindkshetra-verse-cache",
  visitDay: "mindkshetra-visit-day",
  votdToday: "mindkshetra-votd-today",
  journalDrafts: "mindkshetra-journal-drafts",
  timezoneSynced: "mindkshetra-tz-synced",
  sadhanaLog: "mindkshetra-sadhana-log",
  panchangToday: "mindkshetra-panchang-today",
  pushToken: "mindkshetra-push-token",
  notifPrompt: "mindkshetra-notif-prompt",
  milestonesSeen: "mindkshetra-milestones-seen",
  guruSeen: "mindkshetra-guru-seen",
  pendingProgress: "mindkshetra-pending-progress",
  personalization: "mindkshetra-personalization-draft",
  meditationQueue: "mindkshetra-meditation-queue",
  meditationRun: "mindkshetra-meditation-run-foundation-7",
  /** Incognito chart birth payload awaiting createMember after sign-in. */
  pendingAstroSave: "mindkshetra-astro-pending-save",
  japaPrefs: "mindkshetra-japa-prefs",
  japaStats: "mindkshetra-japa-stats",
  chartInviteDismissed: "mindkshetra-chart-invite-dismissed",
  /** Unique IST practice days for guest streak (YYYY-MM-DD[]). */
  guestPracticeDays: "mindkshetra-guest-practice-days",
  /** The last few Gita searches, newest first (this phone only). */
  recentSearches: "mindkshetra-recent-searches",
  /** Every IST day with practice on this phone (the record's calendar). */
  practiceDays: "mindkshetra-practice-days",
  /** First-party usage counts: "0" when the person turned them off. */
  usageCounts: "mindkshetra-usage-counts",
  /** Which build of the first-run walkthrough this phone has been shown. */
  walkthroughVersion: "mindkshetra-walkthrough-version",
} as const;

export type PendingAstroSave = {
  name: string;
  relationship: string;
  dob: string;
  tob: string | null;
  tobUnknown: boolean;
  tobPrecision?: "exact" | "approx" | "unknown";
  tobWindowMinutes?: number;
  gender: string | null;
  placeLabel: string;
  lat: number;
  lng: number;
  ianaTz: string;
  utcOffsetMinutes?: number;
};

export async function getPendingAstroSave(): Promise<PendingAstroSave | null> {
  const raw = await AsyncStorage.getItem(KEYS.pendingAstroSave);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PendingAstroSave;
    if (!parsed?.dob) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function setPendingAstroSave(
  payload: PendingAstroSave
): Promise<void> {
  await AsyncStorage.setItem(KEYS.pendingAstroSave, JSON.stringify(payload));
}

export async function clearPendingAstroSave(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.pendingAstroSave);
}

export async function clearChatSessionId(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.chatSession);
}

/** Settings → Appearance: "system" follows the phone (the default). */
export async function getStoredTheme(): Promise<"dark" | "light" | "system" | null> {
  const v = await AsyncStorage.getItem(KEYS.theme);
  return v === "light" || v === "dark" || v === "system" ? v : null;
}

export async function setStoredTheme(theme: "dark" | "light" | "system"): Promise<void> {
  await AsyncStorage.setItem(KEYS.theme, theme);
}

export async function getStoredLang(): Promise<"en" | "hi" | null> {
  const v = await AsyncStorage.getItem(KEYS.lang);
  return v === "en" || v === "hi" ? v : null;
}

export async function setStoredLang(lang: "en" | "hi"): Promise<void> {
  await AsyncStorage.setItem(KEYS.lang, lang);
}

export async function getStoredTextScale(): Promise<"sm" | "md" | "lg" | null> {
  const v = await AsyncStorage.getItem(KEYS.textScale);
  return v === "sm" || v === "md" || v === "lg" ? v : null;
}

export async function setStoredTextScale(scale: "sm" | "md" | "lg"): Promise<void> {
  await AsyncStorage.setItem(KEYS.textScale, scale);
}

/** Bump when onboarding content/flow changes to re-show once for returning users. */
// v6: 5-step personalization (goals, inspirations, time, journey setup) + auth sheet.
// v7: Krishna dialogue inspirations step + goal/mood icon refresh.
const ONBOARDING_VERSION = 7;

export async function getOnboardingComplete(): Promise<boolean> {
  const storedVersion = await AsyncStorage.getItem(KEYS.onboardingVersion);
  if (storedVersion !== String(ONBOARDING_VERSION)) {
    await AsyncStorage.multiRemove([KEYS.onboarding, KEYS.onboardingVersion]);
    return false;
  }
  const v = await AsyncStorage.getItem(KEYS.onboarding);
  return v === "1";
}

export async function setOnboardingComplete(): Promise<void> {
  await AsyncStorage.multiSet([
    [KEYS.onboarding, "1"],
    [KEYS.onboardingVersion, String(ONBOARDING_VERSION)],
  ]);
}

export async function clearOnboardingComplete(): Promise<void> {
  await AsyncStorage.multiRemove([KEYS.onboarding, KEYS.onboardingVersion]);
}

/**
 * Bump to replay the first-run walkthrough once for everyone. A version and
 * not a boolean, so a reworked tour can be shown again without clearing
 * anything else.
 */
const WALKTHROUGH_VERSION = 1;

export async function getWalkthroughSeen(): Promise<boolean> {
  return (await AsyncStorage.getItem(KEYS.walkthroughVersion)) === String(WALKTHROUGH_VERSION);
}

export async function setWalkthroughSeen(): Promise<void> {
  await AsyncStorage.setItem(KEYS.walkthroughVersion, String(WALKTHROUGH_VERSION));
}

/** Profile -> Help -> Replay the tour. */
export async function clearWalkthroughSeen(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.walkthroughVersion);
}

export async function getChatSessionId(): Promise<string | null> {
  return AsyncStorage.getItem(KEYS.chatSession);
}

export async function setChatSessionId(id: string): Promise<void> {
  await AsyncStorage.setItem(KEYS.chatSession, id);
}

export type GuestProgress = {
  completed: number[];
  cursor?: { chapter: number; verse: number };
  /** Best-effort continue pointer when known (signed-in sync may set this). */
  continueSlokaId?: number | null;
};

export async function getGuestProgress(): Promise<GuestProgress> {
  const raw = await AsyncStorage.getItem(KEYS.guestProgress);
  if (!raw) return { completed: [] };
  try {
    return JSON.parse(raw) as GuestProgress;
  } catch {
    return { completed: [] };
  }
}

export async function setGuestProgress(progress: GuestProgress): Promise<void> {
  await AsyncStorage.setItem(KEYS.guestProgress, JSON.stringify(progress));
}

export async function markGuestComplete(slokaId: number): Promise<void> {
  const p = await getGuestProgress();
  if (!p.completed.includes(slokaId)) {
    p.completed.push(slokaId);
    await setGuestProgress(p);
  }
}

export async function unmarkGuestComplete(slokaId: number): Promise<void> {
  const p = await getGuestProgress();
  const next = p.completed.filter((id) => id !== slokaId);
  if (next.length !== p.completed.length) {
    await setGuestProgress({ ...p, completed: next });
  }
}

export async function setGuestCursor(
  chapter: number,
  verse: number
): Promise<void> {
  const p = await getGuestProgress();
  p.cursor = { chapter, verse };
  await setGuestProgress(p);
}

export async function getPendingProgress(): Promise<number[]> {
  const raw = await AsyncStorage.getItem(KEYS.pendingProgress);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is number => Number.isInteger(id) && id > 0)
      : [];
  } catch {
    return [];
  }
}

export async function queuePendingProgress(slokaId: number): Promise<void> {
  const pending = await getPendingProgress();
  await AsyncStorage.setItem(
    KEYS.pendingProgress,
    JSON.stringify(Array.from(new Set([...pending, slokaId])))
  );
}

export async function clearPendingProgress(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.pendingProgress);
}

/**
 * Wipes account-scoped local state after account deletion. Preferences
 * (theme, language, text scale, onboarding) survive — they belong to the
 * device, not the account.
 */
export async function clearUserLocalState(): Promise<void> {
  await AsyncStorage.multiRemove([
    KEYS.chatSession,
    KEYS.guestProgress,
    KEYS.visitDay,
    KEYS.journalDrafts,
    KEYS.timezoneSynced,
    KEYS.sadhanaLog,
    KEYS.pushToken,
    KEYS.pendingProgress,
    KEYS.pendingAstroSave,
    KEYS.personalization,
    KEYS.meditationQueue,
    KEYS.meditationRun,
    KEYS.milestonesSeen,
    KEYS.japaStats,
    KEYS.recentSearches,
    KEYS.practiceDays,
  ]);
  // Journey runs are one key per journey, so they are swept by prefix.
  await clearAllGuestJourneys();
}

export async function getStoredPushToken(): Promise<string | null> {
  return AsyncStorage.getItem(KEYS.pushToken);
}

export async function setStoredPushToken(token: string): Promise<void> {
  await AsyncStorage.setItem(KEYS.pushToken, token);
}

export async function clearStoredPushToken(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.pushToken);
}

export type NotifPromptState = {
  /** Epoch ms of the last decline of the pre-permission sheet. */
  lastPromptAt: number | null;
  declineCount: number;
};

/** Decline history of the notification pre-permission sheet (device-scoped). */
export async function getNotifPromptState(): Promise<NotifPromptState> {
  const raw = await AsyncStorage.getItem(KEYS.notifPrompt);
  if (!raw) return { lastPromptAt: null, declineCount: 0 };
  try {
    const parsed = JSON.parse(raw) as Partial<NotifPromptState>;
    return {
      lastPromptAt:
        typeof parsed.lastPromptAt === "number" ? parsed.lastPromptAt : null,
      declineCount:
        typeof parsed.declineCount === "number" ? parsed.declineCount : 0,
    };
  } catch {
    return { lastPromptAt: null, declineCount: 0 };
  }
}

export async function setNotifPromptState(
  state: NotifPromptState
): Promise<void> {
  await AsyncStorage.setItem(KEYS.notifPrompt, JSON.stringify(state));
}

/** Local calendar date (device zone) as YYYY-MM-DD. */
export function localDayStamp(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * Asia/Kolkata civil day as YYYY-MM-DD — matches the server's New Delhi
 * reference sky for panchang / VOTD freshness (not the device zone).
 */
export function istDayStamp(now = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const y = parts.find((p) => p.type === "year")?.value;
    const m = parts.find((p) => p.type === "month")?.value;
    const d = parts.find((p) => p.type === "day")?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    /* fall through */
  }
  return localDayStamp(now);
}

/** Returns the stored day stamp for the last recorded visit (or null). */
export async function getVisitDay(): Promise<string | null> {
  return AsyncStorage.getItem(KEYS.visitDay);
}

export async function setVisitDay(day: string): Promise<void> {
  await AsyncStorage.setItem(KEYS.visitDay, day);
}

/** `${userId}:${tz}` stamp of the last timezone written to preferences. */
export async function getTimezoneSynced(): Promise<string | null> {
  return AsyncStorage.getItem(KEYS.timezoneSynced);
}

export async function setTimezoneSynced(stamp: string): Promise<void> {
  await AsyncStorage.setItem(KEYS.timezoneSynced, stamp);
}

export type StoredVotd = {
  id: number;
  ref: string;
  date: string;
  /** Present when the day's verse was moon-driven. */
  nakshatra?: string;
  /** The IST day the verse was chosen for. */
  day?: string;
  /** Where that day's short video is published (it may not exist yet). */
  reelUrl?: string;
};

/** Day-scoped cache of the server verse of the day (offline fallback). */
export async function getStoredVotd(): Promise<StoredVotd | null> {
  const raw = await AsyncStorage.getItem(KEYS.votdToday);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredVotd;
  } catch {
    return null;
  }
}

export async function setStoredVotd(votd: StoredVotd): Promise<void> {
  await AsyncStorage.setItem(KEYS.votdToday, JSON.stringify(votd));
}

/** Practice sessions logged with no Supabase session; replayed on upgrade. */
export async function getSadhanaLog(): Promise<SadhanaLogEntry[]> {
  const raw = await AsyncStorage.getItem(KEYS.sadhanaLog);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SadhanaLogEntry[]) : [];
  } catch {
    return [];
  }
}

export async function appendSadhanaLog(entry: SadhanaLogEntry): Promise<void> {
  const log = await getSadhanaLog();
  log.push(entry);
  await AsyncStorage.setItem(KEYS.sadhanaLog, JSON.stringify(log));
}

export async function clearSadhanaLog(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.sadhanaLog);
}

/* ------------------------------------------------------------------ */
/* Guest journey runs.                                                 */
/*                                                                     */
/* Mobile had none of this: a signed-out person's path days lived only  */
/* in component state and were gone at the next launch. These four      */
/* helpers are the device-local half of the journeys engine — the sign- */
/* in merge in AuthContext replays them through /api/journeys/merge.    */
/*                                                                     */
/* The meditation course keeps its own completion queue rather than     */
/* folding in here: those rows carry mood before/after and a duration,  */
/* which a journey run has nowhere to put.                              */
/* ------------------------------------------------------------------ */

function journeyKey(journeyId: string): string {
  return `${JOURNEY_KEY_PREFIX}${journeyId}`;
}

export async function getGuestJourneyDays(
  journeyId: string,
  daysCount: number
): Promise<number[]> {
  const raw = await AsyncStorage.getItem(journeyKey(journeyId));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as { completedDays?: unknown };
    return normalizeDays(parsed.completedDays, daysCount);
  } catch {
    return [];
  }
}

export async function setGuestJourneyDays(
  journeyId: string,
  completedDays: number[]
): Promise<void> {
  await AsyncStorage.setItem(
    journeyKey(journeyId),
    JSON.stringify({ completedDays })
  );
}

/** Add one day and return the updated, sorted list. */
export async function markGuestJourneyDay(
  journeyId: string,
  day: number,
  daysCount: number
): Promise<number[]> {
  const prior = await getGuestJourneyDays(journeyId, daysCount);
  const next = normalizeDays([...prior, day], daysCount);
  await setGuestJourneyDays(journeyId, next);
  return next;
}

/**
 * Every guest journey on this device, for the sign-in merge. The day count is
 * generously capped here because the catalog is not in hand at merge time —
 * the server re-validates each list against the real journey.
 */
export async function getAllGuestJourneys(): Promise<
  Array<{ journeyId: string; completedDays: number[] }>
> {
  const keys = await AsyncStorage.getAllKeys();
  const mine = keys.filter((k) => k.startsWith(JOURNEY_KEY_PREFIX));
  if (!mine.length) return [];
  const out: Array<{ journeyId: string; completedDays: number[] }> = [];
  for (const key of mine) {
    const journeyId = key.slice(JOURNEY_KEY_PREFIX.length);
    if (!journeyId) continue;
    const completedDays = await getGuestJourneyDays(journeyId, 400);
    if (completedDays.length) out.push({ journeyId, completedDays });
  }
  return out;
}

export async function clearGuestJourney(journeyId: string): Promise<void> {
  await AsyncStorage.removeItem(journeyKey(journeyId));
}

export async function clearAllGuestJourneys(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  const mine = keys.filter((k) => k.startsWith(JOURNEY_KEY_PREFIX));
  if (mine.length) await AsyncStorage.multiRemove(mine);
}

/**
 * Milestone keys this device has already shown. `null` means the ledger has
 * never been written — a first read backfills silently rather than announcing
 * a long history all at once.
 */
export async function getMilestonesSeen(): Promise<string[] | null> {
  const raw = await AsyncStorage.getItem(KEYS.milestonesSeen);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((k): k is string => typeof k === "string")
      : null;
  } catch {
    return null;
  }
}

export async function setMilestonesSeen(keys: string[]): Promise<void> {
  await AsyncStorage.setItem(
    KEYS.milestonesSeen,
    JSON.stringify(Array.from(new Set(keys)))
  );
}

export type StoredPanchang = { date: string; payload: PanchangDay; /** "lat,lng" of the Panchang city it was cast for. */ city?: string };

/** Day-scoped cache of the daily panchang (offline fallback, like votdToday). */
export async function getStoredPanchang(): Promise<StoredPanchang | null> {
  const raw = await AsyncStorage.getItem(KEYS.panchangToday);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredPanchang;
  } catch {
    return null;
  }
}

export async function setStoredPanchang(entry: StoredPanchang): Promise<void> {
  await AsyncStorage.setItem(KEYS.panchangToday, JSON.stringify(entry));
}

/** slokaId 0: a reflection that belongs to no verse. */
export type JournalDraft = { slokaId: number; text: string; at: number; kind?: "verse" | "reflection" | "gratitude" | "insight" };

export async function getJournalDrafts(): Promise<JournalDraft[]> {
  const raw = await AsyncStorage.getItem(KEYS.journalDrafts);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as JournalDraft[]) : [];
  } catch {
    return [];
  }
}

export async function addJournalDraft(
  slokaId: number,
  text: string,
  kind?: JournalDraft["kind"]
): Promise<void> {
  const drafts = await getJournalDrafts();
  drafts.push({ slokaId, text, at: Date.now(), ...(kind ? { kind } : {}) });
  await AsyncStorage.setItem(KEYS.journalDrafts, JSON.stringify(drafts));
}

export async function removeJournalDrafts(
  predicate: (draft: JournalDraft) => boolean
): Promise<void> {
  const drafts = await getJournalDrafts();
  const remaining = drafts.filter((d) => !predicate(d));
  await AsyncStorage.setItem(KEYS.journalDrafts, JSON.stringify(remaining));
}

/* ------------------------------------------------------------------ */
/* Verse cache.                                                        */
/*                                                                     */
/* Every verse open used to read, JSON.parse, mutate, stringify and    */
/* rewrite the full 40-entry blob synchronously with the navigation.   */
/* The map now lives in memory (loaded from AsyncStorage once) and     */
/* persistence is debounced ~500ms trailing, so rapid verse-to-verse   */
/* browsing costs one write instead of one per open. Reads always see  */
/* the in-memory copy immediately.                                     */
/* ------------------------------------------------------------------ */

const VERSE_CACHE_LIMIT = 40;
const VERSE_CACHE_FLUSH_MS = 500;

type VerseCacheMap = Record<string, { at: number; payload: unknown }>;

let verseCache: VerseCacheMap | null = null;
let verseCacheLoading: Promise<VerseCacheMap> | null = null;
let verseCacheFlushTimer: ReturnType<typeof setTimeout> | null = null;

async function loadVerseCache(): Promise<VerseCacheMap> {
  if (verseCache) return verseCache;
  if (!verseCacheLoading) {
    verseCacheLoading = AsyncStorage.getItem(KEYS.verseCache)
      .then((raw) => {
        if (!verseCache) {
          try {
            verseCache = raw ? (JSON.parse(raw) as VerseCacheMap) : {};
          } catch {
            verseCache = {};
          }
        }
        return verseCache;
      })
      .catch(() => {
        verseCache = verseCache ?? {};
        return verseCache;
      });
  }
  return verseCacheLoading;
}

function scheduleVerseCacheFlush(): void {
  if (verseCacheFlushTimer) clearTimeout(verseCacheFlushTimer);
  verseCacheFlushTimer = setTimeout(() => {
    verseCacheFlushTimer = null;
    if (!verseCache) return;
    AsyncStorage.setItem(KEYS.verseCache, JSON.stringify(verseCache)).catch(
      () => {
        // A failed flush costs offline reuse of recent verses, nothing more —
        // the in-memory copy still serves this session.
      }
    );
  }, VERSE_CACHE_FLUSH_MS);
}

export async function cacheVerse(id: number, payload: unknown): Promise<void> {
  const map = await loadVerseCache();
  map[String(id)] = { at: Date.now(), payload };
  const keys = Object.keys(map);
  if (keys.length > VERSE_CACHE_LIMIT) {
    const sorted = keys.sort((a, b) => (map[a].at ?? 0) - (map[b].at ?? 0));
    for (const k of sorted.slice(0, keys.length - VERSE_CACHE_LIMIT)) {
      delete map[k];
    }
  }
  scheduleVerseCacheFlush();
}

export async function getCachedVerse<T>(id: number): Promise<T | null> {
  const map = await loadVerseCache();
  return (map[String(id)]?.payload as T | undefined) ?? null;
}

export type JapaTarget = 27 | 54 | 108;
export type JapaMode = "assisted" | "self";

export type JapaPrefs = {
  mantraId: string;
  customNaam: string;
  target: JapaTarget;
  mode: JapaMode;
};

const DEFAULT_JAPA_PREFS: JapaPrefs = {
  mantraId: "om",
  customNaam: "",
  target: 108,
  mode: "self",
};

export async function getJapaPrefs(): Promise<JapaPrefs> {
  const raw = await AsyncStorage.getItem(KEYS.japaPrefs);
  if (!raw) return { ...DEFAULT_JAPA_PREFS };
  try {
    const parsed = JSON.parse(raw) as Partial<JapaPrefs>;
    const target =
      parsed.target === 27 || parsed.target === 54 || parsed.target === 108
        ? parsed.target
        : 108;
    const mode = parsed.mode === "assisted" ? "assisted" : "self";
    return {
      mantraId:
        typeof parsed.mantraId === "string" && parsed.mantraId
          ? parsed.mantraId
          : "om",
      customNaam:
        typeof parsed.customNaam === "string" ? parsed.customNaam : "",
      target,
      mode,
    };
  } catch {
    return { ...DEFAULT_JAPA_PREFS };
  }
}

export async function setJapaPrefs(prefs: JapaPrefs): Promise<void> {
  await AsyncStorage.setItem(KEYS.japaPrefs, JSON.stringify(prefs));
}

/**
 * Device-local japa tally: lifetime beads (for milestones/insight) plus a
 * per-day count that rolls over at the local midnight. Lifetime malas are
 * derived as floor(beads / 108) rather than stored, so the two never drift.
 */
export type JapaStats = {
  lifetimeBeads: number;
  dayStamp: string;
  dayBeads: number;
};

export async function getJapaStats(): Promise<JapaStats> {
  const today = localDayStamp();
  const raw = await AsyncStorage.getItem(KEYS.japaStats);
  if (!raw) return { lifetimeBeads: 0, dayStamp: today, dayBeads: 0 };
  try {
    const p = JSON.parse(raw) as Partial<JapaStats>;
    const lifetimeBeads =
      typeof p.lifetimeBeads === "number" && p.lifetimeBeads >= 0
        ? Math.floor(p.lifetimeBeads)
        : 0;
    const sameDay = p.dayStamp === today;
    const dayBeads =
      sameDay && typeof p.dayBeads === "number" && p.dayBeads >= 0
        ? Math.floor(p.dayBeads)
        : 0;
    return { lifetimeBeads, dayStamp: today, dayBeads };
  } catch {
    return { lifetimeBeads: 0, dayStamp: today, dayBeads: 0 };
  }
}

/** Add a completed session's beads to the lifetime + today tallies. */
export async function recordJapaBeads(count: number): Promise<JapaStats> {
  const cur = await getJapaStats();
  if (!Number.isFinite(count) || count <= 0) return cur;
  const next: JapaStats = {
    lifetimeBeads: cur.lifetimeBeads + Math.floor(count),
    dayStamp: localDayStamp(),
    dayBeads: cur.dayBeads + Math.floor(count),
  };
  await AsyncStorage.setItem(KEYS.japaStats, JSON.stringify(next));
  return next;
}

export async function getChartInviteDismissed(): Promise<boolean> {
  const v = await AsyncStorage.getItem(KEYS.chartInviteDismissed);
  return v === "1";
}

export async function setChartInviteDismissed(): Promise<void> {
  await AsyncStorage.setItem(KEYS.chartInviteDismissed, "1");
}

/** Unique IST calendar days the guest practiced (YYYY-MM-DD). */
export async function getGuestPracticeDays(): Promise<string[]> {
  const raw = await AsyncStorage.getItem(KEYS.guestPracticeDays);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((d): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d))
      .sort();
  } catch {
    return [];
  }
}

/**
 * Mark today (IST) as a practice day. Idempotent per day.
 * Returns current consecutive streak ending today (or 0 if today not practiced).
 */
export async function recordGuestPracticeDay(
  now = new Date()
): Promise<{ days: string[]; current: number }> {
  void recordPracticeDay(now);
  const today = istDayStamp(now);
  const prev = await getGuestPracticeDays();
  const days = prev.includes(today) ? prev : [...prev, today].sort();
  if (days.length !== prev.length) {
    await AsyncStorage.setItem(KEYS.guestPracticeDays, JSON.stringify(days));
  }
  return { days, current: guestStreakFromDays(days, today) };
}

export async function getGuestStreakCurrent(
  now = new Date()
): Promise<number> {
  const today = istDayStamp(now);
  const days = await getGuestPracticeDays();
  return guestStreakFromDays(days, today);
}

/** Consecutive IST days ending on `today` (or yesterday if today empty → 0). */
export function guestStreakFromDays(days: string[], today: string): number {
  const set = new Set(days);
  if (!set.has(today)) return 0;
  let n = 0;
  let cursor = today;
  while (set.has(cursor)) {
    n += 1;
    cursor = addIstDays(cursor, -1);
  }
  return n;
}

function addIstDays(isoDay: string, delta: number): string {
  const [y, m, d] = isoDay.split("-").map(Number);
  const utc = Date.UTC(y, m - 1, d) + delta * 86400000;
  const dt = new Date(utc);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export async function clearGuestPracticeDays(): Promise<void> {
  await AsyncStorage.removeItem(KEYS.guestPracticeDays);
}


/* ------------------------------------------------------------- Search */

const RECENT_SEARCH_MAX = 6;

export async function getRecentSearches(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.recentSearches);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string").slice(0, RECENT_SEARCH_MAX) : [];
  } catch {
    return [];
  }
}

export async function addRecentSearch(term: string): Promise<string[]> {
  const t = term.trim();
  if (!t) return getRecentSearches();
  const current = await getRecentSearches();
  const next = [t, ...current.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, RECENT_SEARCH_MAX);
  try {
    await AsyncStorage.setItem(KEYS.recentSearches, JSON.stringify(next));
  } catch {
    /* recent searches are a convenience */
  }
  return next;
}

/* ------------------------------------------------------ Practice days */

/** Unique IST days with any practice on this phone, oldest first. */
export async function getPracticeDays(): Promise<string[]> {
  const raw = await AsyncStorage.getItem(KEYS.practiceDays);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((d): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)).sort()
      : [];
  } catch {
    return [];
  }
}

/** Mark today as practised. Idempotent; keeps about thirteen months. */
export async function recordPracticeDay(now = new Date()): Promise<void> {
  const today = istDayStamp(now);
  const days = await getPracticeDays();
  if (days.includes(today)) return;
  const next = [...days, today].sort().slice(-400);
  await AsyncStorage.setItem(KEYS.practiceDays, JSON.stringify(next));
}

/* ------------------------------------------------------- Usage counts */

/** Read once at launch; events check the cached value synchronously. */
export async function loadUsageCounts(): Promise<boolean> {
  let on = true;
  try {
    on = (await AsyncStorage.getItem(KEYS.usageCounts)) !== "0";
  } catch {
    on = true;
  }
  setUsageCountsFlag(on);
  return on;
}

export { usageCountsAllowed };

export async function setUsageCounts(on: boolean): Promise<void> {
  setUsageCountsFlag(on);
  await AsyncStorage.setItem(KEYS.usageCounts, on ? "1" : "0");
}

/**
 * The dot on the Om Swami button is shown until the slides have been watched
 * through to the end. Deliberately one-shot: a badge that comes back would be
 * nagging, and this is a dedication, not a feature to drive.
 *
 * A storage failure counts as seen. A dot that can never be cleared is worse
 * than no dot at all.
 */
export async function getGuruSeen(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEYS.guruSeen)) === "1";
  } catch {
    return true;
  }
}

export async function setGuruSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.guruSeen, "1");
  } catch {
    /* nothing to do: the dot simply stays until storage works */
  }
}
