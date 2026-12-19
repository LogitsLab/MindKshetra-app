import type { DictKey } from "@/i18n/dictionary";

/**
 * The Om Swami story: four slides, shared in shape with the website
 * (MindKshetra/lib/guru-story.ts) so the two sides tell it identically.
 *
 * Data rather than JSX, so a test can assert the order and the keys without
 * rendering anything.
 */
export type GuruSlide = {
  id: "bow" | "monk" | "return" | "offering";
  titleKey?: DictKey;
  bodyKey?: DictKey;
  /** Slide 1 is the mantra, which has its own three-part layout. */
  mantra?: boolean;
  /** Slide 4 carries the one brass element and the disclaimer. */
  closing?: boolean;
};

export const GURU_SLIDES: readonly GuruSlide[] = [
  { id: "bow", mantra: true },
  { id: "monk", titleKey: "guruSlide2Title", bodyKey: "guruSlide2Body" },
  { id: "return", titleKey: "guruSlide3Title", bodyKey: "guruSlide3Body" },
  { id: "offering", titleKey: "guruSlide4Title", bodyKey: "guruSlide4Body", closing: true },
] as const;

export const GURU_SLIDE_COUNT = GURU_SLIDES.length;

/** Where his own writing lives. The app links out rather than reproducing it. */
export const OM_SWAMI_URL = "https://os.me";

/**
 * Clamp a slide index into range.
 *
 * NaN means "no idea", which is the first slide. Infinity means "past the
 * end", which is the last one -- so the clamp has to come before the
 * finiteness check, not instead of it. (The web version shipped the other way
 * round first, and a test caught it.)
 */
export function clampSlide(i: number): number {
  if (Number.isNaN(i)) return 0;
  return Math.trunc(Math.max(0, Math.min(GURU_SLIDE_COUNT - 1, i)));
}
