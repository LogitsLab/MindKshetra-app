import {
  FLUTE_COPY,
  FLUTE_DEFAULTS,
  FLUTE_LEVELS,
  FLUTE_VOLUME,
  fluteHeld,
  fluteQuietOn,
  holdFlute,
  onFluteHold,
  parseFlutePrefs,
} from "../flute";

describe("background flute", () => {
  it("never plays on Care, sessions, practices with their own sound, or sign-in", () => {
    for (const p of [
      "/care",
      "/japa",
      "/pranayama",
      "/sadhana",
      "/meditation/3",
      "/meditation/sleep/2",
      "/meditation/silent",
      "/meditation/library/12",
      "/onboarding",
      "/auth/callback",
    ]) {
      expect(fluteQuietOn(p)).toBe(true);
    }
    expect(fluteQuietOn(null)).toBe(true);
  });

  it("plays on the tabs and reading screens", () => {
    for (const p of ["/home", "/explore", "/madhav-tab", "/practise", "/astrology", "/sloka/47", "/meditation", "/account", "/careers"]) {
      expect(fluteQuietOn(p)).toBe(false);
    }
  });

  it("defaults to on, at medium, and survives a broken saved value", () => {
    expect(FLUTE_DEFAULTS).toEqual({ autoplay: true, level: "medium" });
    expect(parseFlutePrefs(null)).toEqual(FLUTE_DEFAULTS);
    expect(parseFlutePrefs("{nope")).toEqual(FLUTE_DEFAULTS);
    expect(parseFlutePrefs(JSON.stringify({ autoplay: "yes", level: "loud" }))).toEqual(FLUTE_DEFAULTS);
    expect(parseFlutePrefs(JSON.stringify({ autoplay: false, level: "low" }))).toEqual({ autoplay: false, level: "low" });
  });

  it("stays soft at every level", () => {
    for (const l of FLUTE_LEVELS) expect(FLUTE_VOLUME[l]).toBeLessThanOrEqual(0.5);
    expect(FLUTE_VOLUME.low).toBeLessThan(FLUTE_VOLUME.medium);
    expect(FLUTE_VOLUME.medium).toBeLessThan(FLUTE_VOLUME.high);
  });

  it("steps aside while anything else holds it, and comes back after", () => {
    const seen: boolean[] = [];
    const off = onFluteHold((h) => seen.push(h));
    const a = holdFlute();
    const b = holdFlute();
    expect(fluteHeld()).toBe(true);
    a();
    expect(fluteHeld()).toBe(true);
    b();
    b();
    expect(fluteHeld()).toBe(false);
    off();
    expect(seen[0]).toBe(false);
    expect(seen[seen.length - 1]).toBe(false);
    expect(seen).toContain(true);
  });

  it("is written in English and Hindi together", () => {
    expect(Object.keys(FLUTE_COPY.hi).sort()).toEqual(Object.keys(FLUTE_COPY.en).sort());
  });
});
