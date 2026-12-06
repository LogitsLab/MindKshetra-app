import { useCallback, useEffect, useMemo, useState } from "react";
import { astrologyApi } from "@/api/endpoints";
import { deskChartFromBlob, type DeskChart } from "@/components/astrology/chartModel";
import type { AstrologyMember } from "@/types";

/**
 * One saved chart: the member and the engine's chart blob, shared by the
 * chart screen and its depth pages (houses, periods, yogas…) so moving
 * between them never casts twice.
 */
type Entry = { member: AstrologyMember; chart: Record<string, unknown> | null; at: number };
const cache = new Map<string, Entry>();
const TTL = 10 * 60_000;

export function forgetMemberChart(id?: string) {
  if (id) cache.delete(id);
  else cache.clear();
}

export function useMemberChart(id: string | undefined) {
  const cached = id ? cache.get(id) : undefined;
  const [member, setMember] = useState<AstrologyMember | null>(cached?.member ?? null);
  const [chart, setChartState] = useState<Record<string, unknown> | null>(cached?.chart ?? null);
  const [loading, setLoading] = useState(!cached);
  const [error, setError] = useState<"not-found" | "failed" | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!id) return;
    const hit = cache.get(id);
    if (hit && Date.now() - hit.at < TTL && nonce === 0) {
      setMember(hit.member);
      setChartState(hit.chart);
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        // GET /members/:id is newer; older servers answer 405, so fall back
        // to the list, which has always carried the member.
        const memberPromise = astrologyApi
          .member(id)
          .then((r) => r.member)
          .catch(async () => {
            const list = await astrologyApi.members();
            return (list.members ?? []).find((m) => m.id === id) ?? null;
          });
        const chartPromise = astrologyApi.chart(id).catch(() => astrologyApi.compute({ memberId: id }));
        const [found, c] = await Promise.all([memberPromise, chartPromise]);
        if (!alive) return;
        if (!found) {
          setError("not-found");
          return;
        }
        const blob = (c?.chart as Record<string, unknown> | undefined) ?? null;
        cache.set(id, { member: found, chart: blob, at: Date.now() });
        setMember(found);
        setChartState(blob);
      } catch {
        if (alive) setError("failed");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [id, nonce]);

  const setChart = useCallback(
    (next: Record<string, unknown>) => {
      setChartState(next);
      if (id && member) cache.set(id, { member, chart: next, at: Date.now() });
    },
    [id, member]
  );

  const desk: DeskChart | null = useMemo(() => deskChartFromBlob(chart), [chart]);

  return {
    member,
    chart,
    desk,
    loading,
    error,
    setChart,
    reload: () => {
      if (id) cache.delete(id);
      setNonce((n) => n + 1);
    },
  };
}
