/** @jest-environment node */

import {
  CHAPTER_AUDIO_CREDIT,
  chapterAudioPlaylistUrl,
  chapterAudioTrack,
  chapterAudioWatchUrl,
  chaptersWithAudio,
} from "./chapterAudio";

const LANGS = ["en", "hi"] as const;
const SPOKEN = [1, 2, 3, 4];
const CHANTED = [5, 6, 7, 8, 9, 10];
const RECORDED = [...SPOKEN, ...CHANTED];

describe("chapter audio", () => {
  it("covers the same chapters in both languages", () => {
    expect(chaptersWithAudio("en")).toEqual(RECORDED);
    expect(chaptersWithAudio("hi")).toEqual(RECORDED);
  });

  it("labels each chapter with the series it came from", () => {
    for (const lang of LANGS) {
      for (const n of SPOKEN) {
        expect(chapterAudioTrack(n, lang)!.kind).toBe("spoken");
      }
      for (const n of CHANTED) {
        expect(chapterAudioTrack(n, lang)!.kind).toBe("chanting");
      }
    }
  });

  it("gives every chapter a distinct, well-formed video id", () => {
    for (const lang of LANGS) {
      const ids = RECORDED.map((n) => chapterAudioTrack(n, lang)!.videoId);
      expect(new Set(ids).size).toBe(RECORDED.length);
      for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9_-]{11}$/);
    }
  });

  it("keeps the spoken readings language-specific", () => {
    const en = new Set(SPOKEN.map((n) => chapterAudioTrack(n, "en")!.videoId));
    for (const n of SPOKEN) {
      expect(en.has(chapterAudioTrack(n, "hi")!.videoId)).toBe(false);
    }
  });

  it("shares the chanting recordings across languages deliberately", () => {
    for (const n of CHANTED) {
      expect(chapterAudioTrack(n, "hi")!.videoId).toBe(
        chapterAudioTrack(n, "en")!.videoId
      );
    }
  });

  it("reports unrecorded chapters as absent rather than guessing", () => {
    for (const lang of LANGS) {
      for (let n = 11; n <= 18; n += 1) {
        expect(chapterAudioTrack(n, lang)).toBeNull();
      }
      // `[chapter].tsx` parses the id out of a route param — bad input must not
      // throw its way into the screen.
      expect(chapterAudioTrack(0, lang)).toBeNull();
      expect(chapterAudioTrack(19, lang)).toBeNull();
      expect(chapterAudioTrack(Number.NaN, lang)).toBeNull();
    }
  });

  it("matches the website's table, chapter for chapter", () => {
    // Web ↔ mobile parity. These ids are duplicated in the website's
    // `lib/chapter-audio.ts`; if one side is edited alone, this fails.
    expect(SPOKEN.map((n) => chapterAudioTrack(n, "en")!.videoId)).toEqual([
      "I8xpNIKDFNk",
      "PVc7nZvRj-4",
      "V7NeS85o0NA",
      "LwBpbeCi530",
    ]);
    expect(SPOKEN.map((n) => chapterAudioTrack(n, "hi")!.videoId)).toEqual([
      "j-DTc6Epmhg",
      "AguJpKvNj3s",
      "NfzNFrqVQ9c",
      "HmyDHsZha84",
    ]);
    expect(CHANTED.map((n) => chapterAudioTrack(n, "en")!.videoId)).toEqual([
      "DA3AvWgGi04",
      "Bj5yrVzWgsE",
      "gxDCWcrGUGA",
      "C-8M1YVfz1Q",
      "7rG1ZtZDS0k",
      "TxLMZOyqCbE",
    ]);
  });

  it("carries a plausible runtime, matching the series' length", () => {
    for (const lang of LANGS) {
      for (const n of SPOKEN) {
        expect(chapterAudioTrack(n, lang)!.minutes).toBeGreaterThanOrEqual(20);
      }
      for (const n of CHANTED) {
        const m = chapterAudioTrack(n, lang)!.minutes;
        expect(m).toBeGreaterThan(0);
        expect(m).toBeLessThan(20);
      }
    }
  });

  it("credits both series, naming the chanting performers", () => {
    expect(CHAPTER_AUDIO_CREDIT.spoken).toContain("Om Swami");
    expect(CHAPTER_AUDIO_CREDIT.chanting).toContain("Chetan Ghodeshwar");
    expect(CHAPTER_AUDIO_CREDIT.chanting).toContain("Sonal Dutta");
  });

  it("hands the OS a canonical watch URL the YouTube app will claim", () => {
    expect(chapterAudioWatchUrl(chapterAudioTrack(1, "hi")!)).toBe(
      "https://www.youtube.com/watch?v=j-DTc6Epmhg"
    );
    for (const lang of LANGS) {
      expect(chapterAudioPlaylistUrl(lang)).toMatch(
        /^https:\/\/www\.youtube\.com\/playlist\?list=PL[A-Za-z0-9_-]+$/
      );
    }
    expect(chapterAudioPlaylistUrl("en")).not.toBe(
      chapterAudioPlaylistUrl("hi")
    );
  });
});
