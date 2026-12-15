import React, { createContext, useCallback, useContext, useMemo, useState } from "react";

type MadhavContextValue = {
  pendingPrompt: string | null;
  contextLabel: string | null;
  memberId: string | null;
  chartSessionId: string | null;
  birthPayload: Record<string, unknown> | null;
  slokaId: number | null;
  /** True after an explicit clear — skips auto-attach of a self chart. */
  chartExplicitlyCleared: boolean;
  /** Goes up each time a chart is attached (see madhavGrounding.ts). */
  chartSeq: number;
  setVerseContext: (slokaId: number | null) => void;
  /**
   * The verse a long press on the Ask Madhav badge should ask about when the
   * screen showing it is a tab (Today), set on focus and cleared on blur. It
   * never grounds a chat by itself, so a blur can't drop what Madhav is about
   * to read.
   */
  badgeVerseId: number | null;
  setBadgeVerse: (slokaId: number | null) => void;
  /**
   * For a fresh conversation from the badge: drop verse grounding left over
   * from an earlier ask, keeping only the verse screen that is mounted now.
   */
  resetVerseToScreen: () => void;
  setChartSession: (id: string | null, birth?: Record<string, unknown> | null, label?: string) => void;
  /** Quiet chart grounding (no pending prompt). */
  attachMemberChart: (memberId: string, label?: string) => void;
  clearChartGrounding: () => void;
  ask: (prompt: string) => void;
  askAboutVerse: (slokaId: number, prompt?: string) => void;
  /** Bring a verse into a new conversation without sending anything. */
  attachVerse: (slokaId: number) => void;
  /** Take the verse back out of the conversation. */
  clearVerseGrounding: () => void;
  askAboutChart: (memberId: string, prompt?: string, label?: string) => void;
  clearPending: () => void;
  streaming: boolean;
  setStreaming: (v: boolean) => void;
};

const MadhavContext = createContext<MadhavContextValue | null>(null);

export function MadhavProvider({ children }: { children: React.ReactNode }) {
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [contextLabel, setContextLabel] = useState<string | null>(null);
  const [memberId, setMemberId] = useState<string | null>(null);
  const [chartSessionId, setChartSessionId] = useState<string | null>(null);
  const [birthPayload, setBirthPayload] = useState<Record<string, unknown> | null>(
    null
  );
  const [slokaId, setSlokaId] = useState<number | null>(null);
  const [badgeVerseId, setBadgeVerseId] = useState<number | null>(null);
  // The verse screen currently mounted (setVerseContext), as distinct from a
  // verse asked about once (askAboutVerse), which shouldn't outlive its chat.
  const [screenVerseId, setScreenVerseId] = useState<number | null>(null);
  const setBadgeVerse = useCallback((id: number | null) => setBadgeVerseId(id), []);
  const resetVerseToScreen = useCallback(() => {
    setSlokaId(screenVerseId);
    setContextLabel((prev) =>
      screenVerseId != null ? `Verse ${screenVerseId}` : prev?.startsWith("Verse ") ? null : prev
    );
  }, [screenVerseId]);
  const [chartExplicitlyCleared, setChartExplicitlyCleared] = useState(false);
  const [chartSeq, setChartSeq] = useState(0);
  const [streaming, setStreaming] = useState(false);

  const clearPending = useCallback(() => {
    setPendingPrompt(null);
    setContextLabel(null);
  }, []);

  const setVerseContext = useCallback((id: number | null) => {
    setScreenVerseId(id);
    setSlokaId(id);
    if (id != null) {
      setMemberId(null);
      setChartSessionId(null);
      setBirthPayload(null);
      setChartExplicitlyCleared(false);
      setContextLabel(`Verse ${id}`);
    }
  }, []);

  const setChartSession = useCallback(
    (id: string | null, birth?: Record<string, unknown> | null, label?: string) => {
      setChartSessionId(id);
      setMemberId(null);
      setSlokaId(null);
      setBirthPayload(birth ?? null);
      setChartExplicitlyCleared(false);
      if (id) {
        setChartSeq((n) => n + 1);
        setContextLabel(label ?? "Session chart");
      }
    },
    []
  );

  const attachMemberChart = useCallback((id: string, label?: string) => {
    setChartSeq((n) => n + 1);
    setMemberId(id);
    setChartSessionId(null);
    setBirthPayload(null);
    setSlokaId(null);
    setChartExplicitlyCleared(false);
    setContextLabel(label ?? "Birth chart");
  }, []);

  const clearChartGrounding = useCallback(() => {
    setMemberId(null);
    setChartSessionId(null);
    setBirthPayload(null);
    setChartExplicitlyCleared(true);
    setContextLabel((prev) => (prev?.startsWith("Verse ") ? prev : null));
  }, []);

  const ask = useCallback((prompt: string) => {
    setPendingPrompt(prompt);
    setContextLabel((prev) => prev ?? "Madhav");
  }, []);

  const askAboutVerse = useCallback((id: number, prompt?: string) => {
    setSlokaId(id);
    setMemberId(null);
    setChartSessionId(null);
    setBirthPayload(null);
    setChartExplicitlyCleared(false);
    setContextLabel(`Verse ${id}`);
    setPendingPrompt(prompt ?? `Please reflect on verse id ${id} from the Gita.`);
  }, []);

  const attachVerse = useCallback((id: number) => {
    setSlokaId(id);
    setMemberId(null);
    setChartSessionId(null);
    setBirthPayload(null);
    setChartExplicitlyCleared(false);
    setContextLabel(`Verse ${id}`);
  }, []);

  const clearVerseGrounding = useCallback(() => {
    setSlokaId(null);
    setContextLabel((prev) => (prev?.startsWith("Verse ") ? null : prev));
  }, []);

  const askAboutChart = useCallback((id: string, prompt?: string, label?: string) => {
    setChartSeq((n) => n + 1);
    setMemberId(id);
    setChartSessionId(null);
    setBirthPayload(null);
    setSlokaId(null);
    setChartExplicitlyCleared(false);
    setContextLabel(label ?? "Birth chart");
    if (prompt) {
      setPendingPrompt(prompt);
    }
  }, []);

  const value = useMemo(
    () => ({
      pendingPrompt,
      contextLabel,
      memberId,
      chartSessionId,
      birthPayload,
      slokaId,
      chartExplicitlyCleared,
      chartSeq,
      setVerseContext,
      badgeVerseId,
      setBadgeVerse,
      resetVerseToScreen,
      setChartSession,
      attachMemberChart,
      clearChartGrounding,
      ask,
      askAboutVerse,
      attachVerse,
      clearVerseGrounding,
      askAboutChart,
      clearPending,
      streaming,
      setStreaming,
    }),
    [
      pendingPrompt,
      contextLabel,
      memberId,
      chartSessionId,
      birthPayload,
      slokaId,
      chartExplicitlyCleared,
      chartSeq,
      setVerseContext,
      badgeVerseId,
      setBadgeVerse,
      resetVerseToScreen,
      setChartSession,
      attachMemberChart,
      clearChartGrounding,
      ask,
      askAboutVerse,
      attachVerse,
      clearVerseGrounding,
      askAboutChart,
      clearPending,
      streaming,
    ]
  );

  return <MadhavContext.Provider value={value}>{children}</MadhavContext.Provider>;
}

export function useMadhav() {
  const ctx = useContext(MadhavContext);
  if (!ctx) throw new Error("useMadhav requires MadhavProvider");
  return ctx;
}
