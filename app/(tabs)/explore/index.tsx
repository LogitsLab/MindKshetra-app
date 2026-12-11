import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { TabPage } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Group, PaintingCard, ProgressBar, SectionHeading, Tile, TileGrid } from "@/components/ui";
import {
  chapterIdRanges,
  completedInChapter,
  getChapterMetas,
} from "@/data/chapters";
import { contentApi } from "@/api/endpoints";
import { resolveRecitationUrl } from "@/audio/manifest";
import { prefetchAudioUrl } from "@/audio/narration";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useReadingProgress } from "@/hooks/useReadingProgress";
import { useNum, useTr } from "@/hooks/useYou";
import { ChapterRing, SearchField, firstLine } from "@/components/gita/GitaBits";
import { images } from "@/theme/assets";
import type { ChapterMeta, Sloka } from "@/types";

/**
 * The Gita tab (design v3, board Gita): search, continue reading on a
 * painting, three ways in (by feeling, saved, the 21-day plan) and the 18
 * chapters with how much of each has been read.
 */
export default function GitaScreen() {
  const router = useRouter();
  const { lang } = useLanguage();
  const tr = useTr();
  const n = useNum();
  const { colors } = useTheme();
  const progress = useReadingProgress();
  const [continueVerse, setContinueVerse] = useState<Sloka | null>(null);

  const metas = useMemo(() => getChapterMetas(), []);
  const ranges = useMemo(() => {
    const map = new Map<number, ReturnType<typeof chapterIdRanges>[number]>();
    for (const r of chapterIdRanges(metas)) map.set(r.chapter, r);
    return map;
  }, [metas]);

  // The verse reading resumes at: its first line sits on the card.
  useEffect(() => {
    let alive = true;
    const id = progress.continueSlokaId;
    if (id == null) {
      setContinueVerse(null);
      return;
    }
    contentApi
      .sloka(id)
      .then((s) => {
        if (!alive) return;
        setContinueVerse(s);
        void resolveRecitationUrl(s.chapter, s.verse_number)
          .then(prefetchAudioUrl)
          .catch(() => undefined);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [progress.continueSlokaId]);

  const cursor =
    progress.cursor ??
    (continueVerse ? { chapter: continueVerse.chapter, verse: continueVerse.verse_number } : null);
  const chapter = metas.find((c) => c.number === (cursor?.chapter ?? 1)) ?? metas[0];
  const range = ranges.get(chapter.number);
  const readInChapter = range ? completedInChapter(progress.completed, range) : 0;
  const chapterName = (c: ChapterMeta) => (lang === "hi" ? c.name_hi || c.name : c.name);

  const openContinue = () => {
    if (progress.continueSlokaId != null) router.push(`/sloka/${progress.continueSlokaId}`);
    else if (cursor) router.push(`/(tabs)/explore/${cursor.chapter}` as Href);
    else router.push("/(tabs)/explore/1" as Href);
  };

  return (
    <TabPage
      testID="screen-explore"
      title={tr("Bhagavad Gita", "भगवद्गीता")}
      subtitle={tr(`${n(18)} chapters · ${n(701)} verses`, `${n(18)} अध्याय · ${n(701)} श्लोक`)}
    >
      <SearchField label={tr("Search verses, words, feelings", "श्लोक, शब्द, भावना खोजें")} onPress={() => router.push("/search")} />

      <PaintingCard image={images.pathExplore} height={340} focus={[0.3, 0.6]} style={{ marginTop: 20 }}>
        <View style={styles.metaRow}>
          <View style={{ flex: 1 }}>
            <BrassLabel onMedia>{cursor ? tr("Continue reading", "पढ़ना जारी रखें") : tr("Begin reading", "पढ़ना शुरू करें")}</BrassLabel>
          </View>
          <Text variant="muted" color={colors.onMediaMuted}>
            {tr(
              `${n(readInChapter)} of ${n(chapter.verses_count)}`,
              `${n(chapter.verses_count)} में से ${n(readInChapter)}`
            )}
          </Text>
        </View>
        <Text variant="title" color={colors.onMedia} style={{ marginTop: 6 }}>
          {tr(`Chapter ${n(chapter.number)} · ${chapterName(chapter)}`, `अध्याय ${n(chapter.number)} · ${chapterName(chapter)}`)}
        </Text>
        {continueVerse ? (
          <Text
            style={{ fontFamily: "NotoSerifDevanagari_500Medium", fontSize: 17, lineHeight: 30, marginTop: 6, color: colors.onMedia }}
            numberOfLines={1}
          >
            {firstLine(continueVerse.sanskrit_devanagari)}
          </Text>
        ) : null}
        <ProgressBar
          onMedia
          value={chapter.verses_count ? readInChapter / chapter.verses_count : 0}
          style={{ marginTop: 14 }}
          label={tr(`${readInChapter} of ${chapter.verses_count} read`, `${chapter.verses_count} में से ${readInChapter} पढ़े`)}
        />
        <View style={{ marginTop: 18 }}>
          <Button
            testID="explore-continue"
            label={
              cursor
                ? tr(`Continue at ${cursor.chapter}.${cursor.verse}`, `${n(`${cursor.chapter}.${cursor.verse}`)} से आगे पढ़ें`)
                : tr("Begin at 1.1", `${n("1.1")} से शुरू करें`)
            }
            onPress={openContinue}
          />
        </View>
      </PaintingCard>

      <View style={{ marginTop: 12 }}>
        <TileGrid columns={3}>
          <Tile compact icon="heart" title={tr("By feeling", "भावना से")} onPress={() => router.push("/(tabs)/mood")} />
          <Tile compact icon="bookmark" title={tr("Saved", "सहेजे")} onPress={() => router.push("/favorites")} />
          <Tile compact icon="calendar" title={tr("21-day plan", "२१ दिन की योजना")} onPress={() => router.push("/paths/gita-21")} />
        </TileGrid>
      </View>

      <SectionHeading title={tr("Chapters", "अध्याय")} />
      <Group>
        {metas.map((c) => {
          const r = ranges.get(c.number);
          const done = r ? completedInChapter(progress.completed, r) : 0;
          return (
            <ChapterRow
              key={c.number}
              chapter={c}
              done={done}
              onPress={() => router.push(`/(tabs)/explore/${c.number}` as Href)}
            />
          );
        })}
      </Group>
    </TabPage>
  );
}

function BrassLabel({ children, onMedia }: { children: React.ReactNode; onMedia?: boolean }) {
  const { colors } = useTheme();
  return <Text variant="label" color={onMedia ? colors.onPaintingBrass : colors.brassSoft}>{children}</Text>;
}

function ChapterRow({ chapter, done, onPress }: { chapter: ChapterMeta; done: number; onPress: () => void }) {
  const { colors } = useTheme();
  const { lang } = useLanguage();
  const n = useNum();
  const hi = lang === "hi";
  // English: the romanised Sanskrit name over its English meaning.
  // Hindi: the Hindi name over the Sanskrit name.
  const title = hi ? chapter.name_hi || chapter.name_sanskrit : chapter.name_romanized || chapter.name;
  const sub = hi ? chapter.name_sanskrit : chapter.name;
  const total = chapter.verses_count;
  return (
    <Pressable
      testID={`explore-chapter-${chapter.number}`}
      accessibilityRole="button"
      accessibilityLabel={`${hi ? "अध्याय" : "Chapter"} ${chapter.number}, ${title}, ${sub}. ${done} / ${total}`}
      onPress={onPress}
      style={({ pressed }) => [styles.chapterRow, { backgroundColor: pressed ? colors.surfaceHover : "transparent" }]}
    >
      <ChapterRing number={chapter.number} fraction={total ? done / total : 0} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="body" numberOfLines={1}>
          {title}
        </Text>
        <Text variant="muted" numberOfLines={1}>
          {sub}
        </Text>
      </View>
      <Text variant="muted">{done > 0 && done < total ? `${n(done)}/${n(total)}` : n(total)}</Text>
      <Icon name={done >= total && total > 0 ? "check" : "chevronRight"} size={18} color={done >= total && total > 0 ? colors.tealGlow : colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  metaRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  chapterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 64,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
});
