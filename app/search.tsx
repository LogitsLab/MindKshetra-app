import React, { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { Icon } from "@/components/Icon";
import { Button } from "@/components/Button";
import { KeyboardFormScroll, fieldInputProps } from "@/components/KeyboardForm";
import { Chip, ChipWrap, EmptyState, Group, Note, Row, SectionHeading, TextLink, VerseCard } from "@/components/ui";
import { contentApi } from "@/api/endpoints";
import { getChapterMetas } from "@/data/chapters";
import { parseVerseRef, verseIdFor } from "@/utils/verseRef";
import { feelingFor, feelingForWord, practiceHref } from "@/data/feelings";
import { getMoodById } from "@/data/moods";
import { plainWordsFor } from "@/data/plainWords";
import { useLanguage } from "@/context/LanguageContext";
import { useMadhav } from "@/context/MadhavContext";
import { useTheme } from "@/context/ThemeContext";
import { useNum, useTr } from "@/hooks/useYou";
import { addRecentSearch, getRecentSearches } from "@/storage/local";
import { images } from "@/theme/assets";
import { spacing } from "@/theme/tokens";
import { firstPada, verseGloss } from "@/utils/verseDisplay";
import type { Sloka } from "@/types";

const TRY_EN = ["fear", "कर्म", "letting go", "anger", "6.5"];
const TRY_HI = ["भय", "कर्म", "छोड़ देना", "क्रोध", "६.५"];
const SHOWN = 3;

/**
 * Search (design v3, boards Search, SearchResults, SearchEmpty). One field
 * for verses, words, feelings and verse numbers, in English, Hindi or
 * Sanskrit. Results group by kind: a feeling, verses, a practice, and an
 * offer to ask Madhav.
 */
export default function SearchScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ q?: string }>();
  const { colors } = useTheme();
  const { lang } = useLanguage();
  const tr = useTr();
  const n = useNum();
  const { ask } = useMadhav();
  const inputRef = useRef<TextInput>(null);
  const [q, setQ] = useState(typeof params.q === "string" ? params.q : "");
  const [recent, setRecent] = useState<string[]>([]);
  const [results, setResults] = useState<Sloka[]>([]);
  const [didYouMean, setDidYouMean] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    void getRecentSearches().then(setRecent);
  }, []);

  const needle = q.trim();
  const ref = useMemo(() => parseVerseRef(needle), [needle]);
  const feelingId = useMemo(() => feelingForWord(needle), [needle]);
  const mood = feelingId ? getMoodById(feelingId) : undefined;
  const feeling = feelingId ? feelingFor(feelingId) : undefined;

  useEffect(() => {
    setShowAll(false);
    if (!needle || ref) {
      setResults([]);
      setDidYouMean([]);
      setLoading(false);
      setOffline(false);
      return;
    }
    let alive = true;
    setLoading(true);
    const handle = setTimeout(() => {
      contentApi
        .searchVerses(needle)
        .then((data) => {
          if (!alive) return;
          setResults([...data.results, ...data.nearest.filter((x) => !data.results.some((r) => r.id === x.id))]);
          setDidYouMean(data.didYouMean);
          setOffline(false);
        })
        .catch(() => {
          if (!alive) return;
          setResults([]);
          setDidYouMean([]);
          setOffline(true);
        })
        .finally(() => {
          if (alive) setLoading(false);
        });
    }, 240);
    return () => {
      alive = false;
      clearTimeout(handle);
    };
  }, [needle, ref]);

  const remember = () => {
    if (needle) void addRecentSearch(needle).then(setRecent);
  };

  const openVerse = (id: number) => {
    remember();
    router.push(`/sloka/${id}`);
  };

  const askMadhav = (topic: string) => {
    remember();
    ask(
      lang === "hi"
        ? `गीता ${topic} के बारे में क्या कहती है?`
        : `What does the Gita say about ${topic}?`
    );
    router.push("/madhav?mode=new");
  };

  const cancel = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/explore" as Href);
  };

  const label = (s: Sloka) => tr(`Gita ${s.chapter}.${s.verse_number}`, `गीता ${n(`${s.chapter}.${s.verse_number}`)}`);
  const gloss = (s: Sloka) =>
    verseGloss(s, lang === "hi" ? "hi" : "en", plainWordsFor(s.chapter, s.verse_number, lang === "hi" ? "hi" : "en"));
  const visible = showAll ? results : results.slice(0, SHOWN);
  const nothing = Boolean(needle) && !ref && !loading && !offline && results.length === 0 && !mood;
  const chapterMatches = offline
    ? getChapterMetas().filter((c) =>
        [c.name, c.name_hi ?? "", c.name_sanskrit, c.name_romanized ?? "", ...(c.tags ?? []), ...(c.tags_hi ?? [])].some((x) =>
          x.toLowerCase().includes(needle.toLowerCase())
        )
      )
    : [];

  return (
    <Screen testID="screen-search" padded={false} edges={["top", "left", "right"]}>
      <KeyboardFormScroll
        contentContainerStyle={{ paddingHorizontal: spacing.page, paddingTop: 12, paddingBottom: spacing.contentBottomNoTabs }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.bar}>
          <View
            style={[styles.field, { backgroundColor: colors.field, borderColor: colors.brass }]}
            accessibilityRole="search"
          >
            <Icon name="search" size={18} color={colors.textMuted} />
            <TextInput
              ref={inputRef}
              testID="search-input"
              value={q}
              onChangeText={setQ}
              onSubmitEditing={remember}
              autoFocus
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              placeholder={tr("Search verses, words, feelings", "श्लोक, शब्द, भावना खोजें")}
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={tr("Search verses, words, feelings", "श्लोक, शब्द, भावना खोजें")}
              {...fieldInputProps}
              style={[styles.input, { color: colors.text }]}
            />
            {q ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={tr("Clear", "साफ़ करें")}
                hitSlop={10}
                onPress={() => {
                  setQ("");
                  inputRef.current?.focus();
                }}
              >
                <Icon name="close" size={18} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>
          <TextLink label={tr("Cancel", "रद्द करें")} chevron={false} onPress={cancel} />
        </View>

        {!needle ? (
          <>
            {recent.length ? (
              <>
                <SectionHeading title={tr("Recent", "हाल की खोजें")} style={{ marginTop: 28 }} />
                <ChipWrap>
                  {recent.map((r) => (
                    <Chip key={r} size="small" icon="clock" label={r} onPress={() => setQ(r)} />
                  ))}
                </ChipWrap>
              </>
            ) : null}
            <SectionHeading title={tr("Try a word, a feeling or a verse number", "कोई शब्द, भावना या श्लोक संख्या आज़माएँ")} />
            <ChipWrap>
              {(lang === "hi" ? TRY_HI : TRY_EN).map((t) => (
                <Chip key={t} size="small" label={t} onPress={() => setQ(t)} />
              ))}
            </ChipWrap>
            <SectionHeading title={tr("Or browse", "या देखें")} />
            <Group>
              <Row
                icon="heart"
                title={tr("Feelings", "भावनाएँ")}
                subtitle={tr(`${n(18)} ways the mind can feel`, `मन की ${n(18)} अवस्थाएँ`)}
                onPress={() => router.push("/(tabs)/mood")}
              />
              <Row
                icon="book"
                title={tr("Chapters", "अध्याय")}
                subtitle={tr(`All ${n(18)}, in order`, `सभी ${n(18)}, क्रम से`)}
                onPress={() => router.push("/(tabs)/explore" as Href)}
              />
              <Row
                icon="sit"
                title={tr("Practices", "अभ्यास")}
                subtitle={tr("Sit, breathe, japa, sleep", "बैठक, श्वास, जप, नींद")}
                onPress={() => router.push("/(tabs)/practise" as Href)}
              />
            </Group>
            <Note center>{tr("Search works in English, Hindi and Sanskrit.", "खोज अंग्रेज़ी, हिंदी और संस्कृत में काम करती है।")}</Note>
          </>
        ) : null}

        {ref ? (
          <>
            <SectionHeading title={tr("Verse", "श्लोक")} style={{ marginTop: 28 }} />
            <Group>
              <Row
                icon="book"
                title={tr(`Gita ${ref.chapter}.${ref.verse}`, `गीता ${n(`${ref.chapter}.${ref.verse}`)}`)}
                subtitle={tr(`Chapter ${ref.chapter}, verse ${ref.verse}`, `अध्याय ${n(ref.chapter)}, श्लोक ${n(ref.verse)}`)}
                onPress={() => {
                  const id = verseIdFor(ref);
                  if (id) openVerse(id);
                }}
              />
            </Group>
          </>
        ) : null}

        {mood && feeling ? (
          <>
            <SectionHeading title={tr("Feeling", "भावना")} style={{ marginTop: 24 }} />
            <Group>
              <Row
                icon="heart"
                title={lang === "hi" ? mood.labelHi : mood.label}
                subtitle={tr(`Verses and a practice for ${needle.toLowerCase()}`, `${needle} के लिए श्लोक और अभ्यास`)}
                onPress={() => {
                  remember();
                  router.push(`/(tabs)/mood/${mood.id}` as Href);
                }}
              />
            </Group>
          </>
        ) : null}

        {needle && !ref ? (
          loading ? (
            <View style={{ paddingVertical: 32 }}>
              <ActivityIndicator color={colors.brass} />
            </View>
          ) : offline ? (
            <>
              <EmptyState
                icon="offline"
                title={tr("Search needs a connection", "खोज के लिए इंटरनेट चाहिए")}
                body={tr(
                  "Chapters still open offline. Try again when you are back online.",
                  "अध्याय ऑफ़लाइन भी खुलते हैं। वापस ऑनलाइन होने पर फिर खोजें।"
                )}
              />
              {chapterMatches.length ? (
                <Group>
                  {chapterMatches.map((c) => (
                    <Row
                      key={c.number}
                      icon="book"
                      title={lang === "hi" ? c.name_hi || c.name_sanskrit : c.name}
                      subtitle={tr(`Chapter ${c.number}`, `अध्याय ${n(c.number)}`)}
                      onPress={() => router.push(`/(tabs)/explore/${c.number}` as Href)}
                    />
                  ))}
                </Group>
              ) : null}
            </>
          ) : results.length ? (
            <>
              <SectionHeading
                title={tr(
                  `Verses · ${n(visible.length)} of ${n(results.length)}`,
                  `श्लोक · ${n(results.length)} में से ${n(visible.length)}`
                )}
                action={results.length > SHOWN && !showAll ? tr("See all", "सभी देखें") : undefined}
                onAction={() => setShowAll(true)}
                style={{ marginTop: 32 }}
              />
              <View style={{ gap: 12 }}>
                {visible.map((s) => (
                  <VerseCard
                    key={s.id}
                    reference={label(s)}
                    sanskrit={firstPada(s.sanskrit_devanagari)}
                    gloss={gloss(s)}
                    onPress={() => openVerse(s.id)}
                  />
                ))}
              </View>
            </>
          ) : null
        ) : null}

        {needle && !ref && !loading && didYouMean.length && !results.length ? (
          <>
            <SectionHeading title={tr("Did you mean", "क्या आपका मतलब था")} />
            <ChipWrap>
              {didYouMean.map((t) => (
                <Chip key={t} size="small" label={t} onPress={() => setQ(t)} />
              ))}
            </ChipWrap>
          </>
        ) : null}

        {feeling && feeling.practice.run.kind === "breath" && !loading ? (
          <>
            <SectionHeading title={tr("Practice", "अभ्यास")} />
            <Group>
              <Row
                icon="wind"
                title={lang === "hi" ? feeling.practice.title.hi : feeling.practice.title.en}
                subtitle={lang === "hi" ? feeling.practice.body.hi : feeling.practice.body.en}
                onPress={() => router.push(practiceHref(feeling.practice.run))}
              />
            </Group>
          </>
        ) : null}

        {needle && !ref && !loading && !nothing && !offline ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => askMadhav(needle)}
            style={({ pressed }) => [
              styles.askRow,
              { backgroundColor: pressed ? colors.surfaceHover : colors.field, borderColor: colors.cardEdge },
            ]}
          >
            <Image source={images.madhavPortrait} style={[styles.portrait, { borderColor: colors.brassSoft }]} />
            <Text variant="body" style={{ flex: 1 }}>
              {tr(`Ask Madhav about ${needle}`, `${needle} के बारे में माधव से पूछें`)}
            </Text>
            <Icon name="chevronRight" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}

        {nothing ? (
          <View style={{ marginTop: 24 }}>
            <EmptyState
              icon="search"
              title={tr(`No verses match “${needle}”`, `“${needle}” से कोई श्लोक नहीं मिला`)}
              body={tr(
                "Try a feeling (“restless”), a word in Hindi (“शांति”) or a verse number like 2.47.",
                "कोई भावना (“बेचैन”), हिंदी शब्द (“शांति”) या २.४७ जैसी श्लोक संख्या आज़माएँ।"
              )}
            >
              <Button
                variant="secondary"
                label={tr("Ask Madhav instead", "इसके बजाय माधव से पूछें")}
                leading={<Image source={images.madhavPortrait} style={[styles.portraitSmall, { borderColor: colors.brassSoft }]} />}
                onPress={() => askMadhav(needle)}
              />
            </EmptyState>
          </View>
        ) : null}
      </KeyboardFormScroll>
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 4 },
  field: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    paddingHorizontal: 16,
  },
  input: { flex: 1, height: 50, fontFamily: "Sora_400Regular", fontSize: 16 },
  askRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    borderWidth: 1,
    marginTop: 24,
  },
  portrait: { width: 40, height: 40, borderRadius: 20, borderWidth: 1.5 },
  portraitSmall: { width: 24, height: 24, borderRadius: 12, borderWidth: 1 },
});
