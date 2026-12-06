import { Platform } from "react-native";
import { panchangApi } from "@/api/endpoints";
import type { PanchangDay } from "@/types";
import { buildSkyTimeline } from "./todaysSkyTimeline";

let last: { key: string; at: number } | null = null;

/** The day after a YYYY-MM-DD, as YYYY-MM-DD. */
function nextDay(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Refresh the Today's Sky widget (iOS Lock Screen and Home Screen) from
 * today's panchang, fetching tomorrow's so the timeline runs past midnight.
 * At most once an hour for the same day, city and language. A no-op outside
 * a native iOS build with the widget extension.
 */
export async function syncTodaysSkyWidget(input: {
  today: PanchangDay;
  lang: "en" | "hi";
  at?: { lat: number; lng: number } | null;
}): Promise<void> {
  if (Platform.OS !== "ios") return;
  const key = `${input.today.date}:${input.lang}:${input.at ? `${input.at.lat.toFixed(2)},${input.at.lng.toFixed(2)}` : "default"}`;
  if (last && last.key === key && Date.now() - last.at < 3600_000) return;
  last = { key, at: Date.now() };
  try {
    const { TodaysSky } = await import("../../widgets/TodaysSky");
    const tomorrow = await panchangApi.day(nextDay(input.today.date), input.at ?? null).catch(() => null);
    TodaysSky.updateTimeline(buildSkyTimeline(input.today, tomorrow, input.lang));
  } catch {
    // The widget extension exists only in a native build with expo-widgets.
    last = null;
  }
}
