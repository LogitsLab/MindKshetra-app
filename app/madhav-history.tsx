import React, { useRef, useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { markSessionToOpen } from "@/state/sessionHandoff";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { EmptyState, Field, Group, SectionHeading } from "@/components/ui";
import { ConversationRow, useConversationActions } from "@/components/madhav/ConversationRows";
import { chatApi, type ChatSessionRow } from "@/api/endpoints";
import { useTheme } from "@/context/ThemeContext";
import { useTr } from "@/hooks/useYou";
import { spacing } from "@/theme/tokens";

const WEEK_MS = 7 * 24 * 3600 * 1000;

/** All conversations: search, this week / earlier, hold to rename or delete. */
export default function MadhavHistoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const tr = useTr();
  const params = useLocalSearchParams<{ rename?: string }>();
  const [rows, setRows] = useState<ChatSessionRow[] | null>(null);
  const [q, setQ] = useState("");
  const [renaming, setRenaming] = useState<ChatSessionRow | null>(null);
  const [renameText, setRenameText] = useState("");

  const load = useCallback(() => {
    chatApi
      .sessions(100)
      .then((r) => setRows(r.sessions ?? []))
      .catch(() => setRows([]));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  // "Rename" from the Madhav tab opens the field once. The param is consumed
  // (and cleared) so a later reload can't reopen it over what's being typed.
  const renameHandled = useRef<string | null>(null);
  useEffect(() => {
    if (!params.rename || !rows || renameHandled.current === params.rename) return;
    renameHandled.current = params.rename;
    const row = rows.find((r) => r.id === params.rename);
    if (row) {
      setRenaming(row);
      setRenameText(row.title ?? "");
    }
    router.setParams({ rename: undefined });
  }, [params.rename, rows, router]);

  const onHold = useConversationActions(load, (row) => {
    setRenaming(row);
    setRenameText(row.title ?? "");
  });

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!rows) return [];
    if (!needle) return rows;
    return rows.filter((r) =>
      [r.title, r.preview, r.last_reply].some((t) => (t ?? "").toLowerCase().includes(needle))
    );
  }, [rows, q]);

  const now = Date.now();
  const thisWeek = filtered.filter((r) => now - new Date(r.updated_at).getTime() < WEEK_MS);
  const earlier = filtered.filter((r) => now - new Date(r.updated_at).getTime() >= WEEK_MS);
  const open = (row: ChatSessionRow) => {
    markSessionToOpen(row.id);
    router.push({ pathname: "/madhav", params: { session: row.id } });
  };

  return (
    <Screen testID="screen-madhav-history" padded={false}>
      <View style={styles.bar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr("Back", "वापस")}
          onPress={() => router.back()}
          style={[styles.back, { backgroundColor: colors.raised }]}
        >
          <Icon name="chevronLeft" size={20} color={colors.text} />
        </Pressable>
        <Text variant="head" accessibilityRole="header" style={{ flex: 1, textAlign: "center" }}>
          {tr("All conversations", "सभी बातचीत")}
        </Text>
        <View style={{ width: 44 }} />
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: spacing.page, paddingBottom: insets.bottom + 48 }}
      >
        <View style={{ marginTop: 16 }}>
          <Field
            icon="search"
            value={q}
            onChangeText={setQ}
            placeholder={tr("Search your conversations", "अपनी बातचीत खोजें")}
            accessibilityLabel={tr("Search your conversations", "अपनी बातचीत खोजें")}
            returnKeyType="search"
          />
        </View>

        {renaming ? (
          <View style={[styles.rename, { backgroundColor: colors.field, borderColor: colors.cardEdge }]}>
            <Field
              label={tr("Rename", "नाम बदलें")}
              value={renameText}
              onChangeText={setRenameText}
              autoFocus
              maxLength={80}
            />
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Button
                  variant="secondary"
                  label={tr("Cancel", "रद्द करें")}
                  onPress={() => setRenaming(null)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  label={tr("Save", "सहेजें")}
                  disabled={!renameText.trim()}
                  onPress={() => {
                    const row = renaming;
                    setRenaming(null);
                    void chatApi.rename(row.id, renameText.trim()).then(load).catch(() => undefined);
                  }}
                />
              </View>
            </View>
          </View>
        ) : null}

        {rows && !filtered.length ? (
          <EmptyState
            icon="search"
            title={q ? tr("Nothing matches", "कुछ नहीं मिला") : tr("No conversations yet", "अभी कोई बातचीत नहीं")}
            body={
              q
                ? tr("Try another word from the conversation.", "बातचीत का कोई और शब्द आज़माएँ।")
                : tr("Ask Madhav anything; it will be kept here.", "माधव से कुछ भी पूछें; वह यहाँ रखा जाएगा।")
            }
          />
        ) : null}

        {thisWeek.length ? (
          <>
            <SectionHeading title={tr("This week", "इस सप्ताह")} style={{ marginTop: 20 }} />
            <Group>
              {thisWeek.map((r) => (
                <ConversationRow key={r.id} row={r} onPress={() => open(r)} onLongPress={() => onHold(r)} />
              ))}
            </Group>
          </>
        ) : null}
        {earlier.length ? (
          <>
            <SectionHeading title={tr("Earlier", "पहले")} />
            <Group>
              {earlier.map((r) => (
                <ConversationRow key={r.id} row={r} onPress={() => open(r)} onLongPress={() => onHold(r)} />
              ))}
            </Group>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: spacing.page,
    paddingTop: 8,
  },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  rename: { marginTop: 16, padding: 16, borderRadius: 20, borderWidth: 1, gap: 14 },
});
