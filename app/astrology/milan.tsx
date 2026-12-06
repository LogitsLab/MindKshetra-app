import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { ApiError } from "@/api/client";
import { astrologyApi } from "@/api/endpoints";
import { Page, PageTitle } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Card, Note, SectionHeading, Skeleton } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useMadhav } from "@/context/MadhavContext";
import { useTheme } from "@/context/ThemeContext";
import { useFocusRefresh } from "@/hooks/useFocusRefresh";
import { useNum, useTr } from "@/hooks/useYou";
import type { AstrologyMember, CompatibilityResult } from "@/types";

/**
 * Kundli Milan (design v3: Milan, MilanResult, MilanNeedTwo). A traditional
 * Ashtakoota count between two saved charts, read gently, never as a
 * verdict. The band leads; the number stays secondary, and nothing is coloured
 * by score.
 */
const BAND_KEY = {
  excellent: "milanBandExcellent",
  good: "milanBandGood",
  acceptable: "milanBandAcceptable",
  "needs-discussion": "milanBandNeedsDiscussion",
} as const;
const NOTE_KEY: Record<string, string> = {
  Varna: "milanNoteVarna",
  Vashya: "milanNoteVashya",
  Tara: "milanNoteTara",
  Yoni: "milanNoteYoni",
  "Graha Maitri": "milanNoteGrahaMaitri",
  Gana: "milanNoteGana",
  Bhakoot: "milanNoteBhakoot",
  Nadi: "milanNoteNadi",
};

export default function MilanScreen() {
  const router = useRouter();
  const tr = useTr();
  const num = useNum();
  const { t } = useLanguage();
  const { colors } = useTheme();
  const { isSignedIn, isAnonymous } = useAuth();
  const { ask } = useMadhav();
  const member = isSignedIn && !isAnonymous;
  const [people, setPeople] = useState<AstrologyMember[] | null>(null);
  const [a, setA] = useState<string | null>(null);
  const [b, setB] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CompatibilityResult | null>(null);
  const [problem, setProblem] = useState<{ title: string; body: string } | null>(null);

  useFocusRefresh(`milan:${member}`, async (alive) => {
    if (!member) {
      setPeople([]);
      return;
    }
    const r = await astrologyApi.members().catch(() => null);
    if (!alive()) return;
    const list = r?.members ?? [];
    setPeople(list);
    const self = list.find((m) => m.relationship === "self") ?? list[0];
    if (self && !a) setA(self.id);
  });

  const name = (id: string | null) => people?.find((m) => m.id === id)?.name ?? "";

  async function run() {
    if (!a || !b || a === b) return;
    setBusy(true);
    setProblem(null);
    try {
      const res = await astrologyApi.compatibility(a, b);
      setResult(res.result);
    } catch (e) {
      const err = e as ApiError;
      setProblem(
        err.status === 422
          ? { title: tr("Birth time needed to match", "मिलान के लिए जन्म समय चाहिए"), body: err.message }
          : { title: tr("The match didn’t load", "मिलान लोड नहीं हुआ"), body: tr("Check your connection and try again.", "कनेक्शन देखें और फिर कोशिश करें।") }
      );
    } finally {
      setBusy(false);
    }
  }

  if (result && a && b) {
    const zeroes = result.kootas.filter((k) => k.score === 0).map((k) => k.name);
    return (
      <Page
        testID="screen-milan-result"
        onLeading={() => setResult(null)}
        footer={
          <Button
            testID="milan-madhav"
            label={tr("Talk it through with Madhav", "माधव के साथ बात करें")}
            onPress={() => {
              ask(
                `We compared the charts of ${name(a)} and ${name(b)} with the traditional guna milan count; it came to ${result.total} of 36. Help us talk through what this count does and does not mean for a relationship.`
              );
              router.push("/madhav");
            }}
          />
        }
      >
        <PageTitle subtitle={tr(`${result.total} of ${result.max} in this count`, `इस गणना में ${num(result.max)} में से ${num(result.total)}`)}>
          {tr(`${name(a)} and ${name(b)}`, `${name(a)} और ${name(b)}`)}
        </PageTitle>
        <Card lamp style={{ marginTop: 16 }}>
          <Text variant="title">{t(BAND_KEY[result.band] as never)}</Text>
        </Card>
        <SectionHeading title={tr("The eight kootas", "आठ कूट")} />
        <View style={[styles.list, { borderColor: colors.line, backgroundColor: colors.surface }]}>
          {result.kootas.map((k) => {
            const key = k.name === "Nadi" && k.score === 0 ? "milanNoteNadiSame" : NOTE_KEY[k.name];
            const note = key ? t(key as never) || k.note : k.note;
            return (
              <View key={k.name} style={[styles.koota, { borderBottomColor: colors.line }]}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text variant="body">{k.name}</Text>
                  <Text variant="muted">{note}</Text>
                </View>
                <Text variant="label">{tr(`${k.score} of ${k.max}`, `${num(k.max)} में से ${num(k.score)}`)}</Text>
              </View>
            );
          })}
        </View>
        {zeroes.length ? (
          <>
            <SectionHeading title={tr("Where to begin talking", "बात कहाँ से शुरू करें")} />
            <Text variant="soft">
              {tr(
                `${zeroes.join(" and ")} counted zero. Talk about how each of you rests, argues and recovers.`,
                `${zeroes.join(" और ")} शून्य गिने गए। बात करें कि आप दोनों कैसे विश्राम करते हैं, असहमत होते हैं और सँभलते हैं।`
              )}
            </Text>
          </>
        ) : null}
        <Note>{result.caveat}</Note>
        <Note center>
          {tr(
            "Informational only. A learned astrologer weighs the whole chart, not one count; classical exceptions are not modelled here.",
            "केवल जानकारी के लिए। एक जानकार ज्योतिषी पूरी कुंडली देखता है, एक गणना नहीं; शास्त्रीय अपवाद यहाँ शामिल नहीं हैं।"
          )}
        </Note>
      </Page>
    );
  }

  const tooFew = people != null && people.length < 2;

  return (
    <Page
      testID="screen-milan"
      fallback="/(tabs)/astrology"
      footer={
        !member ? undefined : tooFew ? (
          <Button testID="milan-add" icon="plus" label={tr("Add a birth chart", "जन्म कुंडली जोड़ें")} onPress={() => router.push("/astrology/members/new")} />
        ) : (
          <Button testID="milan-read" label={tr("Read the match", "मिलान पढ़ें")} loading={busy} disabled={!a || !b || a === b} onPress={() => void run()} />
        )
      }
    >
      <PageTitle
        subtitle={tr(
          "A traditional Ashtakoota count between two saved charts, read gently, never as a verdict.",
          "दो सहेजी कुंडलियों के बीच पारंपरिक अष्टकूट गणना, सौम्यता से पढ़ी गई, कभी फ़ैसले की तरह नहीं।"
        )}
      >
        {tr("Kundli Milan", "कुंडली मिलान")}
      </PageTitle>
      {!member ? (
        <>
          <Note icon="user">{tr("Milan compares two saved charts, which needs a free account.", "मिलान दो सहेजी कुंडलियों की तुलना करता है, इसके लिए निःशुल्क खाता चाहिए।")}</Note>
          <Button style={{ marginTop: 18 }} label={tr("Sign in or create an account", "साइन इन करें या खाता बनाएँ")} onPress={() => router.push("/sign-in")} />
        </>
      ) : people == null ? (
        <Skeleton lines={4} style={{ marginTop: 20 }} />
      ) : tooFew ? (
        <>
          <SectionHeading title={tr("Save two charts first", "पहले दो कुंडलियाँ सहेजें")} />
          <Text variant="soft">
            {tr(
              "Milan compares two saved charts, each with a birth time. Add another birth chart to begin.",
              "मिलान दो सहेजी कुंडलियों की तुलना करता है, दोनों में जन्म समय हो। आरंभ के लिए एक और जन्म कुंडली जोड़ें।"
            )}
          </Text>
        </>
      ) : (
        <>
          <SectionHeading title={tr("First person", "पहला व्यक्ति")} />
          <View style={{ gap: 8 }}>
            {people.map((m) => (
              <PersonChoice key={m.id} m={m} selected={a === m.id} onPress={() => { setA(m.id); if (b === m.id) setB(null); }} />
            ))}
          </View>
          <SectionHeading title={tr("Second person", "दूसरा व्यक्ति")} />
          <View style={{ gap: 8 }}>
            {people.filter((m) => m.id !== a).map((m) => (
              <PersonChoice key={m.id} m={m} selected={b === m.id} onPress={() => setB(m.id)} />
            ))}
          </View>
          <Note>{tr("Matching uses the Moon’s nakshatra, so both charts need a birth time.", "मिलान चन्द्र के नक्षत्र से होता है, इसलिए दोनों कुंडलियों में जन्म समय चाहिए।")}</Note>
          {problem ? (
            <Card style={{ marginTop: 14 }}>
              <Text variant="body">{problem.title}</Text>
              <Text variant="soft" style={{ marginTop: 4 }}>
                {problem.body}
              </Text>
            </Card>
          ) : null}
        </>
      )}
    </Page>
  );
}

function PersonChoice({ m, selected, onPress }: { m: AstrologyMember; selected: boolean; onPress: () => void }) {
  const tr = useTr();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.person, { backgroundColor: selected ? colors.brassTint : colors.surface, borderColor: selected ? colors.brass : colors.line }]}
    >
      <View style={[styles.initial, { backgroundColor: colors.field }]}>
        <Text variant="body" color={colors.brassSoft}>
          {m.name.slice(0, 1).toUpperCase()}
        </Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text variant="body">{m.name}</Text>
        <Text variant="muted">{m.tobUnknown ? tr("Birth time needed to match", "मिलान के लिए जन्म समय चाहिए") : m.placeLabel?.split(",")[0] ?? ""}</Text>
      </View>
      {selected ? <Icon name="check" size={18} color={colors.brassSoft} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { borderWidth: 1, borderRadius: 20, overflow: "hidden" },
  koota: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  person: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 18, borderWidth: 1 },
  initial: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
});
