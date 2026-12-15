import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon } from "@/components/Icon";
import { MarkdownText } from "@/components/MarkdownText";
import { Text } from "@/components/Text";
import type { AppLang } from "@/i18n/dictionary";
import { localDigits } from "@/hooks/useYou";
import { parseMadhavReply, stepItems } from "@/madhav/replyFormat";
import { spacing } from "@/theme/tokens";
import type { ThemeColors } from "@/theme/tokens";
import type { Citation } from "@/types";

/**
 * Madhav's three-part card (web parity: components/madhav/MadhavReply.tsx):
 * a story, the verse with what it means for them, and what to do. Labels are
 * UI chrome, never model text; a part with no words yet has no label. Sentence
 * case in both languages (design v3), so Devanagari is never uppercased.
 */
export function MadhavCard({
  content,
  verses,
  lang,
  writing,
  colors,
  multiplier,
  onPressCitation,
}: {
  content: string;
  verses: Citation[];
  lang: AppLang;
  writing: boolean;
  colors: ThemeColors;
  multiplier: number;
  onPressCitation: (c: Citation) => void;
}) {
  const hi = lang === "hi";
  const tr = (en: string, hiText: string) => (hi ? hiText : en);
  const sections = parseMadhavReply(content, { streaming: writing });

  return (
    <View style={{ gap: spacing.lg }}>
      {sections.map((s, i) => {
        if (s.kind === "lead" || s.kind === "close") {
          return <MarkdownText key={i} text={s.text} variant="body" color={colors.textSoft} />;
        }
        if (s.kind === "story") {
          return (
            <View key={i} accessibilityLabel={tr("A story for you", "आपके लिए एक कहानी")}>
              <Text variant="label" color={colors.brassSoft}>
                {tr("A story for you", "आपके लिए एक कहानी")}
              </Text>
              <View style={{ marginTop: 6 }}>
                <MarkdownText text={s.text} variant="body" color={colors.textSoft} />
              </View>
            </View>
          );
        }
        if (s.kind === "verse") {
          if (!s.ref) {
            return <MarkdownText key={i} text={s.text} variant="body" color={colors.textSoft} />;
          }
          const v = verses.find((x) => x.ref === s.ref);
          const ref = localDigits(s.ref, lang);
          return (
            <View
              key={i}
              style={[styles.verse, { backgroundColor: colors.brassTint, borderColor: colors.brassOutline }]}
            >
              <Text variant="label" color={colors.brassSoft}>
                {tr(`Krishna says · ${ref}`, `कृष्ण कहते हैं · ${ref}`)}
              </Text>
              {v?.sanskrit ? (
                <Text variant="sanskrit" style={{ marginTop: spacing.sm, fontSize: 17 * multiplier, lineHeight: 30 * multiplier }}>
                  {v.sanskrit}
                </Text>
              ) : null}
              {v ? (
                <Text variant="soft" style={{ marginTop: spacing.sm, fontStyle: hi ? "normal" : "italic" }}>
                  {hi && v.hindi ? v.hindi : v.english}
                </Text>
              ) : null}
              <View style={{ marginTop: spacing.sm }}>
                <MarkdownText text={s.text} variant="body" color={colors.text} />
              </View>
              {v ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={tr(`Read verse ${s.ref}`, `श्लोक ${ref} पढ़ें`)}
                  onPress={() => onPressCitation(v)}
                  style={({ pressed }) => [styles.read, { opacity: pressed ? 0.7 : 1 }]}
                >
                  <Icon name="book" size={14} color={colors.brassSoft} />
                  <Text variant="label" color={colors.brassSoft}>
                    {tr("Read the verse", "श्लोक पढ़ें")}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          );
        }
        const items = stepItems(s.text);
        return (
          <View key={i} accessibilityLabel={tr("What to do", "क्या करें")}>
            <Text variant="label" color={colors.brassSoft}>
              {tr("What to do", "क्या करें")}
            </Text>
            <View style={{ marginTop: spacing.sm, gap: spacing.sm }}>
              {items.map((item, n) => (
                <View key={n} style={styles.step}>
                  <View style={[styles.num, { borderColor: colors.brassOutline }]}>
                    <Text variant="label" color={colors.brassSoft} style={{ fontSize: 12, lineHeight: 16 }}>
                      {localDigits(String(n + 1), lang)}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <MarkdownText text={item} variant="body" color={colors.textSoft} />
                  </View>
                </View>
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  verse: { borderWidth: 1, borderRadius: 16, padding: 16 },
  read: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: spacing.sm, minHeight: 36, alignSelf: "flex-start" },
  step: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  num: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center", marginTop: 2 },
});
