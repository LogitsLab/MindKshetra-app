import React from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { Icon } from "@/components/Icon";
import { MarkdownText } from "@/components/MarkdownText";
import { MadhavCard } from "@/components/chat/MadhavCard";
import { hasMadhavSections, parseMadhavReply } from "@/madhav/replyFormat";
import type { AppLang } from "@/i18n/dictionary";
import { localDigits } from "@/hooks/useYou";
import { images } from "@/theme/assets";
import { radii } from "@/theme/tokens";
import type { ThemeColors } from "@/theme/tokens";
import type { Citation } from "@/types";

type Props = {
  isUser: boolean;
  content: string;
  chartEpigraph?: string;
  citations?: Citation[];
  /** The verse on Madhav's card (the stream's `verse` event). */
  verse?: Citation;
  lang: AppLang;
  /** This reply is still arriving. */
  writing: boolean;
  /** A message that hasn't reached Madhav yet (offline). */
  pending?: boolean;
  multiplier: number;
  colors: ThemeColors;
  onPressCitation: (c: Citation) => void;
  onShare?: () => void;
  onSave?: () => void;
  saved?: boolean;
  onReport?: () => void;
};

/**
 * One turn (design v3: MadhavChat). The person's words sit right; Madhav's
 * reply carries his portrait, what it draws on from a chart, the verses it
 * names as chips that open the verse, and quiet actions once it is complete.
 * Memoized so streaming tokens re-render only the last turn.
 */
export const MessageBubble = React.memo(function MessageBubble({
  isUser,
  content,
  chartEpigraph,
  citations,
  verse,
  lang,
  writing,
  pending,
  multiplier,
  colors,
  onPressCitation,
  onShare,
  onSave,
  saved,
  onReport,
}: Props) {
  const hi = lang === "hi";
  if (isUser) {
    return (
      <View style={{ alignSelf: "flex-end", maxWidth: "86%", alignItems: "flex-end" }}>
        <View style={[styles.user, { backgroundColor: colors.raised, borderColor: colors.cardEdge }]}>
          <Text variant="body">{content}</Text>
        </View>
        {pending ? (
          <Text variant="muted" style={{ marginTop: 4 }}>
            {hi ? "भेजने की प्रतीक्षा में" : "Waiting to send"}
          </Text>
        ) : null}
      </View>
    );
  }

  const card = hasMadhavSections(content);
  const cardRefs = card
    ? new Set(parseMadhavReply(content).filter((s) => s.kind === "verse" && s.ref).map((s) => s.ref))
    : new Set<string | undefined>();
  // The card shows its verse in full; the chips below carry any others.
  const cites = (citations ?? []).filter((c) => !cardRefs.has(c.ref)).slice(0, 4);
  const cardVerses = [...(verse ? [verse] : []), ...(citations ?? [])];
  return (
    <View style={styles.reply}>
      <View style={styles.who}>
        <Image source={images.madhavPortrait} style={[styles.portrait, { borderColor: colors.brassOutline }]} accessibilityIgnoresInvertColors />
        <Text variant="label" color={colors.brassSoft}>
          {hi ? "माधव" : "Madhav"}
          {writing ? <Text variant="muted">{hi ? " लिख रहे हैं…" : " writing…"}</Text> : null}
        </Text>
      </View>
      {chartEpigraph ? (
        <View style={[styles.epigraph, { backgroundColor: colors.brassTint }]}>
          <Text variant="label" color={colors.brassSoft}>
            {hi ? "आपकी कुंडली से" : "From your chart"}
          </Text>
          <Text variant="body" style={{ marginTop: 4, fontSize: 15 * multiplier, lineHeight: (hi ? 26 : 22) * multiplier }}>
            {chartEpigraph}
          </Text>
        </View>
      ) : null}
      {content && card ? (
        <MadhavCard
          content={content}
          verses={cardVerses}
          lang={lang}
          writing={writing}
          colors={colors}
          multiplier={multiplier}
          onPressCitation={onPressCitation}
        />
      ) : content ? (
        <MarkdownText text={content} variant="body" color={colors.textSoft} />
      ) : (
        <Text variant="body" color={colors.textMuted}>
          …
        </Text>
      )}
      {cites.length ? (
        <View style={styles.cites}>
          {cites.map((c) => (
            <Pressable
              key={String(c.id)}
              accessibilityRole="button"
              accessibilityLabel={hi ? `श्लोक ${localDigits(c.ref, lang)} खोलें` : `Open verse ${c.ref}`}
              onPress={() => onPressCitation(c)}
              style={({ pressed }) => [styles.cite, { backgroundColor: pressed ? colors.surfaceHover : colors.brassTint }]}
            >
              <Icon name="book" size={14} color={colors.brassSoft} />
              <Text variant="label" color={colors.brassSoft}>
                {localDigits(c.ref || String(c.id), lang)}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {!writing && content && (onShare || onSave || onReport) ? (
        <View style={styles.actions}>
          {onShare ? <Action icon="share" label={hi ? "साझा करें" : "Share"} onPress={onShare} colors={colors} /> : null}
          {onSave ? (
            <Action icon="bookmark" label={saved ? (hi ? "सहेजा गया" : "Saved") : hi ? "उत्तर सहेजें" : "Save reply"} onPress={onSave} colors={colors} active={saved} />
          ) : null}
          {onReport ? <Action icon="alert" label={hi ? "समस्या बताएँ" : "Report a problem"} onPress={onReport} colors={colors} /> : null}
        </View>
      ) : null}
    </View>
  );
});

function Action({
  icon,
  label,
  onPress,
  colors,
  active,
}: {
  icon: "share" | "bookmark" | "alert";
  label: string;
  onPress: () => void;
  colors: ThemeColors;
  active?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={active != null ? { selected: active } : undefined}
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && { backgroundColor: colors.surfaceHover }]}
    >
      <Icon name={icon} size={18} color={active ? colors.brassSoft : colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  user: { borderWidth: 1, borderRadius: radii.md, borderBottomRightRadius: 6, paddingVertical: 12, paddingHorizontal: 16 },
  reply: { alignSelf: "stretch", marginTop: 8 },
  who: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  portrait: { width: 28, height: 28, borderRadius: 14, borderWidth: 1 },
  epigraph: { borderRadius: 16, padding: 14, marginBottom: 12 },
  cites: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  cite: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 36, paddingHorizontal: 12, borderRadius: 18 },
  actions: { flexDirection: "row", gap: 4, marginTop: 6, marginLeft: -10 },
  action: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
});
