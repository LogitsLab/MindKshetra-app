import { ASK_MADHAV_COPY, badgeVisibleOn, routeHasTabBar } from "../askMadhav";

describe("Ask Madhav launcher", () => {
  it("shows on tabs and reading screens", () => {
    for (const p of ["/home", "/explore", "/sloka/47", "/astrology", "/panchang", "/account", "/account/personalize"]) {
      expect(badgeVisibleOn(p)).toBe(true);
    }
  });

  it("steps aside on Madhav, sessions, Care and onboarding", () => {
    for (const p of ["/madhav", "/madhav-tab", "/care", "/japa", "/sadhana", "/meditation/3", "/onboarding", "/auth/callback"]) {
      expect(badgeVisibleOn(p)).toBe(false);
    }
    expect(badgeVisibleOn(null)).toBe(false);
  });

  it("clears the tab bar only on tab screens", () => {
    expect(routeHasTabBar("/home")).toBe(true);
    expect(routeHasTabBar("/sloka/47")).toBe(false);
  });

  it("greets as Madhav, in English and Hindi alike", () => {
    expect(ASK_MADHAV_COPY.en.hello).toBe("Parth, I am Madhav.");
    expect(ASK_MADHAV_COPY.en.sub).toBe("What’s on your mind today?");
    expect(ASK_MADHAV_COPY.hi.hello).toBe("पार्थ, मैं माधव हूँ।");
    expect(Object.keys(ASK_MADHAV_COPY.hi).sort()).toEqual(Object.keys(ASK_MADHAV_COPY.en).sort());
  });
});
