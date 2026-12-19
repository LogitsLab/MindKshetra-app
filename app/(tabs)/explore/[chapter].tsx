import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { Page } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { ChapterListenPlayer } from "@/components/ChapterListenPlayer";
import { ChapterTranslationAudio } from "@/components/ChapterTranslationAudio";
import { Sheet } from "@/components/Sheet";
import {
  Card,
  Chip,
  ChipWrap,
  EmptyState,
  ErrorState,
  Group,
  IconButton,
  ProgressBar,
  SectionHeading,
  TextLink,
} from "@/components/ui";
import { contentApi, userApi } from "@/api/endpoints";
import { chapterMoral, chapterSummary, getChapterMeta } from "@/data/chapters";
import { plainWordsFor } from "@/data/plainWords";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useReadingProgress } from "@/hooks/useReadingProgress";
import { useNum, useTr } from "@/hooks/useYou";
import { firstPada, verseGloss } from "@/utils/verseDisplay";
import type { Sloka } from "@/types";

type Filter = "all" | "unread" | "saved";

/**
 * A chapter (design v3, board Chapter): its name and Sanskrit name, how much
 * is read, the summary with the heart of it, then every verse with a read
 * mark, filters for unread and saved, and "Continue at …" docked at the foot.
 */
export default function ChapterScreen() {
  const { chapter } = useLocalSearchParams<{ chapter: string }>();
  const router = useRouter();
  const chapterNum = Number(chapter);
  const meta = getChapterMeta(chapterNum);
  const { colors } = useTheme();
  const { lang } = useLanguage();
  const tr = useTr();
  const n = useNum();
  const { isSignedIn, isAnonymous } = useAuth();
  const progress = useReadingProgress();
  const [slokas, setSlokas] = useState<Sloka[]>([]);
  const [saved, setSaved] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [filter, setFilter] = useState<Filter>("all");
  const [fullSummary, setFullSummary] = useState(false);
  const [jumpOpen, setJumpOpen] = useState(false);
  const L = lang === "hi" ? "hi" : "en";

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setFailed(false);
    contentApi
      .slokas({ chapter: chapterNum, limit: 100 })
      .then((res) => {
        if (alive) setSlokas((res.slokas ?? []).slice().sort((a, b) => a.verse_number - b.verse_number));
      })
      .catch(() => {
        if (alive) setFailed(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [chapterNum, reload]);

  useEffect(() => {
    if (!isSignedIn || isAnonymous) {
      setSaved(new Set());
      return;
    }
    let alive = true;
    userApi
      .favorites()
      .then((r) => {
        if (alive) setSaved(new Set((r.slokas ?? []).map((s) => s.id)));
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [isSignedIn, isAnonymous]);

  const done = useMemo(() => new Set(progress.completed), [progress.completed]);
  const readHere = slokas.filter((s) => done.has(s.id)).length;
  const total = meta?.verses_count ?? slokas.length;
  const cursorVerse =
    progress.cursor?.chapter === chapterNum
      ? progress.cursor.verse
      : slokas.find((s) => s.id === progress.continueSlokaId)?.verse_number ?? null;
  const next = cursorVerse != null ? slokas.find((s) => s.verse_number === cursorVerse) : slokas.find((s) => !done.has(s.id));
  const summary = chapterSummary(meta, L);
  const paragraphs = summary.split(/\n\n+/).map((p) => p.trim()).filter(Boolean);
  const moral = chapterMoral(meta, L);
  const name = meta ? (L === "hi" ? meta.name_hi || meta.name : meta.name) : "";
  const listed = slokas.filter((s) =>
    filter === "unread" ? !done.has(s.id) : filter === "saved" ? saved.has(s.id) : true
  );

  const footer =
    next && !loading ? (
      <Button
        testID="chapter-continue"
        label={
          readHere === 0 && next.verse_number === 1
            ? tr(`Begin at ${chapterNum}.1`, `${n(`${chapterNum}.1`)} से शुरू करें`)
            : tr(`Continue at ${chapterNum}.${next.verse_number}`, `${n(`${chapterNum}.${next.verse_number}`)} से आगे पढ़ें`)
        }
        onPress={() => router.push(`/sloka/${next.id}`)}
      />
    ) : undefined;

  return (
    <Page
      testID="screen-chapter"
      title={tr(`Chapter ${n(chapterNum)}`, `अध्याय ${n(chapterNum)}`)}
      fallback={"/(tabs)/explore" as Href}
      actions={
        <IconButton icon="search" label={tr("Search this chapter", "इस अध्याय में खोजें")} onPress={() => router.push("/search")} />
      }
      footer={footer}
    >
      <Text variant="display" accessibilityRole="header" style={{ marginTop: 20 }}>
        {name}
      </Text>
      {meta?.name_sanskrit ? (
        <Text style={{ marginTop: 6, fontFamily: "NotoSerifDevanagari_500Medium", fontSize: 20, lineHeight: 34, color: colors.brassSoft }}>
          {meta.name_sanskrit}
        </Text>
      ) : null}
      <View style={styles.progressRow}>
        <ProgressBar value={total ? readHere / total : 0} style={{ flex: 1 }} />
        <Text variant="muted">{tr(`${n(readHere)} of ${n(total)} read`, `${n(total)} में से ${n(readHere)} पढ़े`)}</Text>
      </View>

      {paragraphs.length ? (
        <>
          {(fullSummary ? paragraphs : paragraphs.slice(0, 1)).map((p) => (
            <Text key={p.slice(0, 32)} variant="body" color={colors.textSoft} style={{ marginTop: 20 }}>
              {p}
            </Text>
          ))}
          {paragraphs.length > 1 ? (
            <TextLink
              label={fullSummary ? tr("Show less", "कम दिखाएँ") : tr("Read the full summary", "पूरा सार पढ़ें")}
              onPress={() => setFullSummary((v) => !v)}
            />
          ) : null}
        </>
      ) : null}

      {moral ? (
        <Card style={{ marginTop: 20 }}>
          <Text variant="label" color={colors.brassSoft}>
            {tr("The heart of it", "इसका सार")}
          </Text>
          <Text variant="section" style={{ marginTop: 6 }}>
            {moral}
          </Text>
        </Card>
      ) : null}

      {slokas.length ? (
        <View style={{ marginTop: 20 }}>
          <ChapterListenPlayer chapter={chapterNum} verseNumbers={slokas.map((s) => s.verse_number)} />
        </View>
      ) : null}

      <View style={{ marginTop: 20 }}>
        <ChapterTranslationAudio chapter={chapterNum} />
      </View>

      <SectionHeading
        title={tr("Verses", "श्लोक")}
        action={slokas.length ? tr("Jump to a verse", "श्लोक पर जाएँ") : undefined}
        onAction={() => setJumpOpen(true)}
      />
      <ChipWrap>
        {(
          [
            ["all", tr("All", "सभी")],
            ["unread", tr("Unread", "अपठित")],
            ...(isSignedIn && !isAnonymous ? [["saved", tr("Saved", "सहेजे")]] : []),
          ] as [Filter, string][]
        ).map(([key, label]) => (
          <Chip key={key} size="small" label={label} selected={filter === key} onPress={() => setFilter(key)} />
        ))}
      </ChipWrap>

      {loading ? (
        <View style={{ paddingVertical: 40 }}>
          <ActivityIndicator color={colors.brass} />
        </View>
      ) : failed ? (
        <ErrorState
          title={tr("Couldn’t load this", "यह लोड नहीं हो सका")}
          body={tr(
            "Something went quiet on our side. Your saved things are safe; trying again is usually enough.",
            "हमारी ओर कुछ रुक गया। आपकी सहेजी चीज़ें सुरक्षित हैं; प्रायः फिर कोशिश करना पर्याप्त है।"
          )}
          retryLabel={tr("Try again", "फिर कोशिश करें")}
          onRetry={() => setReload((k) => k + 1)}
        />
      ) : listed.length ? (
        <Group style={{ marginTop: 12 }}>
          {listed.map((s) => (
            <VerseLine
              key={s.id}
              sloka={s}
              read={done.has(s.id)}
              isNext={next?.id === s.id}
              gloss={verseGloss(s, L, plainWordsFor(s.chapter, s.verse_number, L))}
              onPress={() => router.push(`/sloka/${s.id}`)}
            />
          ))}
        </Group>
      ) : (
        <EmptyState
          icon={filter === "saved" ? "bookmark" : "check"}
          title={filter === "saved" ? tr("Nothing saved here yet", "यहाँ अभी कुछ सहेजा नहीं") : tr("Every verse is read", "हर श्लोक पढ़ लिया")}
          body={
            filter === "saved"
              ? tr("Tap the bookmark on any verse to keep it.", "किसी भी श्लोक पर बुकमार्क दबाएँ।")
              : tr("Read any verse again whenever you like.", "जब चाहें कोई भी श्लोक फिर से पढ़ें।")
          }
        />
      )}

      <Sheet visible={jumpOpen} onClose={() => setJumpOpen(false)} title={tr("Jump to a verse", "श्लोक पर जाएँ")}>
        <View style={styles.jumpGrid}>
          {slokas.map((s) => {
            const read = done.has(s.id);
            return (
              <Pressable
                key={s.id}
                accessibilityRole="button"
                accessibilityLabel={tr(`Verse ${chapterNum}.${s.verse_number}`, `श्लोक ${chapterNum}.${s.verse_number}`)}
                onPress={() => {
                  setJumpOpen(false);
                  router.push(`/sloka/${s.id}`);
                }}
                style={({ pressed }) => [
                  styles.jumpCell,
                  {
                    borderColor: read ? colors.brassOutline : colors.line,
                    backgroundColor: pressed ? colors.surfaceHover : read ? colors.brassTint : colors.field,
                  },
                ]}
              >
                <Text variant="label" color={read ? colors.brassSoft : colors.text}>
                  {n(s.verse_number)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Sheet>
    </Page>
  );
}

function VerseLine({
  sloka,
  read,
  isNext,
  gloss,
  onPress,
}: {
  sloka: Sloka;
  read: boolean;
  isNext: boolean;
  gloss: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const tr = useTr();
  const n = useNum();
  return (
    <Pressable
      testID={`chapter-verse-${sloka.verse_number}`}
      accessibilityRole="button"
      accessibilityLabel={`${sloka.chapter}.${sloka.verse_number}. ${gloss}${read ? `. ${tr("Read", "पढ़ा")}` : ""}`}
      onPress={onPress}
      style={({ pressed }) => [styles.verse, { backgroundColor: pressed ? colors.surfaceHover : isNext ? colors.brassTint : "transparent" }]}
    >
      <Text style={{ width: 44, fontFamily: "Sora_600SemiBold", fontSize: 14, lineHeight: 20, color: isNext ? colors.brassSoft : colors.textMuted }}>
        {n(`${sloka.chapter}.${sloka.verse_number}`)}
      </Text>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text numberOfLines={1} style={{ fontFamily: "NotoSerifDevanagari_500Medium", fontSize: 16, lineHeight: 28, color: colors.text }}>
          {firstPada(sloka.sanskrit_devanagari).replace(/।$/, "")}
        </Text>
        <Text variant="muted" numberOfLines={2}>
          {gloss}
        </Text>
      </View>
      {isNext ? (
        <Text variant="label" color={colors.brassSoft}>
          {tr("Next", "अगला")}
        </Text>
      ) : read ? (
        <Icon name="check" size={18} color={colors.tealGlow} />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  progressRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 14 },
  verse: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, paddingHorizontal: 16 },
  jumpGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingBottom: 8 },
  jumpCell: {
    width: 52,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
