import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import * as Haptics from "expo-haptics";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { Page, TopBar } from "@/components/Page";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { RecitationBar } from "@/components/RecitationBar";
import { VerseReflections } from "@/components/VerseReflections";
import { NotificationPrompt, maybeShowNotificationPrompt } from "@/components/NotificationPrompt";
import { ReadingSettingsSheet } from "@/components/gita/ReadingSettingsSheet";
import { ShareVerseSheet } from "@/components/gita/ShareVerseSheet";
import {
  Banner,
  Chip,
  ChipWrap,
  ErrorState,
  IconButton,
  Segmented,
  SectionHeading,
  TextLink,
} from "@/components/ui";
import { contentApi, progressApi, userApi } from "@/api/endpoints";
import { stopNarration } from "@/audio/narration";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useMadhav } from "@/context/MadhavContext";
import { useTheme } from "@/context/ThemeContext";
import { bhashyaCompareFor } from "@/data/bhashyaCompare";
import { getChapterMeta } from "@/data/chapters";
import { plainWordsFor } from "@/data/plainWords";
import { bumpFocusVersion } from "@/hooks/useFocusRefresh";
import { usePanchang } from "@/hooks/usePanchang";
import { useReadingPrefs } from "@/hooks/useReadingPrefs";
import { useNum, useTr } from "@/hooks/useYou";
import {
  cacheVerse,
  getCachedVerse,
  getGuestProgress,
  markGuestComplete,
  queuePendingProgress,
  setGuestCursor,
} from "@/storage/local";
import { images } from "@/theme/assets";
import type { Sloka } from "@/types";
import { cleanCommentary, hasCommentary, splitVerseLines, verseGloss } from "@/utils/verseDisplay";

type Tab = "meaning" | "words" | "commentary" | "story";

/** word_meanings arrives as an object (or, from older rows, a JSON-ish string). */
function wordPairs(raw: unknown): [string, string][] {
  if (!raw) return [];
  if (typeof raw === "object") {
    return Object.entries(raw as Record<string, unknown>)
      .filter(([, v]) => typeof v === "string" && v.trim())
      .map(([k, v]) => [k, String(v)]);
  }
  if (typeof raw === "string") {
    try {
      return wordPairs(JSON.parse(raw.replace(/'/g, '"')));
    } catch {
      return [];
    }
  }
  return [];
}

/**
 * A verse (design v3, board Verse): the Sanskrit, its transliteration and a
 * translation as the reader chose them, the recitation, then Meaning, Words,
 * Commentary and Story. Previous, Next and Ask Madhav about this verse are
 * docked at the foot; the bookmark and reading settings sit at the top.
 */
export default function SlokaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const slokaId = Number(id);
  const router = useRouter();
  const { colors } = useTheme();
  const { lang } = useLanguage();
  const tr = useTr();
  const n = useNum();
  const L = lang === "hi" ? "hi" : "en";
  const { isSignedIn, isAnonymous } = useAuth();
  const { askAboutVerse, setVerseContext } = useMadhav();
  const { panchang } = usePanchang();
  const { prefs } = useReadingPrefs();
  const [sloka, setSloka] = useState<Sloka | null>(null);
  const [prev, setPrev] = useState<Sloka | null>(null);
  const [next, setNext] = useState<Sloka | null>(null);
  const [related, setRelated] = useState<Sloka[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [offlineCopy, setOfflineCopy] = useState(false);
  const [favorited, setFavorited] = useState(false);
  const [tab, setTab] = useState<Tab>("meaning");
  const [story, setStory] = useState<string | null>(null);
  const [storyState, setStoryState] = useState<"idle" | "loading" | "writing" | "failed">("idle");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [notifPrompt, setNotifPrompt] = useState(false);
  const [reload, setReload] = useState(0);
  const member = Boolean(isSignedIn && !isAnonymous);

  // Grounds Madhav on this verse while it is open (Madhav opens over it).
  useEffect(() => {
    setVerseContext(slokaId);
    return () => {
      setVerseContext(null);
      stopNarration();
    };
  }, [slokaId, setVerseContext]);

  useEffect(() => {
    if (!prefs.keepAwake) return;
    void activateKeepAwakeAsync("verse").catch(() => undefined);
    return () => {
      void deactivateKeepAwake("verse");
    };
  }, [prefs.keepAwake]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setFailed(false);
    setTab(prefs.open === "commentary" ? "commentary" : "meaning");
    (async () => {
      const cached = await getCachedVerse<Sloka>(slokaId);
      if (cached && alive) setSloka(cached);
      try {
        const data = await contentApi.sloka(slokaId);
        if (!alive) return;
        setSloka(data);
        setOfflineCopy(false);
        await cacheVerse(slokaId, data);
      } catch {
        if (!alive) return;
        if (cached) setOfflineCopy(true);
        else setFailed(true);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [slokaId, reload]);

  useEffect(() => {
    if (!member) {
      setFavorited(false);
      return;
    }
    let alive = true;
    userApi
      .favoriteStatus(slokaId)
      .then((r) => alive && setFavorited(Boolean(r.saved)))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [slokaId, member]);

  // Reading here moves the reading cursor; neighbours for Previous and Next.
  useEffect(() => {
    if (!sloka) return;
    void setGuestCursor(sloka.chapter, sloka.verse_number);
    if (isSignedIn) progressApi.setCursor(sloka.id).catch(() => undefined);
    bumpFocusVersion("progress");
    let alive = true;
    contentApi
      .slokas({ chapter: sloka.chapter, limit: 200 })
      .then(({ slokas: list }) => {
        if (!alive) return;
        const sorted = [...list].sort((a, b) => a.verse_number - b.verse_number);
        const i = sorted.findIndex((s) => s.id === sloka.id);
        setPrev(i > 0 ? sorted[i - 1] : null);
        setNext(i >= 0 && i < sorted.length - 1 ? sorted[i + 1] : null);
      })
      .catch(() => undefined);
    // Related: verses that share this one's first theme.
    const tag = (Array.isArray(sloka.tags) ? sloka.tags : [])[0];
    if (tag) {
      contentApi
        .searchVerses(tag.replace(/_/g, " "))
        .then((r) => {
          if (alive) setRelated(r.results.filter((s) => s.id !== sloka.id).slice(0, 3));
        })
        .catch(() => undefined);
    } else {
      setRelated([]);
    }
    return () => {
      alive = false;
    };
  }, [sloka, isSignedIn]);

  // The story loads when its tab opens (it may be written on first visit).
  useEffect(() => {
    if (!sloka || tab !== "story" || story != null || storyState === "loading") return;
    let alive = true;
    setStoryState("loading");
    const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), 30_000));
    Promise.race([contentApi.story(sloka.id, L), timeout])
      .then((r) => {
        if (!alive) return;
        setStory(r.story?.trim() || "");
        setStoryState("idle");
      })
      .catch(() => alive && setStoryState("failed"));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sloka, tab, L]);

  useEffect(() => {
    setStory(null);
    setStoryState("idle");
  }, [slokaId, L]);

  const writeStory = async () => {
    if (!sloka) return;
    setStoryState("writing");
    try {
      const r = await contentApi.generateStory(sloka.id, L, false);
      setStory(r.story?.trim() || "");
      setStoryState("idle");
    } catch {
      setStoryState("failed");
    }
  };

  const chapterMeta = useMemo(() => (sloka ? getChapterMeta(sloka.chapter) : undefined), [sloka]);

  if (loading && !sloka) {
    return (
      <Screen testID="screen-sloka" padded={false}>
        <View style={{ paddingHorizontal: 20, paddingTop: 12 }}>
          <TopBar fallback={"/(tabs)/explore" as Href} />
        </View>
        <View testID="sloka-loading" style={styles.center}>
          <ActivityIndicator color={colors.brass} />
        </View>
      </Screen>
    );
  }

  if (failed || !sloka) {
    return (
      <Page testID="screen-sloka" fallback={"/(tabs)/explore" as Href}>
        <View testID="sloka-error" style={{ marginTop: 80 }}>
          <ErrorState
            title={tr("Couldn’t load this", "यह लोड नहीं हो सका")}
            body={tr(
              "Something went quiet on our side. Your saved things are safe; trying again is usually enough.",
              "हमारी ओर कुछ रुक गया। आपकी सहेजी चीज़ें सुरक्षित हैं; प्रायः फिर कोशिश करना पर्याप्त है।"
            )}
            retryLabel={tr("Try again", "फिर कोशिश करें")}
            onRetry={() => setReload((k) => k + 1)}
          />
        </View>
      </Page>
    );
  }

  const ref = `${sloka.chapter}.${sloka.verse_number}`;
  const translationPref = prefs.translation ?? L;
  const plain = plainWordsFor(sloka.chapter, sloka.verse_number, L);
  const commentaryRaw = L === "hi" ? sloka.hindi_meaning : sloka.english_meaning;
  const commentary = hasCommentary(commentaryRaw) ? cleanCommentary(commentaryRaw!) : "";
  const translationText = L === "hi" ? sloka.hindi_translation : sloka.english_translation;
  // Settings › How verses open: plain words first, or the translation itself.
  const meaning =
    prefs.open === "meaning"
      ? translationText || plain || commentary.split(/\n\n+/)[0]
      : plain || commentary.split(/\n\n+/)[0] || translationText;
  const voices = bhashyaCompareFor(sloka.chapter, sloka.verse_number, L);
  const words = wordPairs(sloka.word_meanings);
  const sanskritLines = splitVerseLines(sloka.sanskrit_devanagari);
  const iastLines = splitVerseLines(sloka.transliteration_iast);
  const gloss = verseGloss(sloka, L, plain);

  const toggleSave = async () => {
    if (!member) {
      router.push("/sign-in");
      return;
    }
    const nextFav = !favorited;
    setFavorited(nextFav);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      if (nextFav) await userApi.addFavorite(sloka.id);
      else await userApi.removeFavorite(sloka.id);
      bumpFocusVersion("favorites");
      if (nextFav) {
        void maybeShowNotificationPrompt().then((show) => show && setNotifPrompt(true));
      }
    } catch {
      setFavorited(!nextFav);
    }
  };

  /** Moving on marks this verse read (and syncs it when signed in). */
  const markRead = async () => {
    await markGuestComplete(sloka.id);
    if (isSignedIn) {
      try {
        await progressApi.complete(sloka.id, true);
      } catch {
        await queuePendingProgress(sloka.id);
      }
    }
    bumpFocusVersion("progress");
  };

  const goNext = () => {
    void markRead();
    stopNarration();
    if (next) router.replace(`/sloka/${next.id}`);
    else router.replace(`/(tabs)/explore/${Math.min(18, sloka.chapter + 1)}` as Href);
  };

  const askVerse = () => {
    stopNarration();
    askAboutVerse(
      sloka.id,
      L === "hi"
        ? `श्लोक ${ref} के बारे में मुझे समझाइए — आज मेरे जीवन में इसका क्या अर्थ हो सकता है?`
        : `Help me understand verse ${ref} — what might it mean for my life right now?`
    );
    router.push("/madhav?mode=new");
  };

  const tabs: { value: Tab; label: string }[] = [
    { value: "meaning", label: tr("Meaning", "अर्थ") },
    { value: "words", label: tr("Words", "शब्द") },
    { value: "commentary", label: tr("Commentary", "टीका") },
    { value: "story", label: tr("Story", "कथा") },
  ];

  const header = (
    <View style={styles.top}>
      <IconButton
        testID="nav-back"
        icon="chevronLeft"
        label={tr("Back", "वापस")}
        onPress={() => (router.canGoBack() ? router.back() : router.replace(`/(tabs)/explore/${sloka.chapter}` as Href))}
      />
      <View style={{ flex: 1, alignItems: "center" }}>
        <Text testID="sloka-citation" style={{ fontFamily: "Sora_600SemiBold", fontSize: 16, lineHeight: 22 }}>
          {n(ref)}
        </Text>
        {chapterMeta ? (
          <Text variant="muted">
            {tr(
              `Chapter ${sloka.chapter} · ${sloka.verse_number} of ${chapterMeta.verses_count}`,
              `अध्याय ${n(sloka.chapter)} · ${n(chapterMeta.verses_count)} में ${n(sloka.verse_number)}`
            )}
          </Text>
        ) : null}
      </View>
      <IconButton icon="textSize" label={tr("Reading settings", "पठन सेटिंग्स")} onPress={() => setSettingsOpen(true)} />
      <IconButton
        testID="sloka-favorite"
        icon="bookmark"
        selected={favorited}
        label={favorited ? tr("Saved", "सहेजा गया") : tr("Save verse", "श्लोक सहेजें")}
        onPress={() => void toggleSave()}
      />
    </View>
  );

  const dock = (
        <View style={styles.dock}>
          <Pressable
            testID="sloka-ask-madhav"
            accessibilityRole="button"
            accessibilityLabel={tr("Ask Madhav about this verse", "इस श्लोक पर माधव से पूछें")}
            onPress={askVerse}
            style={({ pressed }) => [styles.madhav, { borderColor: colors.brass, opacity: pressed ? 0.85 : 1 }]}
          >
            <Image source={images.madhavPortrait} style={styles.madhavImg} />
          </Pressable>
          <IconButton
            icon="chevronLeft"
            label={prev ? tr(`Previous verse ${prev.chapter}.${prev.verse_number}`, `पिछला श्लोक ${n(`${prev.chapter}.${prev.verse_number}`)}`) : tr("Previous verse", "पिछला श्लोक")}
            disabled={!prev}
            onPress={() => {
              stopNarration();
              if (prev) router.replace(`/sloka/${prev.id}`);
            }}
          />
          <View style={{ flex: 1 }}>
            <Button
              testID="sloka-next"
              label={
                next
                  ? tr(`Next · ${next.chapter}.${next.verse_number}`, `अगला · ${n(`${next.chapter}.${next.verse_number}`)}`)
                  : sloka.chapter < 18
                    ? tr(`Chapter ${sloka.chapter + 1}`, `अध्याय ${n(sloka.chapter + 1)}`)
                    : tr("Done", "पूरा हुआ")
              }
              onPress={goNext}
            />
          </View>
        </View>
  );

  return (
    <>
      <Page testID="screen-sloka" header={header} footer={dock} atmosphere="strong">
        {offlineCopy ? (
          <Banner
            icon="offline"
            style={{ marginTop: 12 }}
            text={tr("Offline copy. It updates when you are back online.", "ऑफ़लाइन प्रति। ऑनलाइन होने पर यह अपडेट होगी।")}
          />
        ) : null}

        <View style={{ marginTop: 28, alignItems: "center" }}>
          {prefs.script !== "iast" ? (
            <Text
              variant="sanskritHero"
              accessibilityRole="header"
              accessibilityLanguage="sa"
              testID="sloka-sanskrit"
              style={{ textAlign: "center" }}
            >
              {sanskritLines.map((line, i) => `${line}${i < sanskritLines.length - 1 ? "।" : "॥"}`).join("\n")}
            </Text>
          ) : null}
          {prefs.script !== "devanagari" ? (
            <Text
              testID="sloka-transliteration"
              accessibilityLanguage="sa-Latn"
              style={{
                marginTop: prefs.script === "iast" ? 0 : 12,
                textAlign: "center",
                fontFamily: prefs.script === "iast" ? "Fraunces_500Medium" : "NotoSerifDevanagari_500Medium",
                fontSize: prefs.script === "iast" ? 19 : 14,
                lineHeight: prefs.script === "iast" ? 30 : 22,
                color: prefs.script === "iast" ? colors.text : colors.textMuted,
              }}
            >
              {iastLines.join(" · ")}
            </Text>
          ) : null}
          {translationPref !== "hi" ? (
            <Text testID="sloka-english-translation" style={[styles.translation, { color: colors.textSoft }]}>
              {sloka.english_translation}
            </Text>
          ) : null}
          {translationPref !== "en" ? (
            <Text testID="sloka-hindi-translation" style={[styles.translationHi, { color: colors.textSoft }]}>
              {sloka.hindi_translation}
            </Text>
          ) : null}
        </View>

        <View style={{ marginTop: 24 }}>
          <RecitationBar testID="sloka-narration" chapter={sloka.chapter} verse={sloka.verse_number} autoplay={prefs.autoplay} />
        </View>

        <View style={{ marginTop: 28 }}>
          <Segmented<Tab> options={tabs} value={tab} onChange={setTab} />
        </View>
        <View style={{ marginTop: 18, minHeight: 120 }}>
          {tab === "meaning" ? (
            <Text variant="body" color={colors.textSoft}>
              {meaning}
            </Text>
          ) : null}
          {tab === "words" ? (
            words.length ? (
              words.map(([w, m]) => (
                <View key={w} style={[styles.word, { borderBottomColor: colors.hairline }]}>
                  <Text style={{ width: 118, fontFamily: "NotoSerifDevanagari_500Medium", fontSize: 15, lineHeight: 24, color: colors.text }}>
                    {w}
                  </Text>
                  <Text variant="soft" style={{ flex: 1, fontSize: 14 }}>
                    {m}
                  </Text>
                </View>
              ))
            ) : (
              <Text variant="soft">{tr("Word meanings for this verse are not added yet.", "इस श्लोक के शब्दार्थ अभी जोड़े नहीं गए।")}</Text>
            )
          ) : null}
          {tab === "commentary" ? (
            <>
              <Text variant="body" color={colors.textSoft}>
                {commentary ||
                  tr("A commentary for this verse is not added yet.", "इस श्लोक की टीका अभी जोड़ी नहीं गई।")}
              </Text>
              {voices?.map((v) => (
                <View key={v.id} style={[styles.voice, { borderColor: colors.cardEdge, backgroundColor: colors.field }]}>
                  <Text variant="label" color={colors.brassSoft}>
                    {v.label}
                  </Text>
                  <Text variant="soft" style={{ marginTop: 4 }}>
                    {v.text}
                  </Text>
                </View>
              ))}
              <Text variant="muted" style={{ marginTop: 12 }}>
                {tr("Commentary drawn from traditional sources; see credits.", "टीका पारंपरिक स्रोतों से; श्रेय देखें।")}
              </Text>
            </>
          ) : null}
          {tab === "story" ? (
            storyState === "loading" || storyState === "writing" ? (
              <View style={{ alignItems: "center", gap: 10, paddingVertical: 24 }}>
                <ActivityIndicator color={colors.brass} />
                <Text variant="muted">{storyState === "writing" ? tr("Writing the story…", "कथा लिखी जा रही है…") : tr("Loading the story…", "कथा लोड हो रही है…")}</Text>
              </View>
            ) : storyState === "failed" ? (
              <View style={{ gap: 12 }}>
                <Text variant="soft">{tr("Couldn’t load the story.", "कथा लोड नहीं हो सकी।")}</Text>
                <Button testID="sloka-story-retry" variant="secondary" label={tr("Try again", "फिर कोशिश करें")} onPress={() => void writeStory()} />
              </View>
            ) : story ? (
              <>
                <Text variant="body" color={colors.textSoft}>
                  {story}
                </Text>
                <View style={styles.storyFoot}>
                  <Text variant="muted">{tr("Written with AI and reviewed.", "AI की सहायता से लिखी, समीक्षित।")}</Text>
                  <TextLink
                    chevron={false}
                    label={tr("Report a problem", "समस्या बताएँ")}
                    onPress={() =>
                      router.push({ pathname: "/support", params: { topic: "story", verse: ref } })
                    }
                  />
                </View>
              </>
            ) : (
              <View style={{ gap: 12 }}>
                <Text variant="soft">{tr("No story for this verse yet.", "इस श्लोक की कथा अभी नहीं है।")}</Text>
                <Button testID="sloka-story-generate" variant="secondary" label={tr("Write a story", "कथा लिखें")} onPress={() => void writeStory()} />
              </View>
            )
          ) : null}
        </View>

        {related.length || prev || next ? (
          <>
            <SectionHeading title={tr("Related verses", "संबंधित श्लोक")} />
            <ChipWrap>
              {(related.length ? related : ([prev, next].filter(Boolean) as Sloka[])).map((s) => (
                <Chip
                  key={s.id}
                  size="small"
                  label={tr(`Gita ${s.chapter}.${s.verse_number}`, `गीता ${n(`${s.chapter}.${s.verse_number}`)}`)}
                  onPress={() => router.push(`/sloka/${s.id}`)}
                />
              ))}
            </ChipWrap>
          </>
        ) : null}

        <View style={styles.actionsRow}>
          <View style={{ flex: 1 }}>
            <Button
              testID="sloka-journal"
              variant="secondary"
              icon="pencil"
              label={tr("Write a reflection", "चिंतन लिखें")}
              onPress={() => router.push({ pathname: "/reflect", params: { slokaId: String(sloka.id) } })}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button testID="sloka-share" variant="secondary" icon="share" label={tr("Share", "साझा करें")} onPress={() => setShareOpen(true)} />
          </View>
        </View>

        <VerseReflections slokaId={sloka.id} />
      </Page>


      <ReadingSettingsSheet visible={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <ShareVerseSheet
        sloka={sloka}
        gloss={gloss}
        visible={shareOpen}
        onClose={() => setShareOpen(false)}
        nakshatra={panchang?.nakshatra}
      />
      <NotificationPrompt visible={notifPrompt} onClose={() => setNotifPrompt(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  top: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, marginTop: 4 },
  translation: { marginTop: 14, fontFamily: "Fraunces_500Medium", fontSize: 18, lineHeight: 28, textAlign: "center" },
  translationHi: { marginTop: 14, fontFamily: "NotoSerifDevanagari_500Medium", fontSize: 18, lineHeight: 32, textAlign: "center" },
  word: { flexDirection: "row", gap: 12, paddingVertical: 10, borderBottomWidth: 1 },
  voice: { marginTop: 12, padding: 14, borderRadius: 16, borderWidth: 1 },
  storyFoot: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 8, marginTop: 12 },
  actionsRow: { flexDirection: "row", gap: 10, marginTop: 24 },
  dock: { flexDirection: "row", alignItems: "center", gap: 10 },
  madhav: { width: 56, height: 56, borderRadius: 28, borderWidth: 1.5, overflow: "hidden" },
  madhavImg: { width: "100%", height: "100%" },
});
