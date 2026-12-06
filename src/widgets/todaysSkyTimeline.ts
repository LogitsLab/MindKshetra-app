import { nakshatraByIndex, nakshatraIndex } from "@/data/jyotishNames";
import { clockOfMinutes, dayWindows, tithiLabel, tithiShortLabel, wallMinutes } from "@/data/panchangNames";
import type { PanchangDay } from "@/types";
import type { TodaysSkyProps } from "../../widgets/TodaysSky";

/**
 * The Today's Sky widget's timeline from today's and tomorrow's panchang:
 * one entry now, then one at every tithi or nakshatra change and at the
 * city's midnight, so the Lock Screen shows the tithi and nakshatra that hold
 * at that moment, not only the ones at sunrise. Pure, so it can be tested.
 */
export type SkyEntry = { date: Date; props: TodaysSkyProps };

type Step = { at: number; index: number };

const DEVANAGARI = "०१२३४५६७८९";

/** Devanagari digits in Hindi (kept here so the timeline stays free of app state). */
function localDigits(value: string | number, lang: string): string {
  return lang === "hi" ? String(value).replace(/[0-9]/g, (d) => DEVANAGARI[Number(d)]) : String(value);
}

/** "…+05:30" off a server time, for the city's midnight. */
function offsetOf(iso: string | null | undefined): string | null {
  const m = iso?.match(/([+-]\d{2}:\d{2}|Z)$/);
  return m ? m[1] : null;
}

/** The city's midnight at the start of a panchang day, as an instant. */
export function dayStart(day: PanchangDay): number | null {
  const offset = offsetOf(day.sunrise) ?? offsetOf(day.sunset);
  if (!offset) return null;
  const t = Date.parse(`${day.date}T00:00:00${offset}`);
  return Number.isFinite(t) ? t : null;
}

/** What holds when: each day's sunrise value, then the value after its end. */
function steps(days: PanchangDay[], pick: (d: PanchangDay) => { index: number | null; endsAt: string | null }, cycle: number): Step[] {
  const out: Step[] = [];
  days.forEach((d, i) => {
    const { index, endsAt } = pick(d);
    if (index == null) return;
    const rise = Date.parse(d.sunrise ?? "");
    out.push({ at: i === 0 ? -Infinity : Number.isFinite(rise) ? rise : -Infinity, index });
    const end = Date.parse(endsAt ?? "");
    if (Number.isFinite(end)) out.push({ at: end, index: (index + 1) % cycle });
  });
  return out.sort((a, b) => a.at - b.at);
}

function valueAt(list: Step[], t: number): number | null {
  let v: number | null = null;
  for (const s of list) if (s.at <= t) v = s.index;
  return v;
}

export function buildSkyTimeline(
  today: PanchangDay,
  tomorrow: PanchangDay | null,
  lang: "en" | "hi",
  now: Date = new Date()
): SkyEntry[] {
  const days = tomorrow ? [today, tomorrow] : [today];
  const tithis = steps(days, (d) => ({ index: d.tithiIndex, endsAt: d.tithiEndsAt }), 30);
  const naks = steps(days, (d) => ({ index: nakshatraIndex(d.nakshatra), endsAt: d.nakshatraEndsAt }), 27);
  const tomorrowStart = tomorrow ? dayStart(tomorrow) : null;
  const tr = (en: string, hi: string) => (lang === "hi" ? hi : en);
  const num = (v: string | number) => localDigits(v, lang);

  const propsAt = (t: number): TodaysSkyProps => {
    const day = tomorrow && tomorrowStart != null && t >= tomorrowStart ? tomorrow : today;
    const tithi = valueAt(tithis, t) ?? day.tithiIndex;
    const nak = valueAt(naks, t);
    const moon = nak != null ? nakshatraByIndex(nak, lang) : day.nakshatra;
    // The Ekadashi kept that day carries its name while an Ekadashi holds.
    const title = day.ekadashi && tithi % 15 === 10 ? (lang === "hi" ? day.ekadashi.nameHi : day.ekadashi.nameEn) : tithiLabel(tithi, lang);
    const rise = wallMinutes(day.sunrise);
    const set = wallMinutes(day.sunset);
    const weekday = new Date(`${day.date}T12:00:00Z`).getUTCDay();
    const rahu = rise != null && set != null ? dayWindows(rise, set, weekday).find((w) => w.id === "rahu") : null;
    const paksha = tithi === 14 || tithi === 29 ? tithiLabel(tithi, lang) : tithi < 15 ? tr("Shukla", "शुक्ल") : tr("Krishna", "कृष्ण");
    return {
      label: tr("Today’s sky", "आज का आकाश"),
      title,
      moon: tr(`Moon in ${moon}`, `चन्द्र ${moon} में`),
      rahu: rahu ? tr(`Rahu kaal ${clockOfMinutes(rahu.start)}–${clockOfMinutes(rahu.end)}`, `राहु काल ${num(`${clockOfMinutes(rahu.start)}–${clockOfMinutes(rahu.end)}`)}`) : "",
      sun:
        rise != null && set != null
          ? tr(`Sunrise ${clockOfMinutes(rise)} · Sunset ${clockOfMinutes(set)}`, `सूर्योदय ${num(clockOfMinutes(rise))} · सूर्यास्त ${num(clockOfMinutes(set))}`)
          : "",
      short: `${tithiShortLabel(tithi, lang)} · ${moon}`,
      dial: num((tithi % 15) + 1),
      dialSub: paksha,
    };
  };

  const start = now.getTime();
  // Past tomorrow's last change the timeline would only repeat itself.
  const changes = [...tithis, ...naks].map((s) => s.at).filter((t) => Number.isFinite(t) && t > start);
  if (tomorrowStart != null && tomorrowStart > start) changes.push(tomorrowStart);
  const times = [start, ...new Set(changes)].sort((a, b) => a - b);
  return times.map((t) => ({ date: new Date(t), props: propsAt(t) }));
}
