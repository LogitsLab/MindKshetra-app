import { useEffect, useState } from "react";
import { contentApi, votdApi } from "@/api/endpoints";
import {
  cacheVerse,
  getStoredVotd,
  getCachedVerse,
  istDayStamp,
  localDayStamp,
  setStoredVotd,
} from "@/storage/local";
import type { Sloka } from "@/types";
import { reelUrlFor } from "@/utils/reel";

/**
 * Server-authoritative verse of the day. The id used to be derived from the
 * device clock in two screens with a formula that disagreed with the web and
 * the VOTD email; now every surface asks /api/votd/today. The last answer is
 * cached per day so an offline morning still shows a verse.
 */
export function useVotd(): {
  votd: Sloka | null;
  loading: boolean;
  error: string | null;
  stale: boolean;
  /** Set when the day's verse was moon-driven — context, never causation. */
  nakshatra: string | null;
  /** Today's short video of the verse, where it is published; check before use. */
  reelUrl: string | null;
} {
  const [votd, setVotd] = useState<Sloka | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nakshatra, setNakshatra] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [reelUrl, setReelUrl] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      let meta = await getStoredVotd();
      if (!meta || meta.date !== localDayStamp()) {
        try {
          const fresh = await votdApi.today();
          // The server picks the verse by the IST day; older servers send
          // neither that day nor the video's address, so both are built here.
          const day = fresh.day ?? istDayStamp();
          const reel = fresh.reelUrl ?? reelUrlFor(day);
          meta = {
            id: fresh.id,
            ref: fresh.ref,
            date: localDayStamp(),
            day,
            ...(fresh.nakshatra ? { nakshatra: fresh.nakshatra } : {}),
            ...(reel ? { reelUrl: reel } : {}),
          };
          await setStoredVotd(meta);
        } catch (e) {
          // Offline — a stale cached verse beats an empty panel.
          if (alive) setError((e as Error).message || "offline");
        }
      }
      if (!meta) {
        if (alive) {
          setError("offline");
          setLoading(false);
        }
        return;
      }
      if (alive) setStale(meta.date !== localDayStamp());
      if (alive) setNakshatra(meta.nakshatra ?? null);
      // Only today's video: a stale verse never offers another day's reel.
      if (alive) setReelUrl(meta.date === localDayStamp() ? (meta.reelUrl ?? null) : null);
      const cached = await getCachedVerse<Sloka>(meta.id);
      if (cached && alive) setVotd(cached);
      try {
        const sloka = await contentApi.sloka(meta.id);
        if (alive) {
          setVotd(sloka);
          if (meta.date === localDayStamp()) setError(null);
        }
        await cacheVerse(meta.id, sloka);
      } catch (e) {
        if (alive) setError((e as Error).message);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  return { votd, loading, error, stale, nakshatra, reelUrl };
}
