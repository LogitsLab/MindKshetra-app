import { chapterIdRanges, getChapterMetas } from "@/data/chapters";

const DEVANAGARI = "०१२३४५६७८९";

/** "2.47", "२.४७", "2 47", "2:47" or "Gita 2.47" → a real verse reference, if it is one. */
export function parseVerseRef(q: string): { chapter: number; verse: number } | null {
  const latin = q.trim().replace(/[०-९]/g, (d) => String(DEVANAGARI.indexOf(d)));
  const m = /^(?:gita\s*|गीता\s*)?(\d{1,2})\s*[.:\s]\s*(\d{1,3})$/i.exec(latin);
  if (!m) return null;
  const chapter = Number(m[1]);
  const verse = Number(m[2]);
  const meta = getChapterMetas().find((c) => c.number === chapter);
  if (!meta || verse < 1 || verse > meta.verses_count) return null;
  return { chapter, verse };
}

/** Verse ids run 1–701 in chapter order. */
export function verseIdFor(ref: { chapter: number; verse: number }): number | null {
  const range = chapterIdRanges(getChapterMetas()).find((r) => r.chapter === ref.chapter);
  if (!range || ref.verse < 1 || ref.verse > range.versesCount) return null;
  return range.start + ref.verse - 1;
}

/** The reference of a verse id (inverse of verseIdFor). */
export function verseRefFor(id: number): { chapter: number; verse: number } | null {
  const range = chapterIdRanges(getChapterMetas()).find((r) => id >= r.start && id <= r.end);
  return range ? { chapter: range.chapter, verse: id - range.start + 1 } : null;
}
