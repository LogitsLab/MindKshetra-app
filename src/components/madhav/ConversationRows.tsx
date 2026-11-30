import React from "react";
import { ActionSheetIOS, Alert, Platform, Pressable, StyleSheet, View } from "react-native";
import { Icon } from "@/components/Icon";
import { Text } from "@/components/Text";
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
 * Hold a conversation to rename or delete it (design v3, MadhavStates).
 * Rename uses the platform prompt where there is one (iOS); elsewhere the
 * caller's onRename opens its own field.
 */
export function useConversationActions(onChanged: () => void, onRename?: (row: ChatSessionRow) => void) {
  const { lang } = useLanguage();
  const hi = lang === "hi";
  const confirmDelete = (row: ChatSessionRow) =>
    Alert.alert(
      hi ? "यह बातचीत मिटाएँ?" : "Delete this conversation?",
      hi ? "इसे वापस नहीं लाया जा सकता।" : "It can’t be brought back.",
      [
        { text: hi ? "रहने दें" : "Keep it", style: "cancel" },
        {
          text: hi ? "मिटाएँ" : "Delete",
          style: "destructive",
          onPress: () => {
            void chatApi
              .remove(row.id)
              .then(async () => {
                // Madhav must not reopen (and keep writing to) a deleted chat.
                if ((await getChatSessionId()) === row.id) await clearChatSessionId();
                onChanged();
              })
              .catch(() => Alert.alert(hi ? "नहीं मिटा पाए" : "Couldn’t delete", hi ? "फिर कोशिश करें।" : "Try again."));
          },
        },
      ]
    );
  const rename = (row: ChatSessionRow) => {
    if (Platform.OS === "ios") {
      Alert.prompt(
        hi ? "नाम बदलें" : "Rename",
        undefined,
        (title) => {
          if (!title?.trim()) return;
          void chatApi.rename(row.id, title.trim()).then(onChanged).catch(() => undefined);
        },
        "plain-text",
        row.title ?? ""
      );
      return;
    }
    onRename?.(row);
  };
  return (row: ChatSessionRow) => {
    const options = [hi ? "नाम बदलें" : "Rename", hi ? "मिटाएँ" : "Delete", hi ? "रद्द करें" : "Cancel"];
    if (Platform.OS === "ios") {
      ActionSheetIOS.showActionSheetWithOptions(
        { options, destructiveButtonIndex: 1, cancelButtonIndex: 2, title: row.title ?? undefined },
        (i) => {
          if (i === 0) rename(row);
          if (i === 1) confirmDelete(row);
        }
      );
      return;
    }
    Alert.alert(row.title ?? (hi ? "बातचीत" : "Conversation"), undefined, [
      { text: options[0], onPress: () => rename(row) },
      { text: options[1], style: "destructive", onPress: () => confirmDelete(row) },
      { text: options[2], style: "cancel" },
    ]);
  };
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
