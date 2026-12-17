import { ASK_MADHAV_COPY, badgeAllowed, badgeVisibleOn, routeHasTabBar } from "../askMadhav";

describe("Ask Madhav launcher", () => {
  it("shows on tabs and pages people read or browse", () => {
    for (const p of [
      "/home",
      "/explore",
      "/practise",
      "/astrology",
      "/mood",
      "/mood/anxious",
      "/favorites",
      "/panchang",
      "/panchang-calendar",
      "/astrology/muhurat",
      "/astrology/horoscope",
      "/astrology/transits",
      "/astrology/members/abc/houses",
      "/astrology/members/abc/reading",
      "/you",
      "/account/progress",
      "/paths",
    ]) {
      expect(badgeVisibleOn(p)).toBe(true);
    }
  });

  it("steps aside where a page docks its own action bar", () => {
    for (const p of [
      "/explore/2",
      "/sloka/47",
      "/verse-of-the-day",
      "/meditation",
      "/paths/anxiety-7",
      "/astrology/members",
      "/astrology/members/abc",
      "/astrology/milan",
      "/wallpapers",
    ]) {
      expect(badgeVisibleOn(p)).toBe(false);
    }
  });

  it("steps aside in forms and settings", () => {
    for (const p of ["/search", "/account/settings", "/account/personalize", "/astrology/members/new", "/journal"]) {
      expect(badgeVisibleOn(p)).toBe(false);
    }
  });

  it("steps aside on Madhav, sessions, Care and onboarding", () => {
    for (const p of ["/madhav", "/madhav-tab", "/care", "/japa", "/sadhana", "/meditation/3", "/onboarding", "/auth/callback"]) {
      expect(badgeVisibleOn(p)).toBe(false);
    }
    expect(badgeVisibleOn(null)).toBe(false);
  });

  it("clears the tab bar only on the five tab roots", () => {
    for (const p of ["/home", "/explore", "/madhav-tab", "/practise", "/astrology"]) {
      expect(routeHasTabBar(p)).toBe(true);
    }
    for (const p of ["/sloka/47", "/explore/2", "/mood", "/mood/anxious", "/you"]) {
      expect(routeHasTabBar(p)).toBe(false);
    }
  });

  it("greets as Madhav, in English and Hindi alike", () => {
    expect(ASK_MADHAV_COPY.en.hello).toBe("Parth, I am Madhav.");
    expect(ASK_MADHAV_COPY.en.sub).toBe("What’s on your mind today?");
    expect(ASK_MADHAV_COPY.hi.hello).toBe("पार्थ, मैं माधव हूँ।");
    expect(Object.keys(ASK_MADHAV_COPY.hi).sort()).toEqual(Object.keys(ASK_MADHAV_COPY.en).sort());
  });

  it("never mounts over the boot still, onboarding, or the first-run tour", () => {
    const base = { onOnboarding: false, booting: false, walkthrough: false };
    expect(badgeAllowed({ ...base, booting: true })).toBe(false);
    expect(badgeAllowed({ ...base, onOnboarding: true })).toBe(false);
    expect(badgeAllowed({ ...base, walkthrough: true })).toBe(false);
    expect(badgeAllowed({ onOnboarding: true, booting: true, walkthrough: true })).toBe(false);
    expect(badgeAllowed(base)).toBe(true);
  });
});
