import { GURU_SLIDES, GURU_SLIDE_COUNT, clampSlide, OM_SWAMI_URL } from "@/data/guruStory";
import { dictionary } from "@/i18n/dictionary";

describe("guru slides", () => {
  it("has four slides, in the order the dedication is told", () => {
    expect(GURU_SLIDE_COUNT).toBe(4);
    expect(GURU_SLIDES.map((s) => s.id)).toEqual(["bow", "monk", "return", "offering"]);
  });

  it("opens on the mantra and closes on the offering", () => {
    expect(GURU_SLIDES[0].mantra).toBe(true);
    expect(GURU_SLIDES[GURU_SLIDE_COUNT - 1].closing).toBe(true);
  });

  it("carries exactly one closing slide, so there is one brass element", () => {
    expect(GURU_SLIDES.filter((s) => s.closing)).toHaveLength(1);
  });

  it("names a real string in both languages for every key it points at", () => {
    for (const s of GURU_SLIDES) {
      for (const k of [s.titleKey, s.bodyKey]) {
        if (!k) continue;
        expect(dictionary.en[k]).toBeTruthy();
        expect(dictionary.hi[k]).toBeTruthy();
      }
    }
  });

  it("links out rather than reproducing his writing", () => {
    expect(OM_SWAMI_URL).toBe("https://os.me");
  });
});

describe("shared strings are not restated", () => {
  // The invocation, its gloss and the disclaimer belong to the /guru screen
  // and BrandWordmark. If a copy ever appears here, the two surfaces can
  // drift in Hindi without anyone noticing.
  it("keeps the invocation and disclaimer out of the slide keys", () => {
    const keys = Object.keys(dictionary.en).filter((k) => k.startsWith("guru"));
    expect(keys).not.toContain("guruDisclaimer");
    expect(keys).not.toContain("guruSlide1Mantra");
    expect(keys).not.toContain("guruSlide1Gloss");
  });

  it("does carry the four slides, in both languages", () => {
    for (const k of ["guruSlide2Body", "guruSlide3Body", "guruSlide4Body"] as const) {
      expect(dictionary.en[k]).toBeTruthy();
      expect(dictionary.hi[k]).toBeTruthy();
      expect(dictionary.hi[k]).not.toBe(dictionary.en[k]);
    }
  });
});

describe("web parity", () => {
  // The website ships the same four slides. If either side renames or
  // reorders one, these ids are where the drift shows up first.
  it("uses the ids the website uses", () => {
    expect(GURU_SLIDES.map((s) => s.id).join(",")).toBe("bow,monk,return,offering");
  });
});

describe("clampSlide", () => {
  it("keeps an index inside the deck", () => {
    expect(clampSlide(-3)).toBe(0);
    expect(clampSlide(0)).toBe(0);
    expect(clampSlide(2)).toBe(2);
    expect(clampSlide(99)).toBe(GURU_SLIDE_COUNT - 1);
  });

  it("survives nonsense rather than escaping the deck", () => {
    // Infinity means "past the end", which is the last slide -- not the
    // first. The website shipped this the other way round first.
    expect(clampSlide(NaN)).toBe(0);
    expect(clampSlide(Infinity)).toBe(GURU_SLIDE_COUNT - 1);
    expect(clampSlide(-Infinity)).toBe(0);
    expect(clampSlide(1.9)).toBe(1);
  });
});
