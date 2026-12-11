import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Page, PageTitle } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { ConfirmSheet, Sheet } from "@/components/Sheet";
import { Chip, ChipWrap, ErrorState, Field, IconButton, Note, Skeleton, TextLink } from "@/components/ui";
import { userApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useFocusRefresh } from "@/hooks/useFocusRefresh";
import { useNum, useTr } from "@/hooks/useYou";
import { getJournalDrafts, removeJournalDrafts } from "@/storage/local";
import { dayShort } from "@/utils/dates";
import { verseRefFor } from "@/utils/verseRef";

/**
 * Journal (design v3: Journal, JournalEmpty). Private: only the writer reads
 * it. Members read the account's entries; guests see what this phone keeps
 * until they sign in.
 */
type Filter = "all" | "reflections" | "gratitude" | "insights";
type Entry = {
  key: string;
  id?: string;
  draftAt?: number;
  text: string;
  kind: string;
  slokaId: number | null;
  at: string;
  local: boolean;
};

export default function JournalScreen() {
  const router = useRouter();
  const tr = useTr();
  const num = useNum();
  const { lang } = useLanguage();
  const { colors } = useTheme();
  const { user, isSignedIn, isAnonymous } = useAuth();
  const member = isSignedIn && !isAnonymous;
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Entry | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = async (alive: () => boolean = () => true) => {
    setFailed(false);
    const drafts = await getJournalDrafts();
    const local: Entry[] = drafts.map((d) => ({
      key: `draft-${d.at}`,
      draftAt: d.at,
      text: d.text,
      kind: d.kind ?? (d.slokaId > 0 ? "verse" : "reflection"),
      slokaId: d.slokaId > 0 ? d.slokaId : null,
      at: new Date(d.at).toISOString(),
      local: true,
    }));
    if (!member) {
      if (alive()) setEntries(local.sort((a, b) => b.at.localeCompare(a.at)));
      return;
    }
    try {
      const { entries: rows } = await userApi.journal();
      if (!alive()) return;
      const remote: Entry[] = rows.map((r) => ({
        key: `entry-${r.id}`,
        id: r.id,
        text: r.reflection,
        kind: r.kind ?? (r.sloka_id ? "verse" : "reflection"),
        slokaId: r.sloka_id,
        at: r.created_at,
        local: false,
      }));
      setEntries([...local, ...remote].sort((a, b) => b.at.localeCompare(a.at)));
    } catch {
      if (!alive()) return;
      setFailed(true);
      setEntries(local);
    }
  };

  useFocusRefresh(`journal:${user?.id ?? "none"}`, (alive) => load(alive), { ttlMs: 5_000 });

  const kindLabel = (e: Entry) => {
    const ref = e.slokaId ? verseRefFor(e.slokaId) : null;
    const gita = ref ? tr(`Gita ${ref.chapter}.${ref.verse}`, `गीता ${num(`${ref.chapter}.${ref.verse}`)}`) : null;
    const kind =
      e.kind === "gratitude"
        ? tr("Gratitude", "कृतज्ञता")
        : e.kind === "insight"
          ? tr("Insight", "अंतर्दृष्टि")
          : tr("Reflection", "चिंतन");
    return [dayShort(e.at, lang), kind, gita, e.local ? tr("on this phone", "इसी फ़ोन पर") : null]
      .filter(Boolean)
      .join(" · ");
  };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (entries ?? []).filter((e) => {
      if (filter === "reflections" && !(e.kind === "verse" || e.kind === "reflection")) return false;
      if (filter === "gratitude" && e.kind !== "gratitude") return false;
      if (filter === "insights" && e.kind !== "insight") return false;
      return !q || e.text.toLowerCase().includes(q);
    });
  }, [entries, filter, query]);

  async function removeOpen() {
    if (!open) return;
    setDeleting(true);
    try {
      if (open.local && open.draftAt != null) {
        await removeJournalDrafts((d) => d.at === open.draftAt);
      } else if (open.id) {
        await userApi.deleteJournal(open.id);
      }
      setConfirmDelete(false);
      setOpen(null);
      await load();
    } catch {
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  }

  const empty = entries != null && entries.length === 0 && !failed;

  return (
    <Page
      testID="screen-journal"
      fallback="/profile"
      actions={
        empty ? undefined : (
          <IconButton
            icon={searching ? "close" : "search"}
            label={searching ? tr("Close search", "खोज बंद करें") : tr("Search the journal", "डायरी में खोजें")}
            onPress={() => {
              setSearching((s) => !s);
              setQuery("");
            }}
            testID="journal-search"
          />
        )
      }
      footer={
        <Button
          testID="journal-write"
          label={empty ? tr("Write your first line", "अपनी पहली पंक्ति लिखें") : tr("Write a reflection", "एक चिंतन लिखें")}
          onPress={() => router.push("/reflect")}
        />
      }
    >
      <PageTitle>{tr("Journal", "डायरी")}</PageTitle>

      {entries == null ? (
        <Skeleton lines={5} style={{ marginTop: 20 }} />
      ) : empty ? (
        <View style={styles.empty} testID="journal-empty">
          <Text variant="title">{tr("Nothing written yet", "अभी कुछ नहीं लिखा")}</Text>
          <Text variant="soft" style={{ marginTop: 8 }}>
            {tr(
              "A line after a verse or a sit gathers here. One honest sentence is enough. Only you can read it.",
              "श्लोक या बैठक के बाद की एक पंक्ति यहाँ जमा होती है। एक सच्चा वाक्य काफ़ी है। इसे केवल आप पढ़ सकते हैं।"
            )}
          </Text>
          {!member ? (
            <TextLink
              label={tr("Keep it on every device with an account", "खाते से इसे हर डिवाइस पर रखें")}
              onPress={() => router.push("/sign-in")}
            />
          ) : null}
        </View>
      ) : (
        <>
          <Note icon="lock" style={{ marginTop: 6 }}>
            {tr("Private. Only you can read this.", "निजी। इसे केवल आप पढ़ सकते हैं।")}
          </Note>
          {searching ? (
            <Field
              testID="journal-search-input"
              autoFocus
              value={query}
              onChangeText={setQuery}
              placeholder={tr("Search what you wrote", "जो लिखा, उसमें खोजें")}
              icon="search"
              style={{ marginTop: 12 }}
            />
          ) : null}
          <ChipWrap style={{ marginTop: 14 }}>
            {(
              [
                ["all", tr("All", "सब")],
                ["reflections", tr("Reflections", "चिंतन")],
                ["gratitude", tr("Gratitude", "कृतज्ञता")],
                ["insights", tr("Insights", "अंतर्दृष्टि")],
              ] as [Filter, string][]
            ).map(([value, label]) => (
              <Chip key={value} label={label} selected={filter === value} onPress={() => setFilter(value)} />
            ))}
          </ChipWrap>
          {failed ? (
            <ErrorState
              title={tr("Couldn’t load the journal", "डायरी लोड नहीं हो सकी")}
              body={tr("Check your connection and try again.", "कनेक्शन देखें और फिर कोशिश करें।")}
              retryLabel={tr("Try again", "फिर कोशिश करें")}
              onRetry={() => void load()}
            />
          ) : null}
          <View style={{ marginTop: 14, gap: 10 }}>
            {shown.map((e) => (
              <Pressable
                key={e.key}
                testID="journal-entry"
                accessibilityRole="button"
                onPress={() => setOpen(e)}
                style={({ pressed }) => [
                  styles.entry,
                  { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.85 : 1 },
                ]}
              >
                <Text variant="muted">{kindLabel(e)}</Text>
                <Text variant="body" numberOfLines={4} style={{ marginTop: 6 }}>
                  {e.text}
                </Text>
              </Pressable>
            ))}
            {shown.length === 0 && !failed ? (
              <Text variant="muted" style={{ textAlign: "center", marginTop: 12 }}>
                {tr("Nothing here matches.", "यहाँ कुछ मेल नहीं खाता।")}
              </Text>
            ) : null}
          </View>
          <Note center style={{ marginTop: 20 }}>
            {member
              ? tr(
                  "Download everything you have written from Settings, any time.",
                  "जो कुछ लिखा है, सब सेटिंग्स से कभी भी डाउनलोड करें।"
                )
              : tr(
                  "These lines live on this phone until you sign in; then they join your account.",
                  "ये पंक्तियाँ साइन इन तक इसी फ़ोन पर रहती हैं; फिर आपके खाते में जुड़ जाती हैं।"
                )}
          </Note>
        </>
      )}

      <Sheet visible={open != null && !confirmDelete} onClose={() => setOpen(null)} meta={open ? kindLabel(open) : undefined}>
        {open ? (
          <>
            <Text variant="body">{open.text}</Text>
            <View style={{ gap: 10, marginTop: 20 }}>
              {open.slokaId ? (
                <Button
                  variant="secondary"
                  icon="book"
                  label={tr("Open the verse", "श्लोक खोलें")}
                  onPress={() => {
                    const id = open.slokaId;
                    setOpen(null);
                    router.push(`/sloka/${id}`);
                  }}
                />
              ) : null}
              <Button
                variant="danger"
                icon="trash"
                label={tr("Delete this entry", "यह प्रविष्टि हटाएँ")}
                onPress={() => setConfirmDelete(true)}
              />
            </View>
          </>
        ) : null}
      </Sheet>
      <ConfirmSheet
        visible={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={tr("Delete this entry?", "यह प्रविष्टि हटाएँ?")}
        body={tr("It can’t be brought back.", "इसे वापस नहीं लाया जा सकता।")}
        confirm={{ label: tr("Delete", "हटाएँ"), danger: true, loading: deleting, onPress: () => void removeOpen() }}
        cancelLabel={tr("Keep it", "रहने दें")}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  empty: { marginTop: 32 },
  entry: { borderWidth: 1, borderRadius: 20, paddingVertical: 14, paddingHorizontal: 16 },
});
