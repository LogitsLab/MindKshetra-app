import { useEffect, useState } from "react";
import { contentApi, votdApi } from "@/api/endpoints";
import {
  cacheVerse,
  getCachedVerse,
  getStoredVotd,
  istDayStamp,
  localDayStamp,
  setStoredVotd,
} from "@/storage/local";
import type { Sloka } from "@/types";
import { reelUrlFor } from "@/utils/reel";

export type FeaturedVerse = {
  sloka: Sloka;
  nakshatra: string | null;
  /** 0 = today, -1 = yesterday, -2 = earlier */
  offset: number;
  /** That day's short video, where it is published; check before offering it. */
  reelUrl: string | null;
};

/**
 * Today / yesterday / earlier — same three-slide VOTD carousel as web home.
 */
export function useFeaturedVerses(): {
  verses: FeaturedVerse[];
  loading: boolean;
  error: string | null;
  stale: boolean;
} {
  const [verses, setVerses] = useState<FeaturedVerse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const offsets = [0, -1, -2] as const;
      const found: FeaturedVerse[] = [];
      const seen = new Set<number>();

      for (const offset of offsets) {
        try {
          const meta = await votdApi.today({ offset, full: true });
          let sloka = meta.sloka ?? null;
          if (!sloka) {
            const cached = await getCachedVerse<Sloka>(meta.id);
            sloka = cached ?? (await contentApi.sloka(meta.id));
          }
          if (!sloka || seen.has(sloka.id)) continue;
          seen.add(sloka.id);
          // The verse is chosen by the IST day; older servers send neither
          // that day nor the video's address.
          const day = meta.day ?? istDayStamp(new Date(Date.now() + offset * 86_400_000));
          const reelUrl = meta.reelUrl ?? reelUrlFor(day);
          found.push({
            sloka,
            nakshatra: meta.nakshatra ?? null,
            offset,
            reelUrl,
          });
          await cacheVerse(meta.id, sloka);
          if (offset === 0) {
            await setStoredVotd({
              id: meta.id,
              ref: meta.ref,
              date: localDayStamp(),
              day,
              ...(meta.nakshatra ? { nakshatra: meta.nakshatra } : {}),
              ...(reelUrl ? { reelUrl } : {}),
            });
            if (alive) setStale(meta.date !== localDayStamp());
          }
        } catch {
          /* try next offset / fall through to cache */
        }
      }

      if (!found.length) {
        const meta = await getStoredVotd();
        if (meta) {
          const cached = await getCachedVerse<Sloka>(meta.id);
          if (cached) {
            found.push({
              sloka: cached,
              nakshatra: meta.nakshatra ?? null,
              offset: 0,
              // Offline: no video to fetch.
              reelUrl: null,
            });
            if (alive) {
              setStale(meta.date !== localDayStamp());
              setError("offline");
            }
          }
        }
      }

      if (alive) {
        setVerses(found);
        if (!found.length) setError("offline");
        setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  return { verses, loading, error, stale };
}
