import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * "The Art of Meditation" — Om Swami's eleven-part course on YouTube.
 *
 * Opened on YouTube, never downloaded or re-hosted, exactly as the Gita
 * chapter recordings are (`src/data/chapterAudio.ts`). Mirrors the website's
 * `lib/meditation-course.ts`; the two tables must stay in step, and the test
 * beside this file pins them together.
 *
 * Episode titles stay in English, as published. They are the real titles of
 * real videos, and translating them would misdescribe what the reader is about
 * to open — the chrome around them is bilingual, the titles are not.
 */
export type CourseEpisode = {
  /** 1-11, and the stable key the tick is stored under. */
  n: number;
  videoId: string;
  title: string;
  /** Runtime as published, rounded to whole minutes. */
  minutes: number;
};

export const COURSE_CREDIT = "Om Swami";

export const COURSE_PLAYLIST_URL =
  "https://www.youtube.com/playlist?list=PLL5hA01ZgBkY";

export const COURSE_EPISODES: CourseEpisode[] = [
  { n: 1, videoId: "Du_g9qR--pI", title: "How to Meditate Properly: Posture, Silence & Awareness", minutes: 48 },
  { n: 2, videoId: "S-9dyHjLYnU", title: "Vase Breathing and the 4 Essential Ingredients of Real Meditation", minutes: 33 },
  { n: 3, videoId: "1n-XNHS3etg", title: "Mindfulness, Anxiety and a Healthy Body", minutes: 20 },
  { n: 4, videoId: "4YACwSaPuUk", title: "Letting Go of the Past, Guided Breathing and Meditation", minutes: 36 },
  { n: 5, videoId: "yfxbOQYok10", title: "How to Overcome the 4 Hurdles in Meditation", minutes: 45 },
  { n: 6, videoId: "w_TzFcmixTc", title: "Mind Wanders in Meditation? Om Swami Answers Your Questions", minutes: 18 },
  { n: 7, videoId: "QA-ZXXeDyrg", title: "Why Meditation Fails Without These 4 Values", minutes: 36 },
  { n: 8, videoId: "aCFfl4Sw6qQ", title: "Understanding Detachment in Spirituality", minutes: 34 },
  { n: 9, videoId: "17g-oYP7Dvk", title: "Inner Voice, Faith, Black Magic & Diksha — Q&A", minutes: 30 },
  { n: 10, videoId: "Jg5d3XvNhag", title: "Aspects of Good Meditation — Q&A", minutes: 28 },
  { n: 11, videoId: "IjxOzp0tWc0", title: "Faith, Nirvana, Deity Worship, Parenting & More — Q&A", minutes: 30 },
];

/** Privacy-preserving embed for in-app playback; mounted only after a tap. */
export function courseEmbedUrl(episode: CourseEpisode): string {
  const params = new URLSearchParams({
    autoplay: "1",
    rel: "0",
    modestbranding: "1",
    playsinline: "1",
  });
  return `https://www.youtube-nocookie.com/embed/${episode.videoId}?${params}`;
}

export function courseWatchUrl(episode: CourseEpisode): string {
  return `https://www.youtube.com/watch?v=${episode.videoId}`;
}

/* ---------------------------------------------------------------------- *
 * Ticks
 *
 * On-device only, by decision: no account, no sync, no schema change. That
 * means a tick does not follow the reader from phone to laptop, and the UI
 * must not imply otherwise.
 *
 * Stored as a sorted array under one key, rather than a key per episode, so a
 * half-written update can never leave the list partly ticked.
 * ---------------------------------------------------------------------- */

export const COURSE_TICKS_KEY = "mindkshetra-meditation-course-watched";

/** Episode numbers the reader has ticked, ascending. Never throws. */
export async function getWatchedEpisodes(): Promise<number[]> {
  try {
    const raw = await AsyncStorage.getItem(COURSE_TICKS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = new Set(COURSE_EPISODES.map((e) => e.n));
    // Drop anything that is not a real episode: the key survives a release
    // that renumbers or removes episodes, and a stale entry would otherwise
    // inflate "x of 11 done" forever.
    const seen: number[] = [];
    for (const n of parsed) {
      if (valid.has(n as number) && !seen.includes(n as number)) {
        seen.push(n as number);
      }
    }
    return seen.sort((a, b) => a - b);
  } catch {
    return [];
  }
}

/** Add or remove one episode, returning the new list. Never throws. */
export async function toggleWatchedEpisode(n: number): Promise<number[]> {
  const current = await getWatchedEpisodes();
  const next = current.includes(n)
    ? current.filter((x) => x !== n)
    : [...current, n].sort((a, b) => a - b);
  try {
    await AsyncStorage.setItem(COURSE_TICKS_KEY, JSON.stringify(next));
  } catch {
    /* storage full or unavailable — the tick just won't persist */
  }
  return next;
}
