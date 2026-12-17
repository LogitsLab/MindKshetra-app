import { useCallback, useEffect, useState } from "react";
import { useOnboardingDone } from "@/hooks/useOnboardingDone";
import {
  clearWalkthroughSeen,
  getWalkthroughSeen,
  setWalkthroughSeen,
} from "@/storage/local";

/**
 * Single source of truth for "show the first-run walkthrough".
 *
 * It runs after onboarding, never during it: onboarding personalises (goals,
 * reminder, sign-in), this teaches where things are. Separate flags, so
 * replaying one never replays the other.
 *
 * `seen` stays null until AsyncStorage answers, which keeps the overlay from
 * flashing on a phone that has already been through it.
 */
export function useWalkthroughDone() {
  const { ready, done: onboardingDone } = useOnboardingDone();
  const [seen, setSeen] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    void getWalkthroughSeen().then((v) => {
      if (alive) setSeen(v);
    });
    return () => {
      alive = false;
    };
  }, []);

  const markSeen = useCallback(() => {
    setSeen(true);
    void setWalkthroughSeen();
  }, []);

  const replay = useCallback(async () => {
    await clearWalkthroughSeen();
    setSeen(false);
  }, []);

  return {
    show: ready && onboardingDone && seen === false,
    markSeen,
    replay,
  };
}
