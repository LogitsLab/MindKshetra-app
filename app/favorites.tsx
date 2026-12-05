import React, { useMemo, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useRouter } from "expo-router";
import { Page } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { EmptyState, ErrorState, Segmented, VerseCard } from "@/components/ui";
import { userApi } from "@/api/endpoints";
import { plainWordsFor } from "@/data/plainWords";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useFocusRefresh } from "@/hooks/useFocusRefresh";
import { useNum, useTr } from "@/hooks/useYou";
import { firstPada, verseGloss } from "@/utils/verseDisplay";
import type { Sloka } from "@/types";

type Sort = "recent" | "chapter";

/**
 * Saved verses (design v3, boards Saved, SavedEmpty, LoadError): newest
 * first or by chapter, synced across devices. Empty: a way back to the day's
 * verse. Saving needs an account.
 */
export default function SavedScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { lang } = useLanguage();
  const tr = useTr();
  const n = useNum();
  const L = lang === "hi" ? "hi" : "en";
  const { isSignedIn, isAnonymous, loading: authLoading } = useAuth();
  const member = Boolean(isSignedIn && !isAnonymous);
  const [slokas, setSlokas] = useState<Sloka[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [sort, setSort] = useState<Sort>("recent");

  useFocusRefresh(
    "favorites",
    async (isActive) => {
      if (!member) {
        setLoading(false);
        setSlokas([]);
        return;
      }
      setLoading(true);
      try {
        const res = await userApi.favorites();
        if (isActive()) {
          setSlokas(res.slokas ?? []);
          setFailed(false);
        }
      } catch (e) {
        if (isActive()) setFailed(true);
        throw e;
      } finally {
        if (isActive()) setLoading(false);
      }
    },
    { enabled: !authLoading, resetKey: `${member}:${nonce}` }
  );

  const sorted = useMemo(
    () =>
      sort === "chapter"
        ? [...slokas].sort((a, b) => a.chapter - b.chapter || a.verse_number - b.verse_number)
        : slokas,
    [slokas, sort]
  );

  const title = tr("Saved verses", "सहेजे श्लोक");

  if (!authLoading && !member) {
    return (
      <Page testID="screen-favorites" title={title}>
        <View style={{ marginTop: 60 }}>
          <EmptyState
            icon="bookmark"
            title={tr("Saving needs an account", "सहेजने के लिए खाता चाहिए")}
            body={tr(
              "A free account keeps the verses you bookmark on every device. Only you can see them.",
              "निःशुल्क खाता आपके बुकमार्क किए श्लोक हर डिवाइस पर रखता है। उन्हें केवल आप देख सकते हैं।"
            )}
          >
            <Button label={tr("Sign in or create an account", "साइन इन करें या खाता बनाएँ")} onPress={() => router.push("/sign-in")} />
          </EmptyState>
        </View>
      </Page>
    );
  }

  return (
    <Page testID="screen-favorites" title={title} badge={sorted.length > 0}>
      {loading ? (
        <ActivityIndicator color={colors.brass} style={{ marginTop: 48 }} />
      ) : failed ? (
        <View style={{ marginTop: 60 }}>
          <ErrorState
            title={tr("Couldn’t load this", "यह लोड नहीं हो सका")}
            body={tr(
              "Something went quiet on our side. Your saved things are safe; trying again is usually enough.",
              "हमारी ओर कुछ रुक गया। आपकी सहेजी चीज़ें सुरक्षित हैं; प्रायः फिर कोशिश करना पर्याप्त है।"
            )}
            retryLabel={tr("Try again", "फिर कोशिश करें")}
            onRetry={() => setNonce((k) => k + 1)}
          />
        </View>
      ) : sorted.length === 0 ? (
        <View style={{ marginTop: 60 }}>
          <EmptyState
            icon="bookmark"
            title={tr("Nothing saved yet", "अभी कुछ सहेजा नहीं")}
            body={tr(
              "Tap the bookmark on any verse to keep it here, on every device.",
              "किसी भी श्लोक पर बुकमार्क दबाएँ, वह यहाँ हर डिवाइस पर रहेगा।"
            )}
          >
            <Button variant="secondary" label={tr("Read today’s verse", "आज का श्लोक पढ़ें")} onPress={() => router.push("/verse-of-the-day")} />
          </EmptyState>
        </View>
      ) : (
        <>
          <View style={{ marginTop: 20 }}>
            <Segmented<Sort>
              value={sort}
              onChange={setSort}
              options={[
                { value: "recent", label: tr("Recent", "हाल के") },
                { value: "chapter", label: tr("By chapter", "अध्याय अनुसार") },
              ]}
            />
          </View>
          <View style={{ gap: 12, marginTop: 12 }}>
            {sorted.map((s) => (
              <VerseCard
                key={s.id}
                reference={tr(`Gita ${s.chapter}.${s.verse_number}`, `गीता ${n(`${s.chapter}.${s.verse_number}`)}`)}
                sanskrit={firstPada(s.sanskrit_devanagari)}
                gloss={verseGloss(s, L, plainWordsFor(s.chapter, s.verse_number, L))}
                onPress={() => router.push(`/sloka/${s.id}`)}
              />
            ))}
          </View>
          <Text variant="muted" style={{ textAlign: "center", marginTop: 16 }}>
            {tr("Synced across your devices", "आपके सभी डिवाइस पर")}
          </Text>
        </>
      )}
    </Page>
  );
}
