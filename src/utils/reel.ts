/**
 * Where the website's morning render publishes the day's short video of the
 * verse (Supabase Storage, public bucket "audio"): votd/{IST day}/verse-of-day.mp4.
 * Newer servers send this URL with the verse of the day; this builds it for
 * older ones. It 404s until the render runs (about 08:00 IST), so callers
 * check it before offering it.
 */
export function reelUrlFor(istDay: string, supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL): string | null {
  const base = supabaseUrl?.trim().replace(/\/+$/, "");
  if (!base || !/^\d{4}-\d{2}-\d{2}$/.test(istDay)) return null;
  return `${base}/storage/v1/object/public/audio/votd/${istDay}/verse-of-day.mp4`;
}

/** True when the video answers (HEAD 200); false on 404, offline or timeout. */
export async function reelExists(url: string, timeoutMs = 8000): Promise<boolean> {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = setTimeout(() => controller?.abort(), timeoutMs);
  try {
    const res = await fetch(url, { method: "HEAD", signal: controller?.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
