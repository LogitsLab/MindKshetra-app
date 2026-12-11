import * as Location from "expo-location";
import type { PanchangCity } from "@/hooks/usePanchangCity";

/**
 * "Use my current location" for the Panchang city. The position is asked for
 * at low accuracy, rounded to 0.1° (about 11 km, far finer than sunrise
 * needs), and only that rounded point and a city name are kept. Android never
 * gets fine location (it is blocked in app.json); iOS asks for approximate
 * location by default.
 */
export type Point = { lat: number; lng: number };

export function roundPoint(lat: number, lng: number): Point {
  const r = (n: number) => Math.round(n * 10) / 10;
  return { lat: r(lat), lng: r(lng) };
}

/** Great-circle distance in km. */
export function kmBetween(a: Point, b: Point): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 12_742 * Math.asin(Math.sqrt(h));
}

/** The nearest listed city within `maxKm`, else null. */
export function nearestListed(point: Point, list: PanchangCity[], maxKm: number): PanchangCity | null {
  let best: PanchangCity | null = null;
  let bestKm = Infinity;
  for (const c of list) {
    const km = kmBetween(point, c);
    if (km < bestKm) {
      best = c;
      bestKm = km;
    }
  }
  return best && bestKm <= maxKm ? best : null;
}

function deviceZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

/**
 * The city for a rounded point: a listed city when it is within 25 km (so it
 * keeps its Hindi name), else the place the device's geocoder names, else
 * "Your location". The coordinates are always the rounded point.
 */
export function cityForPoint(point: Point, list: PanchangCity[], place?: string | null): PanchangCity {
  const listed = nearestListed(point, list, 25);
  if (listed) return { ...listed, lat: point.lat, lng: point.lng };
  const tz = deviceZone();
  const name = place?.trim();
  return name
    ? { name, lat: point.lat, lng: point.lng, ...(tz ? { tz } : {}) }
    : { name: "Your location", nameHi: "आपका स्थान", lat: point.lat, lng: point.lng, ...(tz ? { tz } : {}) };
}

export type LocateResult =
  | { ok: true; city: PanchangCity }
  /** denied: may ask again · blocked: only Settings can allow it · unavailable: no fix */
  | { ok: false; reason: "denied" | "blocked" | "unavailable" };

/** `p`, or null after `ms`; the timer never outlives the answer. */
function within<T>(p: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms);
  });
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
}

export async function locateCity(list: PanchangCity[]): Promise<LocateResult> {
  let perm = await Location.getForegroundPermissionsAsync();
  if (!perm.granted) {
    if (!perm.canAskAgain) return { ok: false, reason: "blocked" };
    perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return { ok: false, reason: perm.canAskAgain ? "denied" : "blocked" };
  }

  let pos = await within(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }), 15_000).catch(() => null);
  if (!pos) pos = await Location.getLastKnownPositionAsync({ maxAge: 30 * 60_000 }).catch(() => null);
  if (!pos) return { ok: false, reason: "unavailable" };

  const point = roundPoint(pos.coords.latitude, pos.coords.longitude);
  if (nearestListed(point, list, 25)) return { ok: true, city: cityForPoint(point, list) };

  // Only the rounded point goes to the device's own geocoder, for a name.
  let place: string | null = null;
  try {
    const [hit] = await Location.reverseGeocodeAsync({ latitude: point.lat, longitude: point.lng });
    place = hit?.city ?? hit?.subregion ?? hit?.district ?? hit?.region ?? null;
  } catch {
    place = null;
  }
  return { ok: true, city: cityForPoint(point, list, place) };
}
