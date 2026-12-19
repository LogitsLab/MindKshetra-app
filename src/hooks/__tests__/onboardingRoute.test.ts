import { shouldSendToOnboarding } from "../onboardingRoute";

/**
 * Binds to the real gate rather than a copy of it. The regression this guards
 * against: the welcome screen links to /sign-in, but sign-in was not on the
 * allowed list, so the guard replaced it with /onboarding in the same frame.
 * The link looked dead, and because the form never survived to submit, the
 * failure left no trace in the auth logs at all.
 */
describe("shouldSendToOnboarding", () => {
  it("lets a guest reach sign-in from the welcome screen", () => {
    expect(shouldSendToOnboarding(false, "sign-in")).toBe(false);
  });

  it("leaves a guest alone on onboarding and the auth callback", () => {
    expect(shouldSendToOnboarding(false, "onboarding")).toBe(false);
    expect(shouldSendToOnboarding(false, "auth")).toBe(false);
  });

  it("sends a guest back from anywhere else", () => {
    expect(shouldSendToOnboarding(false, "(tabs)")).toBe(true);
    expect(shouldSendToOnboarding(false, "japa")).toBe(true);
    expect(shouldSendToOnboarding(false, undefined)).toBe(true);
  });

  it("never redirects once onboarding counts as done", () => {
    for (const root of ["(tabs)", "japa", "sign-in", undefined]) {
      expect(shouldSendToOnboarding(true, root)).toBe(false);
    }
  });
});
