/** @jest-environment node */

// The native module is absent under jest, so stand in a real in-memory store
// rather than bare jest.fn()s: these tests are about what survives a round
// trip through storage, which no-op mocks would not exercise.
jest.mock("@react-native-async-storage/async-storage", () => {
  const map = new Map<string, string>();
  return {
    __esModule: true,
    default: {
      getItem: (k: string) => Promise.resolve(map.get(k) ?? null),
      setItem: (k: string, v: string) => {
        map.set(k, String(v));
        return Promise.resolve();
      },
      removeItem: (k: string) => {
        map.delete(k);
        return Promise.resolve();
      },
      clear: () => {
        map.clear();
        return Promise.resolve();
      },
    },
  };
});

import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  COURSE_EPISODES,
  COURSE_PLAYLIST_URL,
  COURSE_TICKS_KEY,
  courseWatchUrl,
  getWatchedEpisodes,
  toggleWatchedEpisode,
} from "./meditationCourse";

describe("meditation course catalogue", () => {
  it("lists eleven episodes numbered 1 to 11 with no gaps", () => {
    expect(COURSE_EPISODES).toHaveLength(11);
    expect(COURSE_EPISODES.map((e) => e.n)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
    ]);
  });

  it("matches the website's catalogue, episode for episode", () => {
    // Web ↔ mobile parity. These ids are duplicated in the website's
    // `lib/meditation-course.ts`; if one side is edited alone, this fails.
    expect(COURSE_EPISODES.map((e) => e.videoId)).toEqual([
      "Du_g9qR--pI",
      "S-9dyHjLYnU",
      "1n-XNHS3etg",
      "4YACwSaPuUk",
      "yfxbOQYok10",
      "w_TzFcmixTc",
      "QA-ZXXeDyrg",
      "aCFfl4Sw6qQ",
      "17g-oYP7Dvk",
      "Jg5d3XvNhag",
      "IjxOzp0tWc0",
    ]);
  });

  it("gives every episode a well-formed id, a title and a runtime", () => {
    for (const e of COURSE_EPISODES) {
      expect(e.videoId).toMatch(/^[A-Za-z0-9_-]{11}$/);
      expect(e.title.trim().length).toBeGreaterThan(5);
      expect(e.minutes).toBeGreaterThan(0);
      expect(e.minutes).toBeLessThan(90);
    }
    expect(courseWatchUrl(COURSE_EPISODES[0])).toBe(
      "https://www.youtube.com/watch?v=Du_g9qR--pI"
    );
    expect(COURSE_PLAYLIST_URL).toMatch(
      /^https:\/\/www\.youtube\.com\/playlist\?list=/
    );
  });
});

describe("meditation course ticks", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it("starts empty and records a tick", async () => {
    await expect(getWatchedEpisodes()).resolves.toEqual([]);
    await expect(toggleWatchedEpisode(3)).resolves.toEqual([3]);
    await expect(getWatchedEpisodes()).resolves.toEqual([3]);
  });

  it("keeps the list sorted however it is ticked", async () => {
    await toggleWatchedEpisode(7);
    await toggleWatchedEpisode(2);
    await toggleWatchedEpisode(11);
    await expect(getWatchedEpisodes()).resolves.toEqual([2, 7, 11]);
  });

  it("unticks on a second toggle", async () => {
    await toggleWatchedEpisode(5);
    await expect(toggleWatchedEpisode(5)).resolves.toEqual([]);
  });

  it("ignores stored numbers that are not real episodes", async () => {
    // The key outlives a release that renumbers or drops episodes. A stale 99
    // would otherwise count toward "x of 11 watched" forever.
    await AsyncStorage.setItem(
      COURSE_TICKS_KEY,
      JSON.stringify([2, 99, 0, -1, 4])
    );
    await expect(getWatchedEpisodes()).resolves.toEqual([2, 4]);
  });

  it("survives junk in storage rather than throwing on the screen", async () => {
    await AsyncStorage.setItem(COURSE_TICKS_KEY, "not json at all");
    await expect(getWatchedEpisodes()).resolves.toEqual([]);
    await AsyncStorage.setItem(COURSE_TICKS_KEY, JSON.stringify({ a: 1 }));
    await expect(getWatchedEpisodes()).resolves.toEqual([]);
  });

  it("de-duplicates a list that somehow holds the same episode twice", async () => {
    await AsyncStorage.setItem(COURSE_TICKS_KEY, JSON.stringify([6, 6, 6]));
    await expect(getWatchedEpisodes()).resolves.toEqual([6]);
  });
});
