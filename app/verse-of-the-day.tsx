import React, { useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { Page } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { RecitationBar } from "@/components/RecitationBar";
import { ShareVerseSheet } from "@/components/gita/ShareVerseSheet";
import { Card, ErrorState, Group, IconButton, Row, SectionHeading, Segmented } from "@/components/ui";
import { plainWordsFor } from "@/data/plainWords";
import { nakshatraName } from "@/data/jyotishNames";
import { loreForPanchang, pickBlurb } from "@/data/panchangLore";
import { promptForTags } from "@/data/reflectionPrompts";
import { useLanguage } from "@/context/LanguageContext";
import { useMadhav } from "@/context/MadhavContext";
import { useTheme } from "@/context/ThemeContext";
import { useFeaturedVerses } from "@/hooks/useFeaturedVerses";
import { usePanchang } from "@/hooks/usePanchang";
import { useNum, useTr } from "@/hooks/useYou";
import { images } from "@/theme/assets";
import { cleanCommentary, hasCommentary, splitVerseLines, verseGloss } from "@/utils/verseDisplay";

function clock(iso: string | null | undefined): string | null {
  const m = iso?.match(/T(\d{2}):(\d{2})/);
  return m ? `${m[1]}:${m[2]}` : null;
}

function wordPairs(raw: unknown): [string, string][] {
  if (!raw || typeof raw !== "object") return [];
  return Object.entries(raw as Record<string, unknown>)
    .filter(([, v]) => typeof v === "string" && v.trim())
    .map(([k, v]) => [k, String(v)]);
}

/**
 * Verse of the day (design v3, board Votd): today, yesterday and the day
 * before; why this verse today; the verse with its recitation; in plain
 * words; word by word; one question to sit with. Ask Madhav and "Write a
 * reflection" are docked at the foot.
 */
export default function VerseOfTheDayScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { lang } = useLanguage();
  const tr = useTr();
  const n = useNum();
  const L = lang === "hi" ? "hi" : "en";
  const { askAboutVerse } = useMadhav();
  const { verses, loading, error } = useFeaturedVerses();
  const { panchang } = usePanchang();
  const [pick, setPick] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);

  const options = useMemo(
    () =>
      verses.map((v) => {
        const d = new Date(Date.now() + v.offset * 86_400_000);
        const label =
          v.offset === 0
            ? tr("Today", "आज")
            : v.offset === -1
              ? tr("Yesterday", "कल")
              : `${d.toLocaleDateString(L === "hi" ? "hi-IN" : "en-GB", { weekday: "short" })} ${n(d.getDate())}`;
        return { value: String(v.offset), label };
      }),
    [verses, tr, n, L]
  );

  const current = verses.find((v) => v.offset === pick) ?? verses[0];
  const sloka = current?.sloka;

  if (loading && !sloka) {
    return (
      <Page testID="screen-votd" title={tr("Verse of the day", "आज का श्लोक")}>
        <ActivityIndicator color={colors.brass} style={{ marginTop: 60 }} />
      </Page>
    );
  }
  if (!sloka) {
    return (
      <Page testID="screen-votd" title={tr("Verse of the day", "आज का श्लोक")}>
        <View style={{ marginTop: 60 }}>
          <ErrorState
            title={tr("Couldn’t load this", "यह लोड नहीं हो सका")}
            body={error ? tr("Today’s verse could not be reached. Trying again is usually enough.", "आज का श्लोक नहीं मिल सका। प्रायः फिर कोशिश करना पर्याप्त है।") : ""}
          />
        </View>
      </Page>
    );
  }

  const ref = `${sloka.chapter}.${sloka.verse_number}`;
  const plain = plainWordsFor(sloka.chapter, sloka.verse_number, L);
  const commentaryRaw = L === "hi" ? sloka.hindi_meaning : sloka.english_meaning;
  const inPlainWords = plain || (hasCommentary(commentaryRaw) ? cleanCommentary(commentaryRaw!).split(/\n\n+/)[0] : "");
  const words = wordPairs(sloka.word_meanings);
  const question = promptForTags(sloka.tags)[L];
  const nakshatra = current.nakshatra;
  const isToday = current.offset === 0;
  const lore = nakshatra
    ? pickBlurb(
        loreForPanchang({
          tithiIndex: panchang?.tithiIndex ?? 0,
          nakshatra,
          vaar: panchang?.vaar ?? "",
          isEkadashi: false,
          isPurnima: false,
          isAmavasya: false,
        }).nakshatra,
        L
      )
    : "";
  const until = isToday && panchang?.nakshatra === nakshatra ? clock(panchang?.nakshatraEndsAt) : null;
  const why = nakshatra
    ? [
        until
          ? tr(`The Moon is in ${nakshatraName(nakshatra, "en")} until ${until}.`, `चन्द्रमा ${n(until)} तक ${nakshatraName(nakshatra, "hi")} में है।`)
          : isToday
            ? tr(`The Moon is in ${nakshatraName(nakshatra, "en")} today.`, `आज चन्द्रमा ${nakshatraName(nakshatra, "hi")} में है।`)
            : tr(`The Moon was in ${nakshatraName(nakshatra, "en")}.`, `चन्द्रमा ${nakshatraName(nakshatra, "hi")} में था।`),
        lore,
      ]
        .filter(Boolean)
        .join(" ")
    : tr(
        "Chosen from the day’s rotation through the Gita.",
        "गीता के दैनिक क्रम से चुना गया।"
      );
  const sanskritLines = splitVerseLines(sloka.sanskrit_devanagari);
  const iastLines = splitVerseLines(sloka.transliteration_iast);

  const askVerse = () => {
    askAboutVerse(
      sloka.id,
      L === "hi"
        ? `आज के श्लोक ${ref} के बारे में मुझे समझाइए — आज यह मेरे लिए क्या कहता है?`
        : `Help me understand today’s verse, ${ref} — what does it ask of me today?`
    );
    router.push("/madhav?mode=new");
  };

  const dock = (
    <View style={styles.dock}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tr("Ask Madhav about this verse", "इस श्लोक पर माधव से पूछें")}
        onPress={askVerse}
        style={({ pressed }) => [styles.madhav, { borderColor: colors.brass, opacity: pressed ? 0.85 : 1 }]}
      >
        <Image source={images.madhavPortrait} style={{ width: "100%", height: "100%" }} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Button
          testID="votd-reflect"
          label={tr("Write a reflection", "चिंतन लिखें")}
          onPress={() =>
            router.push({ pathname: "/reflect", params: { slokaId: String(sloka.id), prompt: question } })
          }
        />
      </View>
    </View>
  );

  return (
    <>
      <Page
        testID="screen-votd"
        title={tr("Verse of the day", "आज का श्लोक")}
        fallback={"/(tabs)/home" as Href}
        actions={<IconButton icon="share" label={tr("Share", "साझा करें")} onPress={() => setShareOpen(true)} />}
        footer={dock}
      >
        {options.length > 1 ? (
          <View style={{ marginTop: 20 }}>
            <Segmented value={String(current.offset)} onChange={(v) => setPick(Number(v))} options={options} />
          </View>
        ) : null}

        <Card lamp style={{ marginTop: 16 }}>
          <Text variant="label" color={colors.brassSoft}>
            {tr("Why this verse today", "आज यही श्लोक क्यों")}
          </Text>
          <Text variant="body" color={colors.textSoft} style={{ marginTop: 6 }}>
            {why}
          </Text>
        </Card>

        <View style={{ marginTop: 28, alignItems: "center" }}>
          <Text variant="sanskritHero" accessibilityLanguage="sa" style={{ textAlign: "center" }}>
            {sanskritLines.map((line, i) => `${line}${i < sanskritLines.length - 1 ? "।" : "॥"}`).join("\n")}
          </Text>
          <Text
            style={{ marginTop: 12, textAlign: "center", fontFamily: "NotoSerifDevanagari_500Medium", fontSize: 14, lineHeight: 22, color: colors.textMuted }}
          >
            {iastLines.join(" · ")}
          </Text>
          <Text
            style={{
              marginTop: 14,
              textAlign: "center",
              fontFamily: L === "hi" ? "NotoSerifDevanagari_500Medium" : "Fraunces_500Medium",
              fontSize: 18,
              lineHeight: L === "hi" ? 32 : 28,
              color: colors.textSoft,
            }}
          >
            {L === "hi" ? sloka.hindi_translation : sloka.english_translation}
          </Text>
          <Text variant="label" color={colors.brassSoft} style={{ marginTop: 12 }}>
            {tr(`Gita ${ref}`, `गीता ${n(ref)}`)}
          </Text>
        </View>

        <View style={{ marginTop: 20 }}>
          <RecitationBar chapter={sloka.chapter} verse={sloka.verse_number} />
        </View>

        {inPlainWords ? (
          <>
            <SectionHeading title={tr("In plain words", "सरल शब्दों में")} />
            <Text variant="body" color={colors.textSoft}>
              {inPlainWords}
            </Text>
          </>
        ) : null}

        {words.length ? (
          <>
            <SectionHeading title={tr("Word by word", "शब्दार्थ")} />
            {words.map(([w, m]) => (
              <View key={w} style={[styles.word, { borderBottomColor: colors.hairline }]}>
                <Text style={{ width: 128, fontFamily: "NotoSerifDevanagari_500Medium", fontSize: 15, lineHeight: 24, color: colors.text }}>
                  {w}
                </Text>
                <Text variant="soft" style={{ flex: 1, fontSize: 14 }}>
                  {m}
                </Text>
              </View>
            ))}
          </>
        ) : null}

        <SectionHeading title={tr("Sit with it", "इसके साथ बैठें")} />
        <Text variant="section" style={{ fontFamily: "Fraunces_500Medium" }}>
          {question}
        </Text>

        <Group style={{ marginTop: 24 }}>
          <Row
            icon="mail"
            title={tr("This verse each morning by email", "हर सुबह यह श्लोक ईमेल पर")}
            onPress={() => router.push("/account/notifications")}
          />
          <Row
            icon="sunrise"
            title={tr("Put the day’s verse on your home screen", "दिन का श्लोक होम स्क्रीन पर रखें")}
            onPress={() => router.push("/wallpapers")}
          />
        </Group>
      </Page>
      <ShareVerseSheet
        sloka={sloka}
        gloss={verseGloss(sloka, L, plain)}
        visible={shareOpen}
        onClose={() => setShareOpen(false)}
        nakshatra={nakshatra}
        reelUrl={current.reelUrl}
      />
    </>
  );
}

const styles = StyleSheet.create({
  dock: { flexDirection: "row", alignItems: "center", gap: 10 },
  madhav: { width: 56, height: 56, borderRadius: 28, borderWidth: 1.5, overflow: "hidden" },
  word: { flexDirection: "row", gap: 12, paddingVertical: 10, borderBottomWidth: 1 },
});
