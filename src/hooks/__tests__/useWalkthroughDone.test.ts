/**
 * Pure mirror of useWalkthroughDone's gate. The walkthrough runs after
 * onboarding, never during it, and must stay hidden until AsyncStorage has
 * answered, or it flashes on every cold start for people who have seen it.
 */
function walkthroughShows(opts: {
  ready: boolean;
  onboardingDone: boolean;
  /** null while the stored flag is still being read. */
  seen: boolean | null;
}): boolean {
  return opts.ready && opts.onboardingDone && opts.seen === false;
}

describe("walkthrough gate", () => {
  it("shows on a fresh phone once onboarding is behind us", () => {
    expect(walkthroughShows({ ready: true, onboardingDone: true, seen: false })).toBe(true);
  });

  it("stays hidden while the stored flag is still unread", () => {
    expect(walkthroughShows({ ready: true, onboardingDone: true, seen: null })).toBe(false);
  });

  it("stays hidden once it has been seen", () => {
    expect(walkthroughShows({ ready: true, onboardingDone: true, seen: true })).toBe(false);
  });

  it("never runs during onboarding, however the local flags read", () => {
    expect(walkthroughShows({ ready: true, onboardingDone: false, seen: false })).toBe(false);
  });

  it("waits for the onboarding state to be ready", () => {
    expect(walkthroughShows({ ready: false, onboardingDone: true, seen: false })).toBe(false);
  });
});

/**
 * The stored value is a version, not a boolean, so a reworked tour replays
 * once without clearing anything else on the phone.
 */
function seenThisBuild(stored: string | null, version: number): boolean {
  return stored === String(version);
}

describe("walkthrough version", () => {
  it("counts the current build as seen", () => {
    expect(seenThisBuild("1", 1)).toBe(true);
  });

  it("replays once after a bump", () => {
    expect(seenThisBuild("1", 2)).toBe(false);
  });

  it("treats an unseen phone as unseen", () => {
    expect(seenThisBuild(null, 1)).toBe(false);
  });
});
