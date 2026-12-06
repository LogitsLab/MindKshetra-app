import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Card, TextLink } from "@/components/ui";
import { astrologyApi } from "@/api/endpoints";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useNum, useTr } from "@/hooks/useYou";

/**
 * Pressure → practice (design v3: Jyotish "Today, for you", Reading): the
 * chart's leading tension, one verse and one small action. Fail-soft: if the
 * card can't be had, nothing is drawn.
 */
export type PracticeCardData = {
  area: string;
  fact: string;
  factHi?: string;
  timing: string | null;
  actionIndex: number;
  verse: { id: number; ref: string; english: string; hindi: string };
};

export function usePracticeCard(memberId: string | null | undefined) {
  const [card, setCard] = useState<PracticeCardData | null>(null);
  useEffect(() => {
    if (!memberId) {
      setCard(null);
      return;
    }
    let cancelled = false;
    astrologyApi
      .practiceCard(memberId)
      .then((data) => {
        if (!cancelled && data?.verse) setCard(data as PracticeCardData);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [memberId]);
  return card;
}

export function PressurePracticeCard({
  memberId,
  name,
  variant = "reading",
  onOpenReading,
}: {
  memberId: string;
  name?: string;
  /** "today": the Jyotish tab's card with its own primary; "reading": inside a reading. */
  variant?: "today" | "reading";
  onOpenReading?: () => void;
}) {
  const router = useRouter();
  const tr = useTr();
  const num = useNum();
  const { t, lang } = useLanguage();
  const { colors } = useTheme();
  const card = usePracticeCard(memberId);
  if (!card) return null;
  const action = t(`ppAction_${card.area}_${card.actionIndex}` as never) || card.fact;
  const fact = lang === "hi" && card.factHi ? card.factHi : card.fact;
  const excerptSource = lang === "hi" ? card.verse.hindi : card.verse.english;
  const excerpt = excerptSource.length > 160 ? `${excerptSource.slice(0, 160).trimEnd()}…` : excerptSource;

  return (
    <Card lamp style={{ marginTop: 16 }}>
      <Text variant="label" color={colors.brassSoft}>
        {variant === "today"
          ? name
            ? tr(`Today, for you · ${name}`, `आज, आपके लिए · ${name}`)
            : tr("Today, for you", "आज, आपके लिए")
          : tr("Pressure → practice", "दबाव → अभ्यास")}
      </Text>
      <Text variant="title" style={{ marginTop: 6 }}>
        {fact}
      </Text>
      {card.timing ? (
        <Text variant="muted" style={{ marginTop: 4 }}>
          {card.timing}
        </Text>
      ) : null}
      <View style={[styles.split, { borderTopColor: colors.line }]}>
        <Text variant="soft">{excerpt}</Text>
        <TextLink
          label={tr(`Gita ${card.verse.ref} · read the full verse`, `गीता ${num(card.verse.ref)} · पूरा श्लोक पढ़ें`)}
          onPress={() => router.push(`/sloka/${card.verse.id}`)}
        />
      </View>
      <View style={[styles.split, { borderTopColor: colors.line }]}>
        <Text variant="label">{tr("One small action today", "आज एक छोटा कदम")}</Text>
        <Text variant="body" style={{ marginTop: 4 }}>
          {action}
        </Text>
      </View>
      {variant === "today" && onOpenReading ? (
        <Button testID="jyotish-open-reading" style={{ marginTop: 16 }} label={tr("Open today’s reading", "आज का पठन खोलें")} onPress={onOpenReading} />
      ) : (
        <Text variant="muted" style={{ marginTop: 12 }}>
          {tr("Read alongside your chart, a companion, not a verdict.", "कुंडली के साथ पढ़ा गया, एक साथी, कोई फ़ैसला नहीं।")}
        </Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  split: { marginTop: 14, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
});
