import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { markSessionToOpen } from "@/state/sessionHandoff";
import { Page } from "@/components/Page";
import { Button } from "@/components/Button";
import { ConfirmSheet } from "@/components/Sheet";
import { EmptyState, ErrorState, Field, Group, Note, SectionHeading, Skeleton } from "@/components/ui";
import { ConversationRow, useConversationSheet } from "@/components/madhav/ConversationRows";
import { chatApi, type ChatSessionRow } from "@/api/endpoints";
import { useFocusRefresh } from "@/hooks/useFocusRefresh";
import { useNum, useTr, useYou } from "@/hooks/useYou";
import { clearChatSessionId } from "@/storage/local";

const WEEK_MS = 7 * 24 * 3600 * 1000;

/**
 * All conversations (design v3: MadhavHistory, MadhavStates 3–4): search,
 * this week and earlier, hold to rename or delete, delete all.
 */
export default function MadhavHistoryScreen() {
  const router = useRouter();
  const tr = useTr();
  const num = useNum();
  const { isSignedIn } = useYou();
  const params = useLocalSearchParams<{ rename?: string }>();
  const [rows, setRows] = useState<ChatSessionRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState("");
  const [allOpen, setAllOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);

  const load = useCallback(async (alive: () => boolean = () => true) => {
    if (!isSignedIn) {
      setRows([]);
      return;
    }
    setFailed(false);
    const r = await chatApi.sessions(100).catch(() => null);
    if (!alive()) return;
    setFailed(!r);
    setRows(r?.sessions ?? []);
  }, [isSignedIn]);
  useFocusRefresh(`madhav-history:${isSignedIn}`, (alive) => load(alive), { ttlMs: 0 });

  const { open: hold, sheets } = useConversationSheet(() => void load());

  // "Rename" from the Madhav tab opens the sheet once; the param is consumed.
  const renameHandled = useRef<string | null>(null);
  useEffect(() => {
    if (!params.rename || !rows || renameHandled.current === params.rename) return;
    renameHandled.current = params.rename;
    const row = rows.find((r) => r.id === params.rename);
    if (row) hold(row);
    router.setParams({ rename: undefined });
  }, [params.rename, rows, router, hold]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!rows) return [];
    if (!needle) return rows;
    return rows.filter((r) => [r.title, r.preview, r.last_reply].some((t) => (t ?? "").toLowerCase().includes(needle)));
  }, [rows, q]);

  const now = Date.now();
  const thisWeek = filtered.filter((r) => now - new Date(r.updated_at).getTime() < WEEK_MS);
  const earlier = filtered.filter((r) => now - new Date(r.updated_at).getTime() >= WEEK_MS);
  const open = (row: ChatSessionRow) => {
    markSessionToOpen(row.id);
    router.push({ pathname: "/madhav", params: { session: row.id } });
  };

  const deleteAll = async () => {
    setDeleting(true);
    setDeleteFailed(false);
    try {
      await chatApi.removeAll();
      await clearChatSessionId();
      setAllOpen(false);
      setRows([]);
    } catch {
      setDeleteFailed(true);
    } finally {
      setDeleting(false);
    }
  };

  const count = rows?.length ?? 0;

  return (
    <Page
      testID="screen-madhav-history"
      title={tr("All conversations", "सभी बातचीत")}
      fallback="/(tabs)/madhav-tab"
      keyboard
      footer={<Button testID="history-new" icon="plus" label={tr("New conversation", "नई बातचीत")} onPress={() => router.push("/madhav?mode=new")} />}
    >
      {count > 0 ? (
        <View style={{ marginTop: 8 }}>
          <Field
            icon="search"
            value={q}
            onChangeText={setQ}
            placeholder={tr("Search your conversations", "अपनी बातचीत खोजें")}
            accessibilityLabel={tr("Search your conversations", "अपनी बातचीत खोजें")}
            returnKeyType="search"
          />
        </View>
      ) : null}

      {rows == null ? (
        <Skeleton lines={5} style={{ marginTop: 20 }} />
      ) : failed ? (
        <ErrorState
          title={tr("Couldn’t load your conversations", "आपकी बातचीत लोड नहीं हो सकी")}
          body={tr("Your conversations are safe. Check your connection and try again.", "आपकी बातचीत सुरक्षित है। कनेक्शन देखें और फिर कोशिश करें।")}
          retryLabel={tr("Try again", "फिर कोशिश करें")}
          onRetry={() => void load()}
        />
      ) : !filtered.length ? (
        <EmptyState
          icon={q ? "search" : "quote"}
          title={q ? tr("Nothing matches", "कुछ नहीं मिला") : tr("Your conversations will appear here", "आपकी बातचीत यहाँ दिखेगी")}
          body={
            q
              ? tr("Try another word from the conversation.", "बातचीत का कोई और शब्द आज़माएँ।")
              : isSignedIn
                ? tr("Ask about a verse, a decision or a hard day. Each answer names the verses it draws on.", "किसी श्लोक, निर्णय या कठिन दिन के बारे में पूछें। हर उत्तर उन श्लोकों का नाम बताता है जिनसे वह आता है।")
                : tr("Sign in to keep your conversations and come back to them.", "अपनी बातचीत रखने और उस पर लौटने के लिए साइन इन करें।")
          }
        />
      ) : null}

      {thisWeek.length ? (
        <>
          <SectionHeading title={tr("This week", "इस सप्ताह")} />
          <Group>
            {thisWeek.map((r) => (
              <ConversationRow key={r.id} row={r} onPress={() => open(r)} onLongPress={() => hold(r)} />
            ))}
          </Group>
        </>
      ) : null}
      {earlier.length ? (
        <>
          <SectionHeading title={tr("Earlier", "पहले")} />
          <Group>
            {earlier.map((r) => (
              <ConversationRow key={r.id} row={r} onPress={() => open(r)} onLongPress={() => hold(r)} />
            ))}
          </Group>
        </>
      ) : null}

      {count > 0 ? (
        <>
          <Note style={{ marginTop: 16 }}>{tr("Hold a conversation to rename or delete it.", "नाम बदलने या मिटाने के लिए बातचीत को दबाए रखें।")}</Note>
          <Note icon="eyeOff" style={{ marginTop: 8 }}>
            {tr("Incognito chats are never saved, so they don’t appear here.", "गुप्त बातचीत कभी सहेजी नहीं जाती, इसलिए यहाँ नहीं दिखती।")}
          </Note>
          <Button testID="history-delete-all" variant="secondary" style={{ marginTop: 16 }} label={tr("Delete all conversations", "सभी बातचीत मिटाएँ")} onPress={() => setAllOpen(true)} />
        </>
      ) : null}

      {sheets}
      <ConfirmSheet
        visible={allOpen}
        onClose={() => setAllOpen(false)}
        title={tr("Delete all conversations?", "सभी बातचीत मिटाएँ?")}
        body={
          deleteFailed
            ? tr("Couldn’t delete them. Try again.", "नहीं मिटा पाए। फिर कोशिश करें।")
            : tr(
                `All ${count} conversations are removed from every device you use. This can’t be undone. Incognito chats were never kept.`,
                `सभी ${num(count)} बातचीत आपके हर डिवाइस से हट जाएँगी। इसे वापस नहीं लाया जा सकता। गुप्त बातचीत कभी रखी ही नहीं गई।`
              )
        }
        confirm={{ label: tr("Delete all", "सभी मिटाएँ"), danger: true, loading: deleting, onPress: () => void deleteAll() }}
        cancelLabel={tr("Keep them", "रहने दें")}
      />
    </Page>
  );
}
