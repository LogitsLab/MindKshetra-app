/**
 * The pre-onboarding route gate, kept free of React and expo-router imports
 * so a test can bind to the real decision instead of a copy. The sibling
 * gates (app/index.tsx, app/(tabs)/_layout.tsx, useOnboardingRouting) have
 * drifted apart before, and a mirrored copy in a test cannot catch that.
 */

/**
 * Where a guest is allowed to be before onboarding is finished: onboarding
 * itself, the auth callback, and sign-in.
 *
 * Sign-in was missing, and the welcome screen links straight to it. Tapping
 * "Already have an account? Sign in" pushed /sign-in, the guard saw a root
 * that was not on the list, and replaced it with /onboarding in the same
 * frame. The screen opened and was thrown away before it could paint, so the
 * link read as dead — and because the form never survived to submit, the
 * failure left no trace in the auth logs at all.
 */
export const PRE_ONBOARDING_ROUTES = new Set(["onboarding", "auth", "sign-in"]);

export function shouldSendToOnboarding(
  done: boolean,
  root: string | undefined
): boolean {
  return !done && !PRE_ONBOARDING_ROUTES.has(root ?? "");
}
