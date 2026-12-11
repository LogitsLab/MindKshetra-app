import React, { useCallback, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { ConfirmSheet, Sheet } from "@/components/Sheet";
import { Text } from "@/components/Text";
import { Field } from "@/components/ui";
import { chatApi, type ChatSessionRow } from "@/api/endpoints";
import { clearChatSessionId, getChatSessionId } from "@/storage/local";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";

/** "Today, 08:12" / "27 Nov" — bilingual, sentence case. */
export function whenLabel(iso: string | undefined, lang: "en" | "hi", withTime = false): string {
  if (!iso) return "";
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const locale = lang === "hi" ? "hi-IN" : "en-GB";
  const time = d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hour12: false });
  if (sameDay) return withTime ? `${lang === "hi" ? "आज" : "Today"}, ${time}` : lang === "hi" ? "आज" : "Today";
  return d.toLocaleDateString(locale, { day: "numeric", month: "short" });
}

export function messagesLabel(n: number | undefined, lang: "en" | "hi"): string {
  const c = n ?? 0;
  if (lang === "hi") return `${c} संदेश`;
  return `${c} ${c === 1 ? "message" : "messages"}`;
}

export function Tag({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.tag, { backgroundColor: colors.brassTint }]}>
      <Text style={{ fontFamily: "Sora_600SemiBold", fontSize: 13, lineHeight: 18, color: colors.brassSoft }}>
        {text}
      </Text>
    </View>
  );
}

/**
 * Hold a conversation to rename or delete it (design v3, MadhavStates): one
 * in-app sheet with Rename, Delete and Cancel, a rename field, and a delete
 * confirmation. The same on every platform, the web included.
 */
export function useConversationSheet(onChanged: () => void): {
  open: (row: ChatSessionRow) => void;
  sheets: React.ReactNode;
} {
  const { lang } = useLanguage();
  const hi = lang === "hi";
  const [row, setRow] = useState<ChatSessionRow | null>(null);
  const [mode, setMode] = useState<"menu" | "rename" | "delete" | null>(null);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const close = () => {
    setMode(null);
    setFailed(false);
  };
  const open = useCallback((r: ChatSessionRow) => {
    setRow(r);
    setTitle(r.title ?? "");
    setFailed(false);
    setMode("menu");
  }, []);
  const name = row?.title?.trim() || (hi ? "बिना शीर्षक" : "Untitled");

  const saveName = async () => {
    if (!row || !title.trim()) return;
    setBusy(true);
    try {
      await chatApi.rename(row.id, title.trim());
      close();
      onChanged();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!row) return;
    setBusy(true);
    try {
      await chatApi.remove(row.id);
      // Madhav must not reopen (and keep writing to) a deleted chat.
      if ((await getChatSessionId()) === row.id) await clearChatSessionId();
      close();
      onChanged();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const sheets = (
    <>
      <Sheet visible={mode === "menu"} onClose={close} title={name} testID="conversation-sheet">
        <View style={{ gap: 10 }}>
          <Button testID="conversation-rename" variant="secondary" icon="pencil" label={hi ? "नाम बदलें" : "Rename"} onPress={() => setMode("rename")} />
          <Button testID="conversation-delete" variant="danger" icon="trash" label={hi ? "मिटाएँ" : "Delete"} onPress={() => setMode("delete")} />
          <Button variant="text" label={hi ? "रद्द करें" : "Cancel"} onPress={close} />
        </View>
      </Sheet>
      <Sheet visible={mode === "rename"} onClose={close} title={hi ? "नाम बदलें" : "Rename"}>
        <Field
          testID="conversation-rename-field"
          value={title}
          onChangeText={setTitle}
          autoFocus
          maxLength={80}
          accessibilityLabel={hi ? "बातचीत का नाम" : "Conversation name"}
          error={failed ? (hi ? "नाम नहीं बदल पाए। फिर कोशिश करें।" : "Couldn’t rename it. Try again.") : null}
          returnKeyType="done"
          onSubmitEditing={() => void saveName()}
        />
        <View style={{ gap: 10, marginTop: 16 }}>
          <Button testID="conversation-rename-save" label={hi ? "सहेजें" : "Save"} disabled={!title.trim()} loading={busy} onPress={() => void saveName()} />
          <Button variant="secondary" label={hi ? "रद्द करें" : "Cancel"} onPress={close} />
        </View>
      </Sheet>
      <ConfirmSheet
        visible={mode === "delete"}
        onClose={close}
        title={hi ? "यह बातचीत मिटाएँ?" : "Delete this conversation?"}
        body={
          failed
            ? hi
              ? "नहीं मिटा पाए। फिर कोशिश करें।"
              : "Couldn’t delete it. Try again."
            : hi
              ? `“${name}” आपके हर डिवाइस से हट जाएगी। इसे वापस नहीं लाया जा सकता।`
              : `“${name}” is removed from every device you use. It can’t be brought back.`
        }
        confirm={{ label: hi ? "मिटाएँ" : "Delete", danger: true, loading: busy, onPress: () => void remove() }}
        cancelLabel={hi ? "रहने दें" : "Keep it"}
      />
    </>
  );
  return { open, sheets };
}

export function ConversationRow({
  row,
  onPress,
  onLongPress,
}: {
  row: ChatSessionRow;
  onPress: () => void;
  onLongPress?: () => void;
}) {
  const { colors } = useTheme();
  const { lang } = useLanguage();
  const title = row.title?.trim() || (lang === "hi" ? "बिना शीर्षक" : "Untitled");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={lang === "hi" ? "दबाए रखें: नाम बदलें या मिटाएँ" : "Hold to rename or delete"}
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceHover }]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body" numberOfLines={1}>
          {title}
        </Text>
        <Text variant="muted">
          {whenLabel(row.updated_at, lang)} · {messagesLabel(row.message_count, lang)}
        </Text>
      </View>
      {row.first_cited_ref ? <Tag text={row.first_cited_ref} /> : null}
      <Icon name="chevronRight" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  row: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
});
