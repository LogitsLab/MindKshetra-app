import { useCallback, useEffect, useSyncExternalStore } from "react";
import { useOnboardingDone } from "@/hooks/useOnboardingDone";
import {
  clearWalkthroughSeen,
  getWalkthroughSeen,
  setWalkthroughSeen,
} from "@/storage/local";

/**
 * One shared value for every caller. The overlay inside the tab navigator
 * and the Ask Madhav launcher in the root layout both read this, and they
 * have to agree: with per-hook state, finishing the tour hid the overlay
 * but left the launcher hidden too, until the next remount.
 *
 * null until AsyncStorage answers, so nothing flashes on a cold start.
 */
let seen: boolean | null = null;
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function snapshot(): boolean | null {
  return seen;
}

async function load() {
  if (loaded) return;
  loaded = true;
  seen = await getWalkthroughSeen();
  emit();
}

/**
 * Single source of truth for "show the first-run walkthrough".
 *
 * It runs after onboarding, never during it: onboarding personalises (goals,
 * reminder, sign-in), this teaches where things are. Separate flags, so
 * replaying one never replays the other.
 */
export function useWalkthroughDone() {
  const { ready, done: onboardingDone } = useOnboardingDone();
  const value = useSyncExternalStore(subscribe, snapshot, snapshot);

  useEffect(() => {
    void load();
  }, []);

  const markSeen = useCallback(() => {
    seen = true;
    emit();
    void setWalkthroughSeen();
  }, []);

  const replay = useCallback(async () => {
    await clearWalkthroughSeen();
    seen = false;
    emit();
  }, []);

  return {
    show: ready && onboardingDone && value === false,
    markSeen,
    replay,
  };
}
