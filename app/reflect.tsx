import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import * as Haptics from "expo-haptics";
import { Page } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Banner, Chip, ChipWrap, Field, Note, SectionHeading } from "@/components/ui";
import { contentApi, userApi } from "@/api/endpoints";
import { promptForTags } from "@/data/reflectionPrompts";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { bumpFocusVersion } from "@/hooks/useFocusRefresh";
import { useNum, useTr } from "@/hooks/useYou";
import { addJournalDraft } from "@/storage/local";
import type { Sloka } from "@/types";

type Kind = "reflection" | "gratitude" | "insight";

/**
 * Write a reflection (design v3, board Reflect): the verse it belongs to, a
 * question to start from, one honest line, and its kind. Private; saved to
 * the account, or kept on this phone for a guest until they sign in.
 */
export default function ReflectScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ slokaId?: string; prompt?: string; kind?: string }>();
  const { lang } = useLanguage();
  const tr = useTr();
  const n = useNum();
  const L = lang === "hi" ? "hi" : "en";
  const { isSignedIn, isAnonymous } = useAuth();
  const member = Boolean(isSignedIn && !isAnonymous);
  const slokaId = params.slokaId ? Number(params.slokaId) : null;
  const [sloka, setSloka] = useState<Sloka | null>(null);
  const [text, setText] = useState("");
  const [kind, setKind] = useState<Kind>(
    params.kind === "gratitude" || params.kind === "insight" ? params.kind : "reflection"
  );
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!slokaId || !Number.isFinite(slokaId)) return;
    let alive = true;
    contentApi
      .sloka(slokaId)
      .then((s) => alive && setSloka(s))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [slokaId]);

  const question =
    (typeof params.prompt === "string" && params.prompt) ||
    (sloka ? promptForTags(sloka.tags)[L] : tr("What is here for you today?", "आज आपके लिए यहाँ क्या है?"));

  const close = () => (router.canGoBack() ? router.back() : router.replace("/journal" as Href));

  const save = async () => {
    const body = text.trim();
    if (!body) return;
    setBusy(true);
    setFailed(false);
    try {
      if (member) {
        await userApi.addJournal(body, {
          slokaId: slokaId ?? undefined,
          kind: kind === "reflection" && slokaId ? "verse" : kind,
        });
        bumpFocusVersion("journal");
      } else {
        await addJournalDraft(slokaId ?? 0, body, kind === "reflection" && slokaId ? "verse" : kind);
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace("/journal" as Href);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page
      testID="screen-reflect"
      title={tr("Reflection", "चिंतन")}
      leading="close"
      onLeading={close}
      keyboard
      footer={
        <Button
          testID="reflect-save"
          label={tr("Save reflection", "चिंतन सहेजें")}
          disabled={!text.trim()}
          loading={busy}
          onPress={() => void save()}
        />
      }
    >
      {slokaId ? (
        <ChipWrap style={{ marginTop: 20 }}>
          <Chip
            size="small"
            icon="book"
            label={
              sloka
                ? tr(`Gita ${sloka.chapter}.${sloka.verse_number}`, `गीता ${n(`${sloka.chapter}.${sloka.verse_number}`)}`)
                : tr("The verse", "श्लोक")
            }
            onPress={() => router.push(`/sloka/${slokaId}`)}
          />
        </ChipWrap>
      ) : null}
      <Text variant="section" style={{ marginTop: 16, fontFamily: "Fraunces_500Medium" }}>
        {question}
      </Text>
      <View style={{ marginTop: 16 }}>
        <Field
          testID="reflect-input"
          multiline
          value={text}
          onChangeText={setText}
          accessibilityLabel={question}
          placeholder={tr("Write here…", "यहाँ लिखें…")}
          style={{ minHeight: 160 }}
        />
      </View>
      <SectionHeading title={tr("Kind", "प्रकार")} />
      <ChipWrap>
        {(
          [
            ["reflection", tr("Reflection", "चिंतन")],
            ["gratitude", tr("Gratitude", "कृतज्ञता")],
            ["insight", tr("Insight", "अंतर्दृष्टि")],
          ] as [Kind, string][]
        ).map(([k, label]) => (
          <Chip key={k} size="small" label={label} selected={kind === k} onPress={() => setKind(k)} />
        ))}
      </ChipWrap>
      <Note icon="lock">
        {member
          ? tr("Private. Only you can read your reflections.", "निजी। आपके चिंतन केवल आप पढ़ सकते हैं।")
          : tr(
              "Private, and kept on this phone until you sign in. Only you can read it.",
              "निजी, और साइन इन करने तक इसी फ़ोन पर। इसे केवल आप पढ़ सकते हैं।"
            )}
      </Note>
      {failed ? (
        <Banner
          danger
          style={{ marginTop: 16 }}
          text={tr("Couldn’t save just now. Your words are still here; try again.", "अभी सहेजा नहीं जा सका। आपके शब्द यहीं हैं; फिर कोशिश करें।")}
        />
      ) : null}
    </Page>
  );
}
