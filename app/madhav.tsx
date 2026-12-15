import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AppState,
  type AppStateStatus,
  FlatList,
  Image,
  Keyboard,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { clearSessionMark, isSessionMarked } from "@/state/sessionHandoff";
import { KeyboardProvider, KeyboardStickyView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MessageBubble } from "@/components/chat/MessageBubble";
import { CiteSheet } from "@/components/madhav/CiteSheet";
import { CrisisCard } from "@/components/madhav/CrisisCard";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Card, Chip, ChipWrap, IconButton, Note, SectionHeading, TextLink } from "@/components/ui";
import { buildChatRequestBody, streamChat } from "@/api/client";
import { astrologyApi, chatApi, contentApi, userApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useMadhav } from "@/context/MadhavContext";
import { chartBelongsToConversation } from "@/context/madhavGrounding";
import { madhavReplyAsProse } from "@/madhav/replyFormat";
import { useTextScale } from "@/context/TextScaleContext";
import { useTheme } from "@/context/ThemeContext";
import { useFeaturedVerses } from "@/hooks/useFeaturedVerses";
import { localDigits } from "@/hooks/useYou";
import { detectUserCrisis, mentionsCrisisResource } from "@/safety/crisis";
import {
  addJournalDraft,
  cacheVerse,
  clearChatSessionId,
  getCachedVerse,
  getChatSessionId,
  setChatSessionId,
} from "@/storage/local";
import { images } from "@/theme/assets";
import { spacing } from "@/theme/tokens";
import { multilineInputProps } from "@/components/KeyboardForm";
import type { ChatMessage, Citation, Sloka } from "@/types";
import { TokenBuffer } from "@/utils/TokenBuffer";

/**
 * A conversation with Madhav (design v3: MadhavNew, MadhavChat, MadhavChart,
 * MadhavCite, MadhavCrisis, MadhavIncognito, MadhavStates). Grounded in the
 * Gita; a chart only when the person adds one; helplines before anything else
 * when words carry distress; incognito keeps nothing.
 */
type UiMessage = ChatMessage & { id: string };

function fillName(template: string, name: string): string {
  return template.replaceAll("{name}", name);
}

function isTransientNetworkError(message: string): boolean {
  return /network connection was lost|network request failed|could not reach|timed out|The Internet connection appears to be offline/i.test(
    message
  );
}

/** Never reached Madhav: the words wait and go when the connection returns. */
function isOffline(message: string): boolean {
  return isTransientNetworkError(message) || /offline|check your connection/i.test(message);
}

/** Madhav is answering many people: try again in a minute. */
function isBusy(message: string): boolean {
  return /too many requests|rate.?limit|busy|overloaded|try again in a minute|\b429\b|\b503\b/i.test(message);
}

const DEFAULT_CHART_LABELS = new Set(["Birth chart", "Session chart", "Madhav"]);

export default function MadhavScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { multiplier } = useTextScale();
  const { lang, t } = useLanguage();
  const fallbackName = lang === "hi" ? "पार्थ" : "Parth";
  const [addressName, setAddressName] = useState(fallbackName);
  const [todayGreeting, setTodayGreeting] = useState<string | null>(null);
  const [starters, setStarters] = useState<string[]>([]);
  const [selfChart, setSelfChart] = useState<{ id: string; name: string } | null>(null);

  const welcomeText =
    todayGreeting ?? fillName(t("welcomeMadhav"), addressName);
  const { isSignedIn, isAnonymous } = useAuth();
  const {
    pendingPrompt,
    contextLabel,
    memberId: contextMemberId,
    chartSessionId: contextChartSessionId,
    birthPayload: contextBirthPayload,
    chartSeq,
    slokaId,
    clearChartGrounding,
    clearVerseGrounding,
    attachVerse,
    askAboutChart,
    clearPending,
    setStreaming,
  } = useMadhav();
  const { verses } = useFeaturedVerses();
  const votd = verses[0]?.sloka ?? null;

  const [messages, setMessages] = useState<UiMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content: welcomeText,
    },
  ]);
  const [input, setInput] = useState("");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Helplines first: the card sits right after the message that called for it.
  const [crisisAfterId, setCrisisAfterId] = useState<string | null>(null);
  // Offline: the words wait on screen and go when asked again.
  const [queuedId, setQueuedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cite, setCite] = useState<Citation | null>(null);
  const [savedReplies, setSavedReplies] = useState<Set<string>>(() => new Set());
  const [verseCard, setVerseCard] = useState<Sloka | null>(null);
  const [chartSetAside, setChartSetAside] = useState(false);
  // Modal + headerShown:false makes KeyboardAvoidingView under-shift on iOS;
  // KeyboardStickyView moves the composer with the IME on both platforms.
  // keyboardHeight still collapses the hero so the input is not squeezed to 0.
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  // Incognito: while on, nothing is written to storage or restored on reopen.
  // A ref mirrors it so async stream callbacks read the current value.
  // Design v3: the Madhav tab and the Ask Madhav badge open this screen with
  // ?mode=new (a fresh conversation), ?mode=incognito, or ?session=<id>.
  const params = useLocalSearchParams<{ mode?: string; session?: string }>();
  const openMode = typeof params.mode === "string" ? params.mode : undefined;
  // Only a conversation opened from the app's own lists is adopted; a
  // ?session= from an outside link is ignored (see sessionHandoff).
  const requestedSession = typeof params.session === "string" ? params.session : undefined;
  const openSessionRef = useRef<string | undefined>(undefined);
  if (requestedSession && openSessionRef.current === undefined && isSessionMarked(requestedSession)) {
    openSessionRef.current = requestedSession;
  }
  const openSession = openSessionRef.current;
  const freshCleared = useRef(false);
  const startFresh = useRef(openMode === "new" || openMode === "incognito");
  // A fresh conversation starts without a chart left over from an earlier
  // chart question; "My chart" on this screen still attaches one.
  const chartSeqAtOpen = useRef(chartSeq);
  const chartApplies = chartBelongsToConversation({
    freshConversation: startFresh.current,
    chartSeqAtOpen: chartSeqAtOpen.current,
    chartSeq,
  });
  const memberId = chartApplies ? contextMemberId : null;
  const chartSessionId = chartApplies ? contextChartSessionId : null;
  const birthPayload = chartApplies ? contextBirthPayload : null;
  const staleChart = !chartApplies && Boolean(contextMemberId || contextChartSessionId || contextBirthPayload);
  useEffect(() => {
    if (staleChart) clearChartGrounding();
  }, [staleChart, clearChartGrounding]);
  const [incognito, setIncognito] = useState(openMode === "incognito");
  const incognitoRef = useRef(openMode === "incognito");
  useEffect(() => {
    incognitoRef.current = incognito;
  }, [incognito]);
  const listRef = useRef<FlatList<UiMessage>>(null);
  const autoSentPrompt = useRef<string | null>(null);
  const sending = useRef(false);
  const lastPromptRef = useRef<string | null>(null);
  const appState = useRef<AppStateStatus>(AppState.currentState);
  const abortRef = useRef<AbortController | null>(null);
  const userStopped = useRef(false);
  const queuedRef = useRef(false);
  const sendRef = useRef<((raw: string) => Promise<void>) | null>(null);
  const backgroundAbort = useRef(false);
  const nearBottom = useRef(true);

  useEffect(() => {
    const showEvent = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const onShow = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates.height);
    });
    const onHide = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });
    return () => {
      onShow.remove();
      onHide.remove();
    };
  }, []);

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0]?.id === "welcome") {
        return [{ id: "welcome", role: "assistant", content: welcomeText }];
      }
      return prev.map((m) =>
        m.id === "welcome" ? { ...m, content: welcomeText } : m
      );
    });
  }, [welcomeText]);

  useEffect(() => {
    let alive = true;
    setTodayGreeting(null);
    setStarters([]);
    setAddressName((prev) =>
      prev === "Parth" || prev === "पार्थ"
        ? lang === "hi"
          ? "पार्थ"
          : "Parth"
        : prev
    );
    let timezone: string | undefined;
    try {
      timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
      timezone = undefined;
    }
    chatApi
      .today({ lang, tz: timezone })
      .then((data) => {
        if (!alive) return;
        const name = data.addressName?.trim();
        if (name) setAddressName(name);
        if (data.greeting?.trim()) setTodayGreeting(data.greeting.trim());
        const chips = (data.starters ?? []).filter(
          (s) => typeof s === "string" && s.trim().length > 0
        );
        if (chips.length) setStarters(chips);
      })
      .catch(() => {
        if (!alive) return;
        setStarters([t("starter1"), t("starter2"), t("starter3")]);
      });
    return () => {
      alive = false;
    };
  }, [lang, t]);

  // "My chart" adds the person's own chart when they ask for it; a chart is
  // never attached on its own (the chat answers chart-only when one is).
  useEffect(() => {
    if (!isSignedIn || isAnonymous) {
      setSelfChart(null);
      return;
    }
    let alive = true;
    astrologyApi
      .members()
      .then((res) => {
        if (!alive) return;
        const m = res.members?.find((x) => x.relationship === "self") ?? res.members?.[0] ?? null;
        setSelfChart(m ? { id: m.id, name: m.name } : null);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [isSignedIn, isAnonymous]);

  // The verse a conversation was opened with, shown before anything is asked.
  useEffect(() => {
    if (slokaId == null) {
      setVerseCard(null);
      return;
    }
    let alive = true;
    void (async () => {
      const cached = await getCachedVerse<Sloka>(slokaId);
      if (cached) {
        if (alive) setVerseCard(cached);
        return;
      }
      const fresh = await contentApi.sloka(slokaId).catch(() => null);
      if (fresh) {
        void cacheVerse(slokaId, fresh);
        if (alive) setVerseCard(fresh);
      }
    })();
    return () => {
      alive = false;
    };
  }, [slokaId]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (next) => {
      const leaving =
        appState.current === "active" && next.match(/inactive|background/);
      appState.current = next;
      if (next === "active" && queuedRef.current && !sending.current) {
        const prompt = lastPromptRef.current;
        if (prompt) void sendRef.current?.(prompt);
      }
      if (leaving) {
        if (abortRef.current && sending.current) {
          backgroundAbort.current = true;
          abortRef.current.abort();
        }
      }
    });
    return () => sub.remove();
  }, []);

  const applySessionMessages = useCallback(
    (prior: { role: "user" | "assistant"; content: string; citations?: Citation[] }[]) => {
      setMessages([
        { id: "welcome", role: "assistant", content: welcomeText },
        ...prior.map((m, i) => ({
          id: `hist-${i}`,
          role: m.role,
          content: m.content,
          citations: m.role === "assistant" && m.citations?.length ? m.citations : undefined,
        })),
      ]);
    },
    [welcomeText]
  );

  // Turning incognito on (or off) starts a fresh conversation and drops the
  // saved session pointer, so an ephemeral chat can never be restored later.
  const toggleIncognito = useCallback(() => {
    if (sending.current || loading) return;
    setIncognito((prev) => !prev);
    setSessionId(null);
    void clearChatSessionId();
    setMessages([{ id: "welcome", role: "assistant", content: welcomeText }]);
    setError(null);
    setBusy(false);
    setQueuedId(null);
    setCrisisAfterId(null);
  }, [loading, welcomeText]);

  useEffect(() => {
    let alive = true;
    (async () => {
      // Never restore a prior conversation while incognito (this effect re-runs
      // when the greeting/language changes, so the guard is load-bearing).
      if (incognitoRef.current) return;
      if (startFresh.current && !openSession) {
        // A new conversation: forget the last one's pointer once, on open.
        // This effect re-runs when the greeting arrives; clearing again then
        // could drop a session a send has just created.
        if (!freshCleared.current) {
          freshCleared.current = true;
          void clearChatSessionId();
        }
        return;
      }
      const id = openSession ?? (await getChatSessionId());
      if (!id || !alive) return;
      if (openSession) {
        clearSessionMark(openSession);
        void setChatSessionId(openSession);
      }
      setSessionId(id);
      try {
        const res = await chatApi.session(id);
        if (!alive || autoSentPrompt.current || sending.current) return;
        const prior = (res.messages ?? [])
          .filter((m) => m.role === "user" || m.role === "assistant")
          .map((m) => ({
            role: m.role as "user" | "assistant",
            content: m.content,
            citations: m.citations,
          }));
        if (prior.length) {
          applySessionMessages(prior);
        }
      } catch {
        /* session may have expired */
      }
    })();
    return () => {
      alive = false;
    };
    // openSession can latch on a later render (once the param arrives), so
    // the restore re-runs then.
  }, [applySessionMessages, openSession]);

  const sendMessage = useCallback(
    async (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed || sending.current) return;
      sending.current = true;
      backgroundAbort.current = false;
      lastPromptRef.current = trimmed;
      setError(null);
      setBusy(false);
      setQueuedId(null);
      setInput("");

      const userCrisis = detectUserCrisis(trimmed);

      const last = messages[messages.length - 1];
      const alreadyQueued =
        last?.role === "user" && last.content === trimmed;
      const userMsg: UiMessage = alreadyQueued
        ? last
        : {
            id: `u-${Date.now()}`,
            role: "user",
            content: trimmed,
          };
      const assistantId = `a-${Date.now()}`;
      if (userCrisis) {
        setCrisisAfterId(userMsg.id);
        if (memberId || chartSessionId || birthPayload) {
          setChartSetAside(true);
          clearChartGrounding();
        }
      }
      const modelSurfacedHelp = () => setCrisisAfterId((prev) => prev ?? assistantId);
      const base = alreadyQueued
        ? messages.filter((m) => m.id !== "welcome")
        : messages.filter((m) => m.id !== "welcome");

      setMessages(
        alreadyQueued
          ? [
              ...messages,
              { id: assistantId, role: "assistant", content: "", citations: [] },
            ]
          : [
              ...messages,
              userMsg,
              { id: assistantId, role: "assistant", content: "", citations: [] },
            ]
      );
      setLoading(true);
      setStreaming(true);

      let full = "";
      let failure: string | null = null;
      // Offline: keep the words, waiting. Busy: keep them and say so. Either
      // way the empty reply goes; nothing the person wrote is lost.
      const settleFailure = (message: string) => {
        setMessages((prev) => prev.filter((m) => m.id !== assistantId || m.content?.trim()));
        if (isOffline(message)) {
          setQueuedId(userMsg.id);
        } else if (isBusy(message)) {
          setBusy(true);
        } else {
          setError(message);
        }
      };
      let citations: Citation[] = [];
      let epigraph = "";
      const ac = new AbortController();
      abortRef.current = ac;

      // The streaming assistant message is always the last element, so
      // replace it by index instead of mapping the whole array per update.
      const replaceLast = (update: (m: UiMessage) => UiMessage) => {
        setMessages((prev) => {
          const lastIndex = prev.length - 1;
          if (lastIndex < 0 || prev[lastIndex].id !== assistantId) return prev;
          const next = prev.slice();
          next[lastIndex] = update(prev[lastIndex]);
          return next;
        });
      };

      // Commit streamed tokens at most every ~50ms — per-token setState
      // re-renders the screen for every SSE token, which drops frames on
      // long replies. `full` is the source of truth; the flushed chunk is
      // already folded into it by onToken.
      const buffer = new TokenBuffer(() => {
        const snapshot = full;
        replaceLast((m) => ({
          ...m,
          content: snapshot,
          citations,
          chartEpigraph: epigraph || undefined,
        }));
      });

      try {
        const history = (alreadyQueued ? base : [...base, userMsg]).map((m) => ({
          role: m.role,
          content: m.content,
        }));

        await streamChat(
          buildChatRequestBody({
            language: lang,
            sessionId: incognitoRef.current ? null : sessionId,
            slokaId,
            // Crisis-first: a chart never travels with words of distress.
            memberId: userCrisis ? null : memberId,
            chartSessionId: userCrisis ? null : chartSessionId,
            birth: userCrisis ? null : birthPayload,
            messages: history,
            incognito: incognitoRef.current,
          }),
          {
            onSession: (id) => {
              const sid = typeof id === "string" ? id : String(id);
              setSessionId(sid);
              // Incognito: keep the id in memory for reply continuity this
              // session, but never write it to storage or surface it in history.
              if (!incognitoRef.current) {
                void setChatSessionId(sid);
              }
            },
            onCitations: (cites) => {
              citations = (Array.isArray(cites) ? cites : []) as Citation[];
              replaceLast((m) => ({ ...m, citations }));
            },
            onVerse: (v) => {
              if (!v || typeof v !== "object") return;
              const verse = v as Citation;
              replaceLast((m) => ({ ...m, verse }));
            },
            onToken: (token) => {
              full += token;
              buffer.push(token);
            },
            onReplace: (content) => {
              full = content;
              // Pending tokens are superseded by the full replacement text.
              buffer.flush();
              replaceLast((m) => ({
                ...m,
                content: full,
                citations,
                chartEpigraph: epigraph || undefined,
              }));
            },
            onChartEpigraph: (text) => {
              epigraph = text;
              replaceLast((m) => ({ ...m, chartEpigraph: text }));
            },
            onError: (message) => {
              if (backgroundAbort.current || userStopped.current || appState.current !== "active") {
                return;
              }
              if (isTransientNetworkError(message) && full.trim()) {
                return;
              }
              failure = message;
            },
            onDone: () => {
              buffer.flush();
              // The model surfaced a helpline: show the concise crisis banner,
              // never the whole reply — a long reply overflows the fixed,
              // non-scrollable banner and traps the screen. The reply itself
              // stays readable in the scrollable message bubble.
              if (!userCrisis && mentionsCrisisResource(full)) modelSurfacedHelp();
            },
          },
          ac.signal
        );

        buffer.flush();

        if (backgroundAbort.current || userStopped.current) {
          // Keep whatever streamed before backgrounding or Stop; no error.
          // A reply stopped before its first word leaves nothing behind.
          if (!full.trim()) setMessages((prev) => prev.filter((m) => m.id !== assistantId));
        } else if (!full.trim() && failure) {
          settleFailure(failure);
        } else if (!full.trim()) {
          const fallback = t("chatReplyFailed");
          replaceLast((m) => ({ ...m, content: fallback, citations }));
        } else if (!userCrisis && mentionsCrisisResource(full)) {
          modelSurfacedHelp();
        }
      } catch (e) {
        // Land any buffered tokens first so the keep-or-remove check below
        // sees everything that actually streamed.
        buffer.flush();
        const message = (e as Error).message ?? "Chat failed";
        if (
          !backgroundAbort.current &&
          !userStopped.current &&
          appState.current === "active" &&
          !(isTransientNetworkError(message) && full.trim())
        ) {
          settleFailure(message);
        } else {
          setMessages((prev) => {
            const current = prev.find((m) => m.id === assistantId);
            if (current?.content?.trim()) return prev;
            return prev.filter((m) => m.id !== assistantId);
          });
        }
      } finally {
        buffer.destroy();
        if (abortRef.current === ac) abortRef.current = null;
        setLoading(false);
        setStreaming(false);
        sending.current = false;
        backgroundAbort.current = false;
        userStopped.current = false;
        requestAnimationFrame(() => {
          if (nearBottom.current) {
            listRef.current?.scrollToEnd({ animated: true });
          }
        });
      }
    },
    [
      messages,
      lang,
      sessionId,
      memberId,
      chartSessionId,
      birthPayload,
      slokaId,
      setStreaming,
      t,
      clearChartGrounding,
    ]
  );

  useEffect(() => {
    const prompt = pendingPrompt?.trim();
    if (!prompt || autoSentPrompt.current === prompt) return;
    autoSentPrompt.current = prompt;
    clearPending();
    void sendMessage(prompt);
  }, [pendingPrompt, clearPending, sendMessage]);

  const onPressCitation = useCallback((c: Citation) => setCite(c), []);


  sendRef.current = sendMessage;
  queuedRef.current = queuedId != null;

  const hi = lang === "hi";
  const tr = (en: string, hiText: string) => (hi ? hiText : en);
  const num = (v: string | number) => localDigits(v, lang);

  const shown = messages.filter((m) => m.id !== "welcome");
  const inActiveChat = shown.some((m) => m.role === "user");
  const chartGrounded = Boolean(memberId || chartSessionId || birthPayload);
  const verseGrounded = slokaId != null && !chartGrounded;
  const inCrisis = crisisAfterId != null;
  const verseRef = verseCard ? `${verseCard.chapter}.${verseCard.verse_number}` : null;
  const chartName = contextLabel && !DEFAULT_CHART_LABELS.has(contextLabel) && !contextLabel.startsWith("Verse ") ? contextLabel : null;
  const lastAssistant = [...shown].reverse().find((m) => m.role === "assistant");

  const retryLastPrompt = () => {
    const prompt = lastPromptRef.current;
    if (prompt) void sendMessage(prompt);
  };
  const stopReply = () => {
    userStopped.current = true;
    abortRef.current?.abort();
  };
  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/madhav-tab");
  };

  const saveReply = async (m: UiMessage) => {
    if (savedReplies.has(m.id)) return;
    const first = m.citations?.[0];
    try {
      if (isSignedIn && !isAnonymous) {
        await userApi.addJournal(madhavReplyAsProse(m.content, lang), { kind: "insight", slokaId: first?.id });
      } else if (first) {
        await addJournalDraft(first.id, madhavReplyAsProse(m.content, lang), "insight");
      } else {
        router.push("/sign-in");
        return;
      }
      setSavedReplies((prev) => new Set(prev).add(m.id));
    } catch {
      setError(tr("Couldn’t save that reply. Try again.", "उत्तर सहेजा नहीं जा सका। फिर कोशिश करें।"));
    }
  };

  const renderMessage = ({ item }: { item: UiMessage }) => {
    const isUser = item.role === "user";
    return (
      <View>
        <MessageBubble
          isUser={isUser}
          content={item.content}
          chartEpigraph={item.chartEpigraph}
          citations={item.citations}
          verse={item.verse}
          lang={lang}
          writing={loading && item.id === lastAssistant?.id}
          pending={item.id === queuedId}
          multiplier={multiplier}
          colors={colors}
          onPressCitation={onPressCitation}
          onShare={isUser ? undefined : () => void Share.share({ message: `${madhavReplyAsProse(item.content, lang)}\n\n— ${tr("Madhav", "माधव")} · MindKshetra` })}
          onSave={isUser || incognito ? undefined : () => void saveReply(item)}
          saved={savedReplies.has(item.id)}
          onReport={isUser ? undefined : () => router.push({ pathname: "/support", params: { topic: "madhav" } })}
        />
        {item.id === crisisAfterId ? (
          <CrisisCard
            onBreathe={() => router.push("/pranayama?pattern=even&minutes=2&start=1")}
            onSafe={() => void sendMessage(tr("I’m safe right now.", "मैं अभी सुरक्षित हूँ।"))}
          />
        ) : null}
      </View>
    );
  };

  const starterButton = (label: string, key: string) => (
    <Button key={key} testID={`madhav-starter-${key}`} variant="secondary" label={label} disabled={loading} onPress={() => void sendMessage(label)} style={{ alignSelf: "stretch" }} />
  );

  const intro = inActiveChat ? null : incognito ? (
    <Card style={{ marginTop: 8 }}>
      <Icon name="eyeOff" size={22} color={colors.brassSoft} />
      <Text variant="title" style={{ marginTop: 8 }}>
        {tr("This conversation won’t be saved", "यह बातचीत सहेजी नहीं जाएगी")}
      </Text>
      <Text variant="soft" style={{ marginTop: 6 }}>
        {tr(
          "Nothing is stored and your chart isn’t used. When you leave, it’s gone.",
          "कुछ भी सहेजा नहीं जाता और आपकी कुंडली का उपयोग नहीं होता। आपके जाते ही यह चली जाती है।"
        )}
      </Text>
    </Card>
  ) : verseGrounded && verseCard ? (
    <View>
      <Text variant="title" accessibilityRole="header">
        {tr("New conversation", "नई बातचीत")}
      </Text>
      <Text variant="muted" style={{ marginTop: 4 }}>
        {tr("The verse you asked from is in this conversation.", "जिस श्लोक से आपने पूछा, वह इस बातचीत में है।")}
      </Text>
      <Card lamp style={{ marginTop: 14 }}>
        <Text variant="label" color={colors.brassSoft}>
          {tr("Gita", "गीता")} {num(verseRef ?? "")}
        </Text>
        <Text variant="sanskrit" style={{ marginTop: 8, textAlign: "center" }}>
          {verseCard.sanskrit_devanagari.replace(/\s*\|\s*/g, "।\n").trim()}
        </Text>
        <Text variant="soft" style={{ marginTop: 10, textAlign: "center" }}>
          {hi ? verseCard.hindi_translation : verseCard.english_translation}
        </Text>
      </Card>
      <SectionHeading title={tr("Ask about it", "इसके बारे में पूछें")} />
      <View style={{ gap: 10 }}>
        {starterButton(tr(`What does ${verseRef} ask of me today?`, `${num(verseRef ?? "")} आज मुझसे क्या कहता है?`), "verse-today")}
        {starterButton(tr("How do I live this at work?", "इसे काम में कैसे जिऊँ?"), "verse-work")}
      </View>
    </View>
  ) : chartGrounded ? (
    <View>
      <Text variant="title" accessibilityRole="header">
        {chartName ? tr(`Ask about ${chartName}’s chart`, `${chartName} की कुंडली के बारे में पूछें`) : tr("Ask about this chart", "इस कुंडली के बारे में पूछें")}
      </Text>
      <Text variant="soft" style={{ marginTop: 6 }}>
        {tr(
          "I read the chart alongside the Gita, for reflection, never as a verdict.",
          "मैं कुंडली को गीता के साथ पढ़ता हूँ, चिंतन के लिए, कभी फ़ैसले की तरह नहीं।"
        )}
      </Text>
      <SectionHeading title={tr("Start with", "इससे शुरू करें")} />
      <View style={{ gap: 10 }}>
        {starterButton(tr("What is this period asking of me?", "यह दशा मुझसे क्या माँगती है?"), "chart-period")}
        {starterButton(tr("Where should I put my effort this month?", "इस महीने मैं अपना प्रयास कहाँ लगाऊँ?"), "chart-effort")}
        {starterButton(tr("Why does this year feel heavy?", "यह साल भारी क्यों लगता है?"), "chart-heavy")}
      </View>
    </View>
  ) : (
    <View>
      <View style={styles.portraits}>
        <Image source={images.arjunPortrait} style={[styles.bigPortrait, { borderColor: colors.cardEdge }]} accessibilityIgnoresInvertColors />
        <Image source={images.madhavPortrait} style={[styles.bigPortrait, { borderColor: colors.brassOutline, marginLeft: -14 }]} accessibilityIgnoresInvertColors />
      </View>
      <Text variant="title" accessibilityRole="header" style={{ marginTop: 14 }}>
        {tr(`What’s on your mind, ${addressName}?`, `${addressName}, मन में क्या है?`)}
      </Text>
      <Text variant="soft" style={{ marginTop: 6 }}>
        {tr("I answer from the Gita, and from your chart if you add it.", "मैं गीता से उत्तर देता हूँ, और आपकी कुंडली से भी, यदि आप उसे जोड़ें।")}
      </Text>
      {starters.length ? (
        <>
          <SectionHeading title={tr("Start with", "इससे शुरू करें")} />
          <View style={{ gap: 10 }}>{starters.slice(0, 4).map((s, i) => starterButton(s, String(i)))}</View>
        </>
      ) : null}
      <SectionHeading title={tr("Add to the conversation", "बातचीत में जोड़ें")} />
      <View accessibilityLabel={tr("Add context", "संदर्भ जोड़ें")}>
        <ChipWrap>
          {votd ? <Chip size="small" icon="book" testID="madhav-add-verse" label={tr("A verse", "एक श्लोक")} onPress={() => attachVerse(votd.id)} /> : null}
          <Chip
            size="small"
            icon="chart"
            testID="madhav-add-chart"
            label={tr("My chart", "मेरी कुंडली")}
            onPress={() => {
              if (selfChart) askAboutChart(selfChart.id, undefined, selfChart.name);
              else router.push("/(tabs)/astrology");
            }}
          />
          <Chip
            size="small"
            icon="moon"
            testID="madhav-add-sky"
            label={tr("Today’s sky", "आज का आकाश")}
            onPress={() => void sendMessage(tr("What does today’s sky ask of me?", "आज का आकाश मुझसे क्या कहता है?"))}
          />
        </ChipWrap>
      </View>
      <Note style={{ marginTop: 16 }}>
        {tr(
          "Closing returns you to where you asked from. A conversation is saved once you send the first message.",
          "बंद करने पर आप वहीं लौटते हैं जहाँ से पूछा था। पहला संदेश भेजते ही बातचीत सहेज ली जाती है।"
        )}
      </Note>
    </View>
  );

  const offlineVerse = verseCard ?? votd;
  const footer = (
    <View style={{ gap: 12 }}>
      {queuedId ? (
        <Card>
          <Text variant="head">{tr("You’re offline. Your message will send when you’re back.", "आप ऑफ़लाइन हैं। लौटते ही आपका संदेश जाएगा।")}</Text>
          <Button testID="madhav-send-now" variant="secondary" style={{ marginTop: 12 }} label={tr("Send now", "अभी भेजें")} onPress={retryLastPrompt} />
        </Card>
      ) : null}
      {busy ? (
        <Card>
          <Text variant="head">{tr("Madhav is with many seekers right now", "माधव अभी बहुत से साधकों के साथ हैं")}</Text>
          <Text variant="soft" style={{ marginTop: 6 }}>
            {tr("Please try again in a minute. Your words are kept.", "कृपया एक मिनट में फिर कोशिश करें। आपके शब्द रखे हुए हैं।")}
          </Text>
          <Button testID="madhav-busy-retry" variant="secondary" style={{ marginTop: 12 }} label={tr("Try again", "फिर कोशिश करें")} onPress={retryLastPrompt} />
          {offlineVerse ? (
            <>
              <Text variant="muted" style={{ marginTop: 14 }}>
                {tr("Meanwhile, the verse is here offline:", "तब तक, यह श्लोक ऑफ़लाइन भी यहाँ है:")}
              </Text>
              <Pressable accessibilityRole="link" onPress={() => router.push(`/sloka/${offlineVerse.id}`)} style={[styles.verseLink, { borderColor: colors.cardEdge }]}>
                <Text variant="label" color={colors.brassSoft}>
                  {tr("Gita", "गीता")} {num(`${offlineVerse.chapter}.${offlineVerse.verse_number}`)}
                </Text>
                <Text variant="soft" numberOfLines={2} style={{ marginTop: 2 }}>
                  {hi ? offlineVerse.hindi_translation : offlineVerse.english_translation}
                </Text>
              </Pressable>
            </>
          ) : null}
        </Card>
      ) : null}
      {error && !busy && !queuedId ? (
        <Card>
          <Text variant="head">{tr("That didn’t go through", "यह नहीं हो सका")}</Text>
          <Text variant="soft" style={{ marginTop: 6 }}>
            {error}
          </Text>
          {lastPromptRef.current ? (
            <Button variant="secondary" style={{ marginTop: 12 }} label={tr("Try again", "फिर कोशिश करें")} onPress={retryLastPrompt} />
          ) : null}
        </Card>
      ) : null}
    </View>
  );

  const contextPill =
    incognito || inCrisis
      ? null
      : chartGrounded
        ? {
            label: chartName ? tr(`Using ${chartName}’s chart`, `${chartName} की कुंडली के साथ`) : tr("Using a chart", "एक कुंडली के साथ"),
            clear: tr(chartName ? `Remove ${chartName}’s chart` : "Remove the chart", chartName ? `${chartName} की कुंडली हटाएँ` : "कुंडली हटाएँ"),
            onClear: clearChartGrounding,
          }
        : verseGrounded && verseRef
          ? {
              label: tr(`Using Gita ${verseRef}`, `गीता ${num(verseRef)} के साथ`),
              clear: tr(`Remove Gita ${verseRef}`, `गीता ${num(verseRef)} हटाएँ`),
              onClear: clearVerseGrounding,
            }
          : null;

  const subtitle = incognito
    ? tr("Incognito", "गुप्त")
    : inCrisis
      ? tr("Here with you", "आपके साथ")
      : chartGrounded
        ? tr("Reading your chart", "आपकी कुंडली पढ़ रहे हैं")
        : tr("Gita guide", "गीता मार्गदर्शक");

  const placeholder = loading
    ? tr("Madhav is replying…", "माधव उत्तर दे रहे हैं…")
    : incognito
      ? tr("Ask anything, privately…", "कुछ भी पूछें, निजी रूप से…")
      : chartGrounded
        ? tr("Ask about your chart…", "अपनी कुंडली के बारे में पूछें…")
        : verseGrounded && verseRef
          ? tr(`Ask about ${verseRef}…`, `${num(verseRef)} के बारे में पूछें…`)
          : tr("Share what you’re facing…", "जो सामने है, बताइए…");

  const keyboardOpen = keyboardHeight > 0;
  const composerPad = keyboardOpen ? spacing.sm : Math.max(insets.bottom, spacing.sm);

  return (
    // Madhav is a native modal (presentation: "modal"), which renders in a
    // separate window the root KeyboardProvider does not reach. Without its own
    // provider here, KeyboardStickyView cannot read the IME height and the
    // composer stays hidden under the keyboard on both platforms.
    <KeyboardProvider statusBarTranslucent navigationBarTranslucent>
      <Screen testID="screen-madhav" padded={false} edges={["top", "left", "right"]} atmosphere="soft">
        <View style={{ flex: 1 }}>
          <View style={styles.bar}>
            <IconButton
              testID="madhav-close"
              icon={inActiveChat ? "chevronLeft" : "close"}
              label={inActiveChat ? tr("Back", "वापस") : tr("Close", "बंद करें")}
              onPress={close}
            />
            <View style={styles.who}>
              <Image source={images.madhavPortrait} style={[styles.portrait, { borderColor: colors.brassOutline }]} accessibilityIgnoresInvertColors />
              <View style={{ flexShrink: 1 }}>
                <Text variant="head" accessibilityRole="header" numberOfLines={1}>
                  {tr("Madhav", "माधव")}
                </Text>
                <Text variant="muted" numberOfLines={1}>
                  {subtitle}
                </Text>
              </View>
            </View>
            <IconButton
              testID="madhav-incognito"
              icon="eyeOff"
              selected={incognito}
              label={incognito ? tr("Leave incognito", "गुप्त से बाहर आएँ") : inActiveChat ? tr("Start an incognito chat", "गुप्त बातचीत शुरू करें") : tr("Make it incognito", "इसे गुप्त बनाएँ")}
              onPress={toggleIncognito}
            />
          </View>
          {contextPill ? (
            <View style={[styles.pill, { backgroundColor: colors.brassTint }]}>
              <Text variant="label" color={colors.brassSoft} numberOfLines={1} style={{ flexShrink: 1 }}>
                {contextPill.label}
              </Text>
              <IconButton testID="madhav-context-clear" icon="close" size={36} iconSize={16} plain label={contextPill.clear} onPress={contextPill.onClear} />
            </View>
          ) : null}
          {inCrisis && chartSetAside ? (
            <Text variant="muted" style={{ paddingHorizontal: spacing.page, marginTop: 4 }}>
              {tr("Your chart is set aside for this conversation.", "इस बातचीत के लिए आपकी कुंडली अलग रख दी गई है।")}
            </Text>
          ) : null}

          <FlatList
            ref={listRef}
            style={{ flex: 1 }}
            data={shown}
            keyExtractor={(m) => m.id}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            contentContainerStyle={{ paddingHorizontal: spacing.page, paddingTop: 12, paddingBottom: 20, gap: 14, flexGrow: 1 }}
            ListHeaderComponent={intro}
            renderItem={renderMessage}
            ListFooterComponent={footer}
            onScroll={(e) => {
              const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
              nearBottom.current = contentOffset.y + layoutMeasurement.height >= contentSize.height - 80;
            }}
            scrollEventThrottle={100}
            onContentSizeChange={() => {
              if (nearBottom.current && inActiveChat) listRef.current?.scrollToEnd({ animated: true });
            }}
          />

          <KeyboardStickyView>
            <View style={[styles.composer, { backgroundColor: colors.navBg, borderTopColor: colors.hairline, paddingBottom: composerPad }]}>
              {chartGrounded && !inCrisis ? (
                <Text variant="muted" style={{ marginBottom: 8 }}>
                  {tr(
                    "Astrology here is for reflection only, not medical, legal or financial advice.",
                    "यहाँ ज्योतिष केवल चिंतन के लिए है, चिकित्सा, क़ानूनी या आर्थिक सलाह नहीं।"
                  )}
                </Text>
              ) : null}
              <View style={styles.inputRow}>
                <TextInput
                  testID="madhav-input"
                  value={input}
                  onChangeText={setInput}
                  editable={!loading}
                  placeholder={placeholder}
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel={tr("Message Madhav", "माधव को संदेश")}
                  multiline
                  {...multilineInputProps}
                  onFocus={() => requestAnimationFrame(() => inActiveChat && listRef.current?.scrollToEnd({ animated: true }))}
                  style={[
                    styles.input,
                    { color: colors.text, borderColor: colors.cardEdge, backgroundColor: colors.field, fontSize: 16 * multiplier },
                  ]}
                />
                {loading ? (
                  <IconButton testID="madhav-stop" icon="stop" size={52} label={tr("Stop the reply", "उत्तर रोकें")} onPress={stopReply} />
                ) : (
                  <Pressable
                    testID="madhav-send"
                    accessibilityRole="button"
                    accessibilityLabel={tr("Send", "भेजें")}
                    accessibilityState={{ disabled: !input.trim() }}
                    onPress={() => void sendMessage(input)}
                    disabled={!input.trim()}
                    style={[styles.send, { backgroundColor: colors.brass, opacity: input.trim() ? 1 : 0.5 }]}
                  >
                    <Icon name="arrowUp" size={22} color={colors.onBrass} />
                  </Pressable>
                )}
              </View>
              <View style={styles.footLine}>
                <Text variant="muted" style={{ flexShrink: 1 }}>
                  {inCrisis
                    ? tr("Helplines first. Madhav stays with you, and is not a substitute for care.", "पहले हेल्पलाइन। माधव आपके साथ हैं, पर देखभाल का विकल्प नहीं हैं।")
                    : tr("An AI guide grounded in the Gita. Not a therapist.", "गीता पर आधारित एक AI मार्गदर्शक। चिकित्सक नहीं।")}
                </Text>
                {!inCrisis ? <TextLink testID="madhav-care" chevron={false} label={tr("Talk to a person", "किसी व्यक्ति से बात करें")} onPress={() => router.push("/care")} /> : null}
              </View>
            </View>
          </KeyboardStickyView>
        </View>
        <CiteSheet cite={cite} onClose={() => setCite(null)} />
      </Screen>
    </KeyboardProvider>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: spacing.page, paddingTop: 8, paddingBottom: 6 },
  who: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, minWidth: 0 },
  portrait: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5 },
  pill: { marginHorizontal: spacing.page, marginTop: 4, flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 20, paddingLeft: 14, alignSelf: "flex-start", maxWidth: "92%" },
  portraits: { flexDirection: "row", marginTop: 8 },
  bigPortrait: { width: 56, height: 56, borderRadius: 28, borderWidth: 1.5 },
  verseLink: { marginTop: 8, borderWidth: 1, borderRadius: 16, padding: 12, minHeight: 56 },
  composer: { paddingHorizontal: spacing.page, paddingTop: 10, borderTopWidth: 1 },
  inputRow: { flexDirection: "row", alignItems: "flex-end", gap: 10 },
  input: { flex: 1, minHeight: 52, maxHeight: 140, borderRadius: 26, borderWidth: 1, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 14 },
  send: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  footLine: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 8, marginTop: 6 },
});
