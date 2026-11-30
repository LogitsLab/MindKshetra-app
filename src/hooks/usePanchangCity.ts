import { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Panchang city (design v3, rows M and O). Panchang uses the person's city
 * once they choose one — the panchang API already takes lat/lng — and the
 * shared New Delhi sky until then. Kept on the device: only the city name and
 * its coordinates, never a precise location.
 */
export type PanchangCity = {
  name: string;
  nameHi?: string;
  lat: number;
  lng: number;
  /** IANA zone when known (from the geocoder). */
  tz?: string;
};

export const DEFAULT_PANCHANG_CITY: PanchangCity = {
  name: "New Delhi",
  nameHi: "नई दिल्ली",
  lat: 28.6139,
  lng: 77.209,
  tz: "Asia/Kolkata",
};

const KEY = "mk.panchangCity.v1";
const listeners = new Set<(c: PanchangCity) => void>();
let cached: PanchangCity | null = null;

export async function getPanchangCity(): Promise<PanchangCity> {
  if (cached) return cached;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as PanchangCity;
      if (typeof parsed.lat === "number" && typeof parsed.lng === "number" && parsed.name) {
        cached = parsed;
        return parsed;
      }
    }
  } catch {
    /* fall through to the default sky */
  }
  return DEFAULT_PANCHANG_CITY;
}

export async function setPanchangCity(city: PanchangCity | null): Promise<void> {
  cached = city;
  if (city) await AsyncStorage.setItem(KEY, JSON.stringify(city));
  else await AsyncStorage.removeItem(KEY);
  const next = city ?? DEFAULT_PANCHANG_CITY;
  listeners.forEach((fn) => fn(next));
}

export function isDefaultCity(c: PanchangCity): boolean {
  return Math.abs(c.lat - DEFAULT_PANCHANG_CITY.lat) < 1e-3 && Math.abs(c.lng - DEFAULT_PANCHANG_CITY.lng) < 1e-3;
}

export function usePanchangCity() {
  const [city, setCity] = useState<PanchangCity>(cached ?? DEFAULT_PANCHANG_CITY);
  useEffect(() => {
    let alive = true;
    void getPanchangCity().then((c) => alive && setCity(c));
    const fn = (c: PanchangCity) => setCity(c);
    listeners.add(fn);
    return () => {
      alive = false;
      listeners.delete(fn);
    };
  }, []);
  const choose = useCallback((c: PanchangCity | null) => setPanchangCity(c), []);
  return { city, choose, isDefault: isDefaultCity(city) };
}
