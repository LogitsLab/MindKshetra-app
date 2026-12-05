import { useState } from "react";
import { progressApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthContext";
import { useFocusRefresh } from "@/hooks/useFocusRefresh";
import { getGuestProgress } from "@/storage/local";

export type ReadingProgress = {
  /** Verse ids read (1–701). */
  completed: number[];
  /** Where reading stopped: the next verse to open. */
  cursor: { chapter: number; verse: number } | null;
  continueSlokaId: number | null;
  loaded: boolean;
};

/**
 * Reading progress for the Gita: the account's when signed in, this phone's
 * for a guest. Refreshes when the screen regains focus (TTL-gated) and after
 * any write that bumps the "progress" key.
 */
export function useReadingProgress(): ReadingProgress {
  const { isSignedIn } = useAuth();
  const [state, setState] = useState<ReadingProgress>({
    completed: [],
    cursor: null,
    continueSlokaId: null,
    loaded: false,
  });
  useFocusRefresh(
    "progress",
    async (isActive) => {
      const data = isSignedIn ? await progressApi.get() : await getGuestProgress();
      if (!isActive()) return;
      setState({
        completed: data.completed ?? [],
        cursor: data.cursor ?? null,
        continueSlokaId: data.continueSlokaId ?? null,
        loaded: true,
      });
    },
    { resetKey: String(isSignedIn) }
  );
  return state;
}
