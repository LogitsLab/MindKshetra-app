import React, { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { Page, PageTitle } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Card, ErrorState, Group, Row, SectionHeading, VerseCard } from "@/components/ui";
import { contentApi } from "@/api/endpoints";
import { feelingFor, practiceHref } from "@/data/feelings";
import { getMoodById } from "@/data/moods";
import { getPracticePath } from "@/data/paths";
import { plainWordsFor } from "@/data/plainWords";
import { useLanguage } from "@/context/LanguageContext";
import { useMadhav } from "@/context/MadhavContext";
import { useTheme } from "@/context/ThemeContext";
import { useJourneyRun } from "@/hooks/useJourneyRun";
import { useNum, useTr } from "@/hooks/useYou";
import { images } from "@/theme/assets";
import { firstPada, verseGloss } from "@/utils/verseDisplay";
import type { Sloka } from "@/types";

const SHOWN = 5;

/**
 * A feeling (design v3, board Feeling): a line that meets it, one practice
 * for right now in the lamp card, verses that meet you there, and where to
 * go further: a seven-day journey and Madhav.
 */
export default function FeelingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { lang } = useLanguage();
  const tr = useTr();
  const n = useNum();
  const L = lang === "hi" ? "hi" : "en";
  const { ask } = useMadhav();
  const mood = getMoodById(id);
  const feeling = feelingFor(id);
  const path = feeling?.pathId ? getPracticePath(feeling.pathId) : undefined;
  const run = useJourneyRun(path?.id, path?.days_count ?? 7, path?.unlock ?? "open");
  const [slokas, setSlokas] = useState<Sloka[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [all, setAll] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setFailed(false);
    contentApi
      .moodSlokas(id)
      .then((r) => alive && setSlokas(r.slokas ?? []))
      .catch(() => alive && setFailed(true))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [id, reload]);

  const label = mood ? (L === "hi" ? mood.labelHi : mood.label) : id;
  const started = run.completedDays.length > 0;

  return (
    <Page testID="screen-mood-detail" fallback={"/(tabs)/mood" as Href} badge>
      <PageTitle>{label}</PageTitle>
      {feeling ? (
        <Text variant="body" color={colors.textSoft} style={{ marginTop: 10 }}>
          {feeling.intro[L]}
        </Text>
      ) : null}

      {feeling ? (
        <Card lamp style={{ marginTop: 24 }}>
          <Text variant="label" color={colors.brassSoft}>
            {tr("A practice for right now", "अभी के लिए एक अभ्यास")}
          </Text>
          <Text variant="title" style={{ marginTop: 6 }}>
            {feeling.practice.title[L]}
          </Text>
          <Text variant="soft" style={{ marginTop: 6 }}>
            {feeling.practice.body[L]}
          </Text>
          <View style={{ marginTop: 18 }}>
            <Button
              testID="feeling-practice"
              label={feeling.practice.cta[L]}
              onPress={() => router.push(practiceHref(feeling.practice.run))}
            />
          </View>
        </Card>
      ) : null}

      <SectionHeading
        title={tr("Verses that meet you here", "यहाँ मिलने वाले श्लोक")}
        action={slokas.length > SHOWN && !all ? tr("See all", "सभी देखें") : undefined}
        onAction={() => setAll(true)}
      />
      {loading ? (
        <ActivityIndicator color={colors.brass} style={{ marginVertical: 24 }} />
      ) : failed ? (
        <ErrorState
          title={tr("Couldn’t load this", "यह लोड नहीं हो सका")}
          body={tr(
            "Something went quiet on our side. Trying again is usually enough.",
            "हमारी ओर कुछ रुक गया। प्रायः फिर कोशिश करना पर्याप्त है।"
          )}
          retryLabel={tr("Try again", "फिर कोशिश करें")}
          onRetry={() => setReload((k) => k + 1)}
        />
      ) : (
        <View style={{ gap: 12 }}>
          {(all ? slokas : slokas.slice(0, SHOWN)).map((s) => (
            <VerseCard
              key={s.id}
              reference={tr(`Gita ${s.chapter}.${s.verse_number}`, `गीता ${n(`${s.chapter}.${s.verse_number}`)}`)}
              sanskrit={firstPada(s.sanskrit_devanagari)}
              gloss={verseGloss(s, L, plainWordsFor(s.chapter, s.verse_number, L))}
              onPress={() => router.push(`/sloka/${s.id}`)}
            />
          ))}
        </View>
      )}

      <SectionHeading title={tr("Go further", "आगे बढ़ें")} />
      <Group>
        {path ? (
          <Row
            thumb={images.pathPaths}
            title={L === "hi" ? path.title_hi : path.title_en}
            subtitle={
              started
                ? tr(`You’re on day ${run.currentDay}`, `आप दिन ${n(run.currentDay)} पर हैं`)
                : tr(`${path.days_count} days · 5–10 min a day`, `${n(path.days_count)} दिन · रोज़ ५–१० मिनट`)
            }
            onPress={() => router.push(`/paths/${path.id}` as Href)}
          />
        ) : null}
        <Row
          title={tr("Talk it through with Madhav", "माधव से बात करें")}
          subtitle={tr("He’ll start from how you feel", "वे आपकी भावना से शुरू करेंगे")}
          thumb={images.madhavPortrait}
          onPress={() => {
            ask(
              L === "hi"
                ? `मैं ${mood?.labelHi ?? label} महसूस कर रहा हूँ। मुझसे बात करें।`
                : `I’m feeling ${(mood?.label ?? label).toLowerCase()}. Can we talk it through?`
            );
            router.push("/madhav?mode=new");
          }}
        />
      </Group>
    </Page>
  );
}
