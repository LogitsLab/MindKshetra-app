import { useCallback, useEffect, useState } from "react";
import { panchangApi } from "@/api/endpoints";
import {
  getStoredPanchang,
  istDayStamp,
  setStoredPanchang,
} from "@/storage/local";
import type { PanchangDay } from "@/types";
import { isDefaultCity, usePanchangCity } from "@/hooks/usePanchangCity";
import { useLanguage } from "@/context/LanguageContext";

/**
 * Day-scoped daily panchang for the person's Panchang city (New Delhi, the
 * shared reference sky, until they choose one). Freshness uses the Asia/Kolkata civil day so devices in
 * other zones do not serve yesterday's sky near IST midnight.
 */
export function usePanchang(): {
  panchang: PanchangDay | null;
  loading: boolean;
  error: string | null;
  stale: boolean;
  reload: () => void;
} {
  const [panchang, setPanchang] = useState<PanchangDay | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const { city } = usePanchangCity();
  const { lang } = useLanguage();
  const cityKey = `${city.lat.toFixed(3)},${city.lng.toFixed(3)}`;

  const reload = useCallback(() => {
    setError(null);
    setLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const todayIst = istDayStamp();
      const stored = await getStoredPanchang();
      const storedCity = stored?.city ?? "28.614,77.209";
      if (reloadKey === 0 && stored && stored.date === todayIst && storedCity === cityKey) {
        if (alive) {
          setPanchang(stored.payload);
          setLoading(false);
        }
        return;
      }
      try {
        const fresh = await panchangApi.today(isDefaultCity(city) ? null : city);
        await setStoredPanchang({ date: todayIst, payload: fresh, city: cityKey });
        if (alive) {
          setPanchang(fresh);
          setStale(false);
          setError(null);
        }
      } catch (e) {
        if (alive) {
          // Offline: an older sky for the same city is better than nothing,
          // but another city's sunrise and tithi must never stand in for it.
          if (stored && storedCity === cityKey) {
            setPanchang(stored.payload);
            setStale(true);
          } else {
            setPanchang(null);
          }
          setError((e as Error).message || "offline");
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey, cityKey]);

  // Keep the Today's Sky widget in step with the day, city and language
  // (throttled inside; a no-op without the iOS widget extension).
  useEffect(() => {
    if (!panchang || stale) return;
    void import("@/widgets/syncTodaysSky").then((m) =>
      m.syncTodaysSkyWidget({ today: panchang, lang: lang === "hi" ? "hi" : "en", at: isDefaultCity(city) ? null : city })
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panchang, stale, lang, cityKey]);

  return { panchang, loading, error, stale, reload };
}
