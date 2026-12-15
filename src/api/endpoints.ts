import { apiFetch, getApiUrl } from "@/api/client";
import { usageCountsAllowed } from "@/analytics/usage";
import type { Milestone } from "@/data/milestones";
import type {
  AstrologyMember,
  Citation,
  CompatibilityResult,
  JournalEntry,
  PanchangDay,
  PracticeStreak,
  SadhanaLogEntry,
  SadhanaPractice,
  SadhanaStreak,
  Sloka,
  Streak,
} from "@/types";
import {
  extractPredictionsText,
  type PredictionsText,
  type HousesText,
} from "@/types/astrology";

function normalizeSlokaList(data: unknown): { slokas: Sloka[]; total: number } {
  if (Array.isArray(data)) {
    return { slokas: data as Sloka[], total: data.length };
  }
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj.slokas)) {
      return {
        slokas: obj.slokas as Sloka[],
        total: Number(obj.total ?? obj.slokas.length),
      };
    }
    if (Array.isArray(obj.results)) {
      return {
        slokas: obj.results as Sloka[],
        total: obj.results.length,
      };
    }
  }
  return { slokas: [], total: 0 };
}

export type VerseSearchResult = {
  results: Sloka[];
  nearest: Sloka[];
  didYouMean: string[];
};

function normalizeVerseSearch(data: unknown): VerseSearchResult {
  if (Array.isArray(data)) {
    return { results: data as Sloka[], nearest: [], didYouMean: [] };
  }
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    if (Array.isArray(obj.results)) {
      return {
        results: obj.results as Sloka[],
        nearest: Array.isArray(obj.nearest) ? (obj.nearest as Sloka[]) : [],
        didYouMean: Array.isArray(obj.didYouMean)
          ? (obj.didYouMean as string[])
          : [],
      };
    }
    if (Array.isArray(obj.slokas)) {
      return {
        results: obj.slokas as Sloka[],
        nearest: [],
        didYouMean: [],
      };
    }
  }
  return { results: [], nearest: [], didYouMean: [] };
}

export const contentApi = {
  slokas: async (params?: { q?: string; chapter?: number; limit?: number }) => {
    const sp = new URLSearchParams();
    if (params?.q) sp.set("q", params.q);
    if (params?.chapter != null) sp.set("chapter", String(params.chapter));
    if (params?.limit != null) sp.set("limit", String(params.limit));
    const q = sp.toString();
    const data = await apiFetch<unknown>(`/api/slokas${q ? `?${q}` : ""}`);
    return normalizeSlokaList(data);
  },
  /** Full verse search payload (results + nearest + didYouMean). */
  searchVerses: async (q: string): Promise<VerseSearchResult> => {
    const data = await apiFetch<unknown>(
      `/api/slokas?q=${encodeURIComponent(q.trim())}`
    );
    return normalizeVerseSearch(data);
  },
  sloka: (id: number) => apiFetch<Sloka>(`/api/slokas/${id}`),
  story: (id: number, lang: "en" | "hi") =>
    apiFetch<{ story: string | null; language?: string }>(
      `/api/slokas/${id}/story?lang=${lang}`
    ),
  /** First visit / refresh — server generates when no quality story is cached. */
  generateStory: (id: number, lang: "en" | "hi", regenerate = false) =>
    apiFetch<{ story: string | null; language?: string; error?: string }>(
      `/api/slokas/${id}/story?lang=${lang}`,
      {
        method: "POST",
        body: JSON.stringify({ regenerate }),
      }
    ),
  moods: async () => {
    const data = await apiFetch<unknown>("/api/moods");
    if (Array.isArray(data)) {
      return { moods: data as { id: string; label: string; labelHi?: string }[] };
    }
    if (data && typeof data === "object" && Array.isArray((data as { moods?: unknown }).moods)) {
      return data as {
        moods: { id: string; label: string; labelHi?: string }[];
      };
    }
    return { moods: [] };
  },
  moodSlokas: (id: string) =>
    apiFetch<{ slokas: Sloka[] }>(`/api/moods/${id}/slokas`),
  /** Chart-aware mood ordering for a saved member (fail-soft on clients). */
  moodOrder: (memberId: string) =>
    apiFetch<{ order: string[] }>("/api/moods/order", {
      method: "POST",
      body: JSON.stringify({ memberId }),
    }),
};

export const userApi = {
  favorites: () => apiFetch<{ slokas: Sloka[] }>("/api/favorites"),
  favoriteStatus: (slokaId: number) =>
    apiFetch<{ saved: boolean }>(`/api/favorites?slokaId=${slokaId}`),
  addFavorite: (slokaId: number) =>
    apiFetch<{ ok: boolean }>("/api/favorites", {
      method: "POST",
      body: JSON.stringify({ slokaId }),
    }),
  removeFavorite: (slokaId: number) =>
    apiFetch<{ ok: boolean }>(`/api/favorites?slokaId=${slokaId}`, {
      method: "DELETE",
    }),
  journal: (kind?: string) =>
    apiFetch<{ entries: JournalEntry[] }>(
      `/api/journal${kind ? `?kind=${encodeURIComponent(kind)}` : ""}`
    ),
  addJournal: (
    slokaIdOrReflection: number | string,
    reflectionOrOpts?: string | { slokaId?: number; kind?: string }
  ) => {
    // Back-compat: addJournal(slokaId, text) OR addJournal(text, opts)
    if (typeof slokaIdOrReflection === "number") {
      return apiFetch<{ id: number | string; kind?: string }>("/api/journal", {
        method: "POST",
        body: JSON.stringify({
          slokaId: slokaIdOrReflection,
          reflection: String(reflectionOrOpts ?? ""),
          kind: "verse",
        }),
      });
    }
    const opts =
      typeof reflectionOrOpts === "object" && reflectionOrOpts
        ? reflectionOrOpts
        : {};
    return apiFetch<{ id: number | string; kind?: string }>("/api/journal", {
      method: "POST",
      body: JSON.stringify({
        reflection: slokaIdOrReflection,
        slokaId: opts.slokaId,
        kind: opts.kind ?? (opts.slokaId != null ? "verse" : "reflection"),
      }),
    });
  },
  /**
   * Share / unshare a journal reflection with sangha.
   * API visibility is `shared` | `private`; `community` is accepted as an alias for `shared`.
   * Kill switch: sharing while paused → 503 — callers should fail soft.
   */
  shareJournal: (
    id: number | string,
    visibility: "community" | "shared" | "private",
    language?: "en" | "hi"
  ) => {
    const apiVisibility = visibility === "community" ? "shared" : visibility;
    return apiFetch<{
      shared?: boolean;
      held?: boolean;
      crisis?: boolean;
      message?: string;
      error?: string;
    }>(`/api/journal/${id}`, {
      method: "PATCH",
      body: JSON.stringify({
        visibility: apiVisibility,
        ...(language ? { language } : {}),
      }),
    });
  },
  /** Remove one journal entry (members; the owner only). */
  deleteJournal: (id: number | string) =>
    apiFetch<{ ok: boolean }>(`/api/journal/${id}`, { method: "DELETE" }),
  /** Thin wrapper — 503 when COMMUNITY_REPORTS_ENABLED is paused. */
  report: (contentType: string, contentId: string, reason?: string) =>
    apiFetch<{ ok: boolean }>("/api/report", {
      method: "POST",
      body: JSON.stringify({
        contentType,
        contentId,
        ...(reason ? { reason } : {}),
      }),
    }),
  blocks: () =>
    apiFetch<{ blocks: { blocked_user_id: string; created_at: string }[] }>(
      "/api/blocks"
    ),
  block: (blockedUserId: string) =>
    apiFetch<{ ok: boolean }>("/api/blocks", {
      method: "POST",
      body: JSON.stringify({ blockedUserId }),
    }),
  unblock: (blockedUserId: string) =>
    apiFetch<{ ok: boolean }>("/api/blocks", {
      method: "DELETE",
      body: JSON.stringify({ blockedUserId }),
    }),
  verseReflections: (slokaId: number) =>
    apiFetch<{
      reflections: Array<{
        id: string;
        reflection: string;
        sharedAt: string | null;
        author: { handle: string; displayName: string | null } | null;
      }>;
    }>(`/api/slokas/${slokaId}/reflections`),
  streak: () => apiFetch<Streak>("/api/account/streak"),
  recordVisit: (timezone?: string) =>
    apiFetch<Streak>("/api/account/streak", {
      method: "POST",
      body: JSON.stringify(timezone ? { timezone } : {}),
    }),
  preferences: () =>
    apiFetch<{
      votdEmailEnabled?: boolean;
      notifDailyVerse?: boolean;
      notifDailyVerseHour?: number;
      notifStreakReminder?: boolean;
      displayName?: string;
      email?: string | null;
      [key: string]: unknown;
    }>("/api/account/preferences"),
  updatePreferences: (body: Record<string, unknown>) =>
    apiFetch<{
      votdEmailEnabled?: boolean;
      notifDailyVerse?: boolean;
      notifDailyVerseHour?: number;
      notifStreakReminder?: boolean;
      [key: string]: unknown;
    }>("/api/account/preferences", {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  exportData: () => apiFetch<Record<string, unknown>>("/api/account/export"),
  deleteAccount: () =>
    apiFetch<{ ok: boolean }>("/api/account/delete", { method: "POST" }),
  completeOnboarding: (body: Record<string, unknown>) =>
    apiFetch<{
      ok: boolean;
      goals?: string[];
      onboardingCompletedAt?: string;
    }>("/api/account/onboarding/complete", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  achievements: () =>
    apiFetch<{
      seeker: {
        rankKey: string;
        level: number;
        labelEn: string;
        labelHi: string;
      };
      achievements: Array<{
        id: string;
        progress: number;
        target: number;
        unlocked: boolean;
        unlockedAt: string | null;
        motif: string;
        nameEn: string;
        nameHi: string;
        lineEn: string;
        lineHi: string;
      }>;
    }>("/api/account/achievements"),
  progressSummary: (range: "daily" | "weekly" | "monthly" | "yearly" = "monthly") =>
    apiFetch<{
      range: string;
      sessions: number;
      durationMinutes: number;
      mantras: number;
      meditationSits: number;
      versesCompleted: number;
      journalEntries: number;
      distribution: {
        meditation: number;
        japa: number;
        reading: number;
        other: number;
      };
      visitStreak: { current: number; longest: number };
      seeker?: {
        rankKey: string;
        level: number;
        labelEn: string;
        labelHi: string;
      };
    }>(`/api/account/progress-summary?range=${range}`),
};

export const accountApi = {
  /**
   * Quiet milestones, private to their own user. Signed-out callers get
   * `{ guest: true }` rather than a 401, and compute the same shape locally.
   */
  milestones: () =>
    apiFetch<{
      guest: boolean;
      milestones?: Milestone[];
      next?: Milestone | null;
      summary?: {
        visitCurrent: number;
        visitLongest: number;
        versesRead: number;
        totalVerses: number;
        japaLifetimeCount: number;
      };
    }>("/api/account/milestones"),
};

export const votdApi = {
  status: () =>
    apiFetch<{
      configured: boolean;
      enabled: boolean;
      testingMode?: boolean;
    }>("/api/votd/email"),
  send: () =>
    apiFetch<{ ok: boolean; ref?: string; to?: string }>("/api/votd/email", {
      method: "POST",
    }),
  /**
   * Server-authoritative verse of the day — never derive it from the clock.
   * `nakshatra` is present when the day's pick was moon-driven (provenance
   * context, not causation).
   * `offset` (e.g. -1 / -2) matches the web home carousel days.
   * `full` includes the sloka body so the client can skip a second fetch.
   */
  today: (opts?: { offset?: number; full?: boolean }) => {
    const params = new URLSearchParams();
    if (opts?.offset != null && opts.offset !== 0) {
      params.set("offset", String(opts.offset));
    }
    if (opts?.full) params.set("full", "1");
    const q = params.toString();
    return apiFetch<{
      id: number;
      ref: string;
      date: string;
      /** The IST day the verse was chosen for (newer servers). */
      day?: string;
      offset?: number;
      nakshatra?: string;
      /** That day's short video; 404 until the 08:00 IST render (newer servers). */
      reelUrl?: string;
      sloka?: import("@/types").Sloka;
    }>(`/api/votd/today${q ? `?${q}` : ""}`);
  },
};

export const eventsApi = {
  /** Fire-and-forget; callers must never await this on a user-facing path. */
  send: (name: string, props?: Record<string, unknown>, opts?: { essential?: boolean }) =>
    !opts?.essential && !usageCountsAllowed()
      ? Promise.resolve({ ok: false })
      : apiFetch<{ ok: boolean }>("/api/events", {
      method: "POST",
      body: JSON.stringify(props ? { name, props } : { name }),
    }).catch(() => ({ ok: false })),
};

export const journeysApi = {
  /** Catalog summaries, no day bodies — the 21-day arcs carry guided scripts. */
  catalog: () =>
    apiFetch<{
      journeys: Array<{
        id: string;
        kind: "scripture" | "meditation";
        unlock: "chain" | "open";
        daysCount: number;
        title: { en: string; hi: string };
        intro: { en: string; hi: string };
      }>;
    }>("/api/journeys"),
  /** Guests get `{ guest: true }` with an empty run, not a 401. */
  run: (journeyId: string) =>
    apiFetch<{
      journeyId: string;
      currentDay: number;
      completedDays: number[];
      guest?: boolean;
    }>(`/api/journeys/${encodeURIComponent(journeyId)}/run`),
  /** 409 means the day is locked — the server enforces the chain, not the client. */
  markDay: (journeyId: string, day: number) =>
    apiFetch<{ currentDay?: number; completedDays?: number[] }>(
      `/api/journeys/${encodeURIComponent(journeyId)}/run`,
      { method: "POST", body: JSON.stringify({ day }) }
    ),
  /** Replay of device-local runs on sign-in; idempotent, the server dedupes. */
  merge: (journeys: Array<{ journeyId: string; completedDays: number[] }>) =>
    apiFetch<{ ok: boolean; merged?: number }>("/api/journeys/merge", {
      method: "POST",
      body: JSON.stringify({ journeys }),
    }),
};

export const pathsApi = {
  /**
   * Repointed at the journeys route, which is the same write with server-side
   * unlock enforcement. `/api/paths/[id]/run` still exists as a forwarder for
   * one release, so an older build keeps working; new calls skip the hop.
   */
  markDay: (pathId: string, day: number) => journeysApi.markDay(pathId, day),
};

export const meditationApi = {
  progress: (program = "sitting-course") =>
    apiFetch<{
      currentDay: number;
      completedDays: number[];
      guest?: boolean;
      streak: { current: number; longest: number } | null;
    }>(`/api/meditation/progress?program=${encodeURIComponent(program)}`),
  complete: (body: {
    sessionId: string;
    moodBefore?: number | null;
    moodAfter?: number | null;
    durationSec?: number;
    clientRef: string;
    timezone?: string;
  }) =>
    apiFetch<{
      ok: boolean;
      progress: { currentDay: number; completedDays: number[] };
      streak: { current: number; longest: number };
      milestone?: 7 | 21 | 45 | null;
    }>("/api/meditation/complete", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  merge: (completions: unknown[], timezone?: string) =>
    apiFetch<{ ok: boolean; merged: number }>("/api/meditation/merge", {
      method: "POST",
      body: JSON.stringify({ completions, timezone }),
    }),
};

export const pushApi = {
  /** Upserts — works authed or anonymous (token rows re-home on upgrade). */
  register: (body: {
    expoPushToken: string;
    platform: "ios" | "android";
    appVersion: string;
  }) =>
    apiFetch<{ ok: boolean }>("/api/account/push-tokens", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  unregister: (body: { expoPushToken: string }) =>
    apiFetch<{ ok: boolean }>("/api/account/push-tokens", {
      method: "DELETE",
      body: JSON.stringify(body),
    }),
};

export type NotificationPreferences = {
  pushEnabled: boolean;
  dailyVerse: boolean;
  streakReminder: boolean;
  continueReading: boolean;
  astrologyAlerts: boolean;
  reflections: boolean;
  weeklyDigestEmail: boolean;
  /** Opt-in named festival + Ekadashi push (default off). */
  festivalReminders: boolean;
  /** Local hour of day the daily verse goes out, 4–21. */
  sendHourLocal: number;
};

export const notificationPrefsApi = {
  /** Auth required; the server creates defaults on first read. */
  get: () =>
    apiFetch<NotificationPreferences>("/api/account/notification-preferences"),
  update: (body: Partial<NotificationPreferences>) =>
    apiFetch<NotificationPreferences>(
      "/api/account/notification-preferences",
      { method: "PATCH", body: JSON.stringify(body) }
    ),
};

type ProgressApiRaw = {
  completedIds?: number[];
  completed?: number[];
  cursor?: {
    slokaId?: number;
    chapter?: number;
    verse?: number;
    updatedAt?: string;
  } | null;
  continueSlokaId?: number | null;
};

export type ProgressView = {
  completed: number[];
  cursor?: { chapter: number; verse: number; slokaId?: number };
  continueSlokaId?: number | null;
};

function normalizeProgress(data: ProgressApiRaw): ProgressView {
  const completed = (data.completedIds ?? data.completed ?? [])
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);

  let cursor: ProgressView["cursor"];
  if (data.cursor?.chapter != null && data.cursor?.verse != null) {
    cursor = {
      chapter: Number(data.cursor.chapter),
      verse: Number(data.cursor.verse),
      slokaId: data.cursor.slokaId,
    };
  } else if (data.cursor?.slokaId != null && data.cursor?.chapter != null) {
    // Server may omit verse on older deploys — chapter alone still drives Continue.
    cursor = {
      chapter: Number(data.cursor.chapter),
      verse: Number(data.cursor.verse ?? 1),
      slokaId: Number(data.cursor.slokaId),
    };
  }

  return {
    completed,
    cursor,
    continueSlokaId: data.continueSlokaId ?? null,
  };
}

export const progressApi = {
  get: async () => {
    const data = await apiFetch<ProgressApiRaw>("/api/progress");
    return normalizeProgress(data);
  },
  complete: (slokaId: number, completed = true) =>
    apiFetch<{ ok: boolean }>("/api/progress/complete", {
      method: "POST",
      body: JSON.stringify({ slokaId, completed }),
    }),
  setCursor: (slokaId: number) =>
    apiFetch<{ ok: boolean }>("/api/progress/cursor", {
      method: "PUT",
      body: JSON.stringify({ slokaId }),
    }),
  merge: (completed: number[]) =>
    apiFetch<{ ok: boolean }>("/api/progress/merge", {
      method: "POST",
      body: JSON.stringify({ completedIds: completed }),
    }),
};

function coordQuery(at?: { lat: number; lng: number } | null): string {
  if (!at) return "";
  return `lat=${at.lat.toFixed(4)}&lng=${at.lng.toFixed(4)}`;
}

export const panchangApi = {
  /** The person's Panchang city when chosen; the server defaults to New Delhi. */
  today: (at?: { lat: number; lng: number } | null) => {
    const q = coordQuery(at);
    return apiFetch<PanchangDay>(`/api/panchang${q ? `?${q}` : ""}`);
  },
  /** Any one day (YYYY-MM-DD), for the same city as today's view. */
  day: (date: string, at?: { lat: number; lng: number } | null) => {
    const q = [`date=${encodeURIComponent(date)}`, coordQuery(at)].filter(Boolean).join("&");
    return apiFetch<PanchangDay>(`/api/panchang?${q}`);
  },
  /** Month calendar — `month` as YYYY-MM, for the same city as the day view. */
  calendar: (month: string, at?: { lat: number; lng: number } | null) =>
    apiFetch<{
      month: string;
      ianaTz: string;
      days: Array<{
        date: string;
        tithi: string;
        tithiIndex?: number;
        nakshatra: string;
        vaar: string;
        isEkadashi?: boolean;
        isPurnima?: boolean;
        isAmavasya?: boolean;
      }>;
      /**
       * The server names each one in `label` ("Mokshada Ekadashi", "Gita
       * Jayanti") and, on newer servers, `labelHi`. Older servers say
       * "Shukla Ekadashi" and send no Hindi.
       */
      observances: Array<{
        date: string;
        kind?: "ekadashi" | "purnima" | "amavasya" | "sankranti" | "festival" | string;
        label?: string;
        labelHi?: string;
        ekadashiId?: string;
        /** Older payloads. */
        name?: string;
        festivalId?: string;
        verseRef?: string;
      }>;
      /** Purnimanta months this calendar month touches (newer servers). */
      lunarMonths?: Array<{ from: string; nameEn: string; nameHi: string; adhika: boolean }>;
    }>(
      `/api/panchang/calendar?month=${encodeURIComponent(month)}${at ? `&${coordQuery(at)}` : ""}`
    ),
};

export const profileApi = {
  get: () =>
    apiFetch<{
      profile: {
        handle: string;
        display_name: string | null;
        bio: string | null;
        avatar_key?: string | null;
        is_public: boolean;
      } | null;
    }>("/api/profile"),
  save: (body: {
    handle: string;
    displayName?: string;
    bio?: string;
    avatarKey?: string;
    isPublic?: boolean;
  }) =>
    apiFetch<{ profile: unknown }>("/api/profile", {
      method: "PUT",
      body: JSON.stringify(body),
    }),
  /** Public profile by handle — `/api/profiles/[handle]`. */
  byHandle: (handle: string) =>
    apiFetch<{
      profile: {
        handle: string;
        display_name: string | null;
        bio: string | null;
        avatar_key?: string | null;
        created_at?: string;
      };
    }>(`/api/profiles/${encodeURIComponent(handle.toLowerCase())}`),
};

export const sadhanaApi = {
  /** Guests get an empty summary (not a 401); safe to call sessionless. */
  summary: (tz?: string) =>
    apiFetch<{
      today: string | null;
      doneToday: SadhanaPractice[];
      streaks: PracticeStreak[];
    }>(`/api/sadhana${tz ? `?tz=${encodeURIComponent(tz)}` : ""}`),
  /** Requires a Supabase session — anonymous sessions persist too. */
  log: (body: {
    practice: SadhanaPractice;
    occurredOn?: string;
    durationSec?: number;
    count?: number;
    details?: Record<string, unknown>;
    clientRef?: string;
    timezone?: string;
  }) =>
    apiFetch<{ ok: boolean; occurredOn: string; streak: SadhanaStreak }>(
      "/api/sadhana",
      { method: "POST", body: JSON.stringify(body) }
    ),
  /** Replay of the device-local log; requires non-anonymous sign-in. */
  merge: (body: { sessions: SadhanaLogEntry[]; timezone?: string }) =>
    apiFetch<{ merged: number; streaks: PracticeStreak[] }>(
      "/api/sadhana/merge",
      { method: "POST", body: JSON.stringify(body) }
    ),
};

export type ChatSessionRow = {
  id: string;
  updated_at: string;
  created_at?: string;
  title?: string | null;
  preview?: string | null;
  message_count?: number;
  first_cited_sloka_id?: number | null;
  last_reply?: string | null;
  first_cited_ref?: string | null;
};

export const chatApi = {
  sessions: (limit?: number) =>
    apiFetch<{ sessions: ChatSessionRow[] }>(
      `/api/chat/sessions${limit ? `?limit=${limit}` : ""}`
    ),
  rename: (sessionId: string, title: string) =>
    apiFetch<{ ok: boolean }>("/api/chat/sessions", {
      method: "PATCH",
      body: JSON.stringify({ sessionId, title }),
    }),
  remove: (sessionId: string) =>
    apiFetch<{ ok: boolean }>(
      `/api/chat/sessions?sessionId=${encodeURIComponent(sessionId)}`,
      { method: "DELETE" }
    ),
  removeAll: () =>
    apiFetch<{ ok: boolean; deleted: number }>("/api/chat/sessions?all=1", {
      method: "DELETE",
    }),
  session: (sessionId: string) =>
    apiFetch<{ messages: { role: string; content: string; citations?: Citation[] }[] }>(
      `/api/chat/sessions?sessionId=${sessionId}&format=sections`
    ),
  merge: (sessionId: string) =>
    apiFetch<{ ok: boolean }>("/api/chat/merge", {
      method: "POST",
      body: JSON.stringify({ sessionId }),
    }),
  /** Empty-state greeting. Public; signed-in users get practice + prefs. */
  today: (opts?: { lang?: "en" | "hi"; tz?: string }) => {
    const params = new URLSearchParams();
    if (opts?.lang) params.set("lang", opts.lang);
    if (opts?.tz) params.set("tz", opts.tz);
    const q = params.toString();
    return apiFetch<{
      displayName: string;
      addressName: string;
      greeting: string;
      starters: string[];
      votdRef: string | null;
    }>(`/api/madhav/today${q ? `?${q}` : ""}`);
  },
};

/**
 * Failure detail apiFetch cannot carry: the Retry-After header on 429 and the
 * `recoverable` flag a 404 body sets when the chart session expired but can be
 * rebuilt from a stored birth payload. usePredictions maps these to UX.
 */
export class PredictionsError extends Error {
  status: number;
  retryAfterSec: number | null;
  recoverable: boolean;
  constructor(
    status: number,
    message: string,
    retryAfterSec: number | null = null,
    recoverable = false
  ) {
    super(message);
    this.name = "PredictionsError";
    this.status = status;
    this.retryAfterSec = retryAfterSec;
    this.recoverable = recoverable;
  }
}

/**
 * Auth header for the one endpoint below that must read response headers and
 * error bodies itself. Lazy import so test environments that never call this
 * do not pay for the supabase module's configuration check.
 */
async function predictionsAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };
  try {
    const { supabase, supabaseConfigured } = await import("@/auth/supabase");
    if (!supabaseConfigured) return headers;
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch {
    // Fall through to an unauthenticated request, same as apiFetch.
  }
  return headers;
}

export const astrologyApi = {
  members: () => apiFetch<{ members: AstrologyMember[] }>("/api/astrology/members"),
  /** The sky's next sign change for every planet but the Moon (newer servers). */
  ingresses: () =>
    apiFetch<{ asOf: string; ingresses: import("@/types").PlanetIngress[] }>(
      "/api/astrology/ingresses"
    ),
  createMember: (body: Record<string, unknown>) =>
    apiFetch<{ member: AstrologyMember }>("/api/astrology/members", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  member: (id: string) =>
    apiFetch<{ member: AstrologyMember }>(`/api/astrology/members/${id}`),
  deleteMember: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/astrology/members/${id}`, { method: "DELETE" }),
  /** Edit birth details; the chart and its reading are prepared again. */
  updateMember: (id: string, body: Record<string, unknown>) =>
    apiFetch<{ member: AstrologyMember }>(`/api/astrology/members/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  chart: (id: string) =>
    apiFetch<{ chart: Record<string, unknown> }>(`/api/astrology/members/${id}/chart`),
  practiceCard: (memberId: string) =>
    apiFetch<{
      area: string;
      fact: string;
      timing: string | null;
      actionIndex: number;
      verse: {
        id: number;
        ref: string;
        english: string;
        hindi: string;
      };
    }>("/api/astrology/practice-card", {
      method: "POST",
      body: JSON.stringify({ memberId }),
    }),
  compute: (body: Record<string, unknown>) =>
    apiFetch<{ chart: Record<string, unknown>; chartSessionId?: string }>(
      "/api/astrology/compute",
      { method: "POST", body: JSON.stringify(body) }
    ),
  /** Time zone (with historical changes) for typed coordinates and a date. */
  resolveBirth: (body: {
    dob: string;
    tob: string | null;
    tobUnknown: boolean;
    lat: number;
    lng: number;
    placeLabel: string;
  }) =>
    apiFetch<{ ianaTz: string; utcOffsetMinutes: number; placeLabel: string; lat: number; lng: number }>(
      "/api/astrology/resolve-birth",
      { method: "POST", body: JSON.stringify(body) }
    ),
  geocode: (q: string) =>
    apiFetch<{
      results: { label: string; lat: number; lng: number; ianaTz: string }[];
    }>("/api/astrology/geocode", {
      method: "POST",
      body: JSON.stringify({ query: q }),
    }),
  /**
   * Ashtakoota between two SAVED members (never raw birth payloads).
   * 422 means a missing birth time — render the message, never a zero score.
   */
  compatibility: (memberA: string, memberB: string) =>
    apiFetch<{ result: CompatibilityResult }>("/api/astrology/compatibility", {
      method: "POST",
      body: JSON.stringify({ memberA, memberB }),
    }),
  predictions: async (body: Record<string, unknown>) => {
    const data = await apiFetch<{
      chart?: { predictionsText?: unknown };
      predictionsText?: unknown;
      source?: "llm" | "rules";
      cached?: boolean;
    }>("/api/astrology/predictions", {
      method: "POST",
      body: JSON.stringify(body),
    });
    const predictionsText = extractPredictionsText(data);
    return {
      chart: data.chart as Record<string, unknown> | undefined,
      predictionsText: predictionsText as PredictionsText | null,
      source: predictionsText?.source ?? data.source,
      cached: data.cached,
    };
  },
  /**
   * LLM-reasoned, cached house-by-house reading. Returns null housesText if the
   * backend is older (no /houses route) so the client can fall back to the
   * on-device deterministic view.
   */
  houses: async (
    body: Record<string, unknown>,
    signal?: AbortSignal
  ): Promise<{ housesText: HousesText | null; cached?: boolean }> => {
    const res = await fetch(`${getApiUrl()}/api/astrology/houses`, {
      method: "POST",
      headers: await predictionsAuthHeaders(),
      body: JSON.stringify(body),
      signal,
    });
    if (!res.ok) {
      let message = res.statusText;
      try {
        const e = (await res.json()) as { error?: string };
        message = e.error ?? message;
      } catch {
        /* ignore */
      }
      throw new Error(message);
    }
    const data = (await res.json()) as {
      chart?: { housesText?: unknown };
      housesText?: unknown;
      cached?: boolean;
    };
    const housesText = (data.chart?.housesText ?? data.housesText) as
      | HousesText
      | undefined;
    return { housesText: housesText ?? null, cached: data.cached };
  },
  /**
   * predictions() with the latency-UX extras: AbortSignal support, the
   * Retry-After header on 429, and the body's `recoverable` flag on 404.
   * Same request/response contract as predictions() otherwise.
   */
  predictionsDetailed: async (
    body: Record<string, unknown>,
    signal?: AbortSignal
  ) => {
    const res = await fetch(`${getApiUrl()}/api/astrology/predictions`, {
      method: "POST",
      headers: await predictionsAuthHeaders(),
      body: JSON.stringify(body),
      signal,
    });
    if (!res.ok) {
      let message = res.statusText;
      let recoverable = false;
      try {
        const errBody = (await res.json()) as {
          error?: string;
          message?: string;
          recoverable?: boolean;
        };
        message = errBody.error ?? errBody.message ?? message;
        recoverable = Boolean(errBody.recoverable);
      } catch {
        /* non-JSON error body */
      }
      const header = res.headers?.get?.("retry-after");
      const parsed = header ? Number.parseInt(header, 10) : Number.NaN;
      throw new PredictionsError(
        res.status,
        message,
        Number.isFinite(parsed) && parsed >= 0 ? parsed : null,
        recoverable
      );
    }
    const data = (await res.json()) as {
      chart?: { predictionsText?: unknown };
      predictionsText?: unknown;
      source?: "llm" | "rules";
      cached?: boolean;
    };
    const predictionsText = extractPredictionsText(data);
    return {
      chart: data.chart as Record<string, unknown> | undefined,
      predictionsText: predictionsText as PredictionsText | null,
      source: predictionsText?.source ?? data.source,
      cached: data.cached,
    };
  },
  muhurat: (opts?: { date?: string; lat?: number; lng?: number }) => {
    const q = new URLSearchParams();
    if (opts?.date) q.set("date", opts.date);
    if (opts?.lat != null) q.set("lat", String(opts.lat));
    if (opts?.lng != null) q.set("lng", String(opts.lng));
    const qs = q.toString();
    return apiFetch<{
      date: string;
      disclaimer: string;
      muhurats: Array<{
        nameEn: string;
        nameHi: string;
        startIso: string;
        endIso: string;
        tag: string;
      }>;
      choghadiya: Array<{
        kind: string;
        startIso: string;
        endIso: string;
        quality: string;
      }>;
    }>(`/api/astrology/muhurat${qs ? `?${qs}` : ""}`);
  },
  health: () => apiFetch<{ ok: boolean; ephemeris?: { mode: string } }>("/api/astrology/health"),
};
