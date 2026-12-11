import React, { useCallback, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { markSessionToOpen } from "@/state/sessionHandoff";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Chip, ChipWrap, Group, Row, SectionHeading } from "@/components/ui";
import { Painting } from "@/components/Painting";
import { YouActions } from "@/components/ScreenHeader";
import { ConversationRow, Tag, messagesLabel, useConversationSheet, whenLabel } from "@/components/madhav/ConversationRows";
import { astrologyApi, chatApi, type ChatSessionRow } from "@/api/endpoints";
import { useLanguage } from "@/context/LanguageContext";
import { useMadhav } from "@/context/MadhavContext";
import { useTheme } from "@/context/ThemeContext";
import { useFeaturedVerses } from "@/hooks/useFeaturedVerses";
import { useNum, useTr, useYou } from "@/hooks/useYou";
import { images } from "@/theme/assets";
import { mediaOverlay, spacing } from "@/theme/tokens";

/**
 * The Madhav tab (design v3, row G): a hub, not a chat. New conversation is
 * the one brass button; Incognito keeps nothing; Continue picks up the latest;
 * Previous conversations with See all; a note on what is kept; Start-with
 * chips; and a care row. The floating badge steps aside here.
 */
export default function MadhavTabScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { lang } = useLanguage();
  const tr = useTr();
  const num = useNum();
  const { initial, isSignedIn, isMember } = useYou();
  const { attachVerse, askAboutChart, ask } = useMadhav();
  const { verses } = useFeaturedVerses();
  const [rows, setRows] = useState<ChatSessionRow[] | null>(null);

  const [selfChart, setSelfChart] = useState<{ id: string; name: string } | null>(null);

  const load = useCallback(() => {
    if (!isSignedIn) {
      setRows([]);
      return;
    }
    chatApi
      .sessions(6)
      .then((r) => setRows(r.sessions ?? []))
      .catch(() => setRows([]));
    if (isMember) {
      astrologyApi
        .members()
        .then((r) => {
          const m = r.members?.find((x) => x.relationship === "self") ?? r.members?.[0] ?? null;
          setSelfChart(m ? { id: m.id, name: m.name } : null);
        })
        .catch(() => undefined);
    }
  }, [isSignedIn, isMember]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const { open: onHold, sheets } = useConversationSheet(load);

  const votd = verses[0]?.sloka;
  const latest = rows?.[0];
  const previous = rows?.slice(1, 5) ?? [];
  const bottomPad = spacing.tabBar + insets.bottom + spacing.xl;

  return (
    <Screen testID="screen-madhav-tab" padded={false} edges={["top", "left", "right"]}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: spacing.page, paddingTop: 12, paddingBottom: bottomPad }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text variant="display" accessibilityRole="header">
              {tr("Madhav", "माधव")}
            </Text>
            <Text variant="muted" style={{ marginTop: 4 }}>
              {tr("Your guide in the Gita", "गीता में आपके मार्गदर्शक")}
            </Text>
          </View>
          <YouActions initial={initial} />
        </View>

        {/* The hero: Madhav's painting, portrait, the one brass button. */}
        <View style={[styles.hero, { backgroundColor: mediaOverlay.ground }]}>
          <Painting source={images.pathMadhav} focus={[0.62, 0.58]} />
          <LinearGradient
            pointerEvents="none"
            colors={["rgba(7,9,15,0.20)", "rgba(7,9,15,0.46)", "rgba(7,9,15,0.84)"]}
            locations={[0, 0.45, 1]}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.heroBody}>
            <Image
              source={images.madhavPortrait}
              style={[styles.heroPortrait, { borderColor: colors.brassOutline }]}
              accessibilityIgnoresInvertColors
            />
            <Text
              style={{ fontFamily: "Fraunces_600SemiBold", fontSize: 23, lineHeight: lang === "hi" ? 36 : 29, color: colors.onMedia, marginTop: 12 }}
            >
              {tr("Ask Madhav anything", "माधव से कुछ भी पूछें")}
            </Text>
            <Text style={{ fontFamily: "Sora_400Regular", fontSize: 15, lineHeight: lang === "hi" ? 26 : 22, color: colors.onMediaMuted, marginTop: 6 }}>
              {tr(
                "He answers from the Gita and names every verse he draws on.",
                "वे गीता से उत्तर देते हैं और हर उस श्लोक का नाम बताते हैं जिससे वे सीखते हैं।"
              )}
            </Text>
            <View style={{ marginTop: 16, gap: 10, alignSelf: "stretch" }}>
              <Button
                testID="madhav-new"
                label={tr("New conversation", "नई बातचीत")}
                icon="plus"
                onPress={() => router.push("/madhav?mode=new")}
              />
              <Pressable
                testID="madhav-incognito"
                accessibilityRole="button"
                onPress={() => router.push("/madhav?mode=incognito")}
                style={({ pressed }) => [styles.incognito, { opacity: pressed ? 0.85 : 1 }]}
              >
                <Icon name="eyeOff" size={18} color={colors.onMedia} />
                <Text style={{ fontFamily: "Sora_600SemiBold", fontSize: 15, lineHeight: 22, color: colors.onMedia }}>
                  {tr("Incognito · nothing is kept", "गुप्त · कुछ भी नहीं रखा जाता")}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        {rows && rows.length === 0 ? (
          <View style={{ marginTop: 28 }}>
            <Text variant="title">{tr("Your conversations will appear here", "आपकी बातचीत यहाँ दिखेगी")}</Text>
            <Text variant="soft" style={{ marginTop: 6 }}>
              {tr(
                "Ask about a verse, a decision or a hard day. Each answer names the verses it draws on.",
                "किसी श्लोक, निर्णय या कठिन दिन के बारे में पूछें। हर उत्तर उन श्लोकों का नाम बताता है जिनसे वह आता है।"
              )}
            </Text>
          </View>
        ) : null}

        {latest ? (
          <>
            <SectionHeading title={tr("Continue", "जारी रखें")} style={{ marginTop: 28 }} />
            <Pressable
              testID="madhav-continue"
              accessibilityRole="button"
              onPress={() => {
                markSessionToOpen(latest.id);
                router.push({ pathname: "/madhav", params: { session: latest.id } });
              }}
              onLongPress={() => onHold(latest)}
              style={({ pressed }) => [
                styles.continue,
                { backgroundColor: pressed ? colors.surfaceHover : colors.field, borderColor: colors.cardEdge },
              ]}
            >
              <View style={styles.metaRow}>
                <Text variant="muted">
                  {whenLabel(latest.updated_at, lang, true)} · {messagesLabel(latest.message_count, lang)}
                </Text>
                {latest.first_cited_ref ? <Tag text={latest.first_cited_ref} /> : null}
              </View>
              <Text variant="head" style={{ marginTop: 6 }} numberOfLines={2}>
                {latest.title || tr("Your last conversation", "आपकी पिछली बातचीत")}
              </Text>
              {latest.last_reply ? (
                <Text variant="soft" style={{ marginTop: 4 }} numberOfLines={2}>
                  {tr("Madhav: ", "माधव: ")}
                  {latest.last_reply}
                </Text>
              ) : null}
            </Pressable>
          </>
        ) : null}

        {previous.length ? (
          <>
            <SectionHeading
              title={tr("Previous conversations", "पिछली बातचीत")}
              action={tr("See all", "सभी देखें")}
              onAction={() => router.push("/madhav-history")}
              style={{ marginTop: 28 }}
            />
            <Group>
              {previous.map((row) => (
                <ConversationRow
                  key={row.id}
                  row={row}
                  onPress={() => {
                    markSessionToOpen(row.id);
                    router.push({ pathname: "/madhav", params: { session: row.id } });
                  }}
                  onLongPress={() => onHold(row)}
                />
              ))}
            </Group>
          </>
        ) : null}

        {rows && rows.length > 0 ? (
        <View style={styles.note}>
          <Icon name="lock" size={18} color={colors.textMuted} />
          <Text variant="muted" style={{ flex: 1 }}>
            {isSignedIn
              ? tr(
                  "Conversations stay in your account so you can come back to them. Hold one to rename or delete it; delete all in Settings › Privacy. Incognito keeps nothing.",
                  "बातचीत आपके खाते में रहती है ताकि आप उस पर लौट सकें। नाम बदलने या मिटाने के लिए उसे दबाए रखें; सभी को सेटिंग › निजता में मिटाएँ। गुप्त में कुछ नहीं रखा जाता।"
                )
              : tr(
                  "Sign in to keep your conversations and come back to them. Incognito keeps nothing.",
                  "अपनी बातचीत रखने और उस पर लौटने के लिए साइन इन करें। गुप्त में कुछ नहीं रखा जाता।"
                )}
          </Text>
        </View>
        ) : null}

        <SectionHeading title={tr("Start with", "इससे शुरू करें")} style={{ marginTop: 28 }} />
        <ChipWrap>
          {votd ? (
            <Chip
              size="small"
              icon="book"
              label={`${tr("Today’s verse", "आज का श्लोक")} · ${num(`${votd.chapter}.${votd.verse_number}`)}`}
              onPress={() => {
                attachVerse(votd.id);
                router.push("/madhav?mode=new");
              }}
            />
          ) : null}
          <Chip
            size="small"
            icon="chart"
            label={tr("My chart", "मेरी कुंडली")}
            onPress={() => {
              if (!selfChart) return router.push("/(tabs)/astrology");
              askAboutChart(selfChart.id, undefined, selfChart.name);
              router.push("/madhav");
            }}
          />
          <Chip
            size="small"
            icon="heart"
            label={tr("How I feel", "मेरा मन कैसा है")}
            onPress={() => router.push("/(tabs)/mood")}
          />
          <Chip
            size="small"
            icon="moon"
            label={tr("Today’s sky", "आज का आकाश")}
            onPress={() => {
              ask(tr("What does today’s sky ask of me?", "आज का आकाश मुझसे क्या कहता है?"));
              router.push("/madhav?mode=new");
            }}
          />
        </ChipWrap>

        <Group style={{ marginTop: 24 }}>
          <Row
            icon="heart"
            title={tr("Feeling unsafe? Talk to a person now", "असुरक्षित महसूस कर रहे हैं? अभी किसी व्यक्ति से बात करें")}
            subtitle={tr("Helplines, free and confidential", "हेल्पलाइन, निःशुल्क और गोपनीय")}
            onPress={() => router.push("/care")}
          />
        </Group>
      </ScrollView>
      {sheets}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  hero: {
    marginTop: 20,
    minHeight: 372,
    borderRadius: 24,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  heroBody: { padding: 20, alignItems: "flex-start" },
  heroPortrait: { width: 56, height: 56, borderRadius: 28, borderWidth: 1.5 },
  incognito: {
    height: 48,
    borderRadius: 24,
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "rgba(7,9,15,0.42)",
    borderWidth: 1,
    borderColor: "rgba(246,243,236,0.28)",
  },
  continue: { paddingVertical: 16, paddingHorizontal: 18, borderRadius: 20, borderWidth: 1 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  note: { flexDirection: "row", gap: 10, marginTop: 16 },
});
