import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Page, PageTitle } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { ConfirmSheet } from "@/components/Sheet";
import { ErrorState, Group, IconButton, Note, Row, Skeleton } from "@/components/ui";
import { astrologyApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useFocusRefresh } from "@/hooks/useFocusRefresh";
import { forgetMemberChart } from "@/hooks/useMemberChart";
import { useNum, useTr } from "@/hooks/useYou";
import { relationLabel } from "@/data/jyotishNames";
import { dayShort } from "@/utils/dates";
import type { AstrologyMember } from "@/types";

/**
 * Saved charts (design v3: People, ChartRemove). Charts for you and the
 * people you care about; only you can see them.
 */
export default function PeopleScreen() {
  const router = useRouter();
  const tr = useTr();
  const num = useNum();
  const { lang } = useLanguage();
  const { colors } = useTheme();
  const { isSignedIn, isAnonymous } = useAuth();
  const member = isSignedIn && !isAnonymous;
  const [people, setPeople] = useState<AstrologyMember[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [removing, setRemoving] = useState<AstrologyMember | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async (alive: () => boolean = () => true) => {
    if (!member) {
      setPeople([]);
      return;
    }
    setFailed(false);
    try {
      const r = await astrologyApi.members();
      if (alive()) setPeople(r.members ?? []);
    } catch {
      if (alive()) setFailed(true);
    }
  };
  useFocusRefresh(`people:${member}`, (alive) => load(alive), { ttlMs: 5_000 });

  const line = (m: AstrologyMember) =>
    [
      relationLabel(m.relationship, lang),
      m.dob ? `${dayShort(m.dob, lang)} ${num(m.dob.slice(0, 4))}` : "",
      m.tobUnknown ? tr("time unknown", "समय अज्ञात") : "",
      m.placeLabel?.split(",")[0] ?? "",
    ]
      .filter(Boolean)
      .join(" · ");

  return (
    <Page
      testID="screen-people"
      fallback="/(tabs)/astrology"
      footer={
        member ? (
          <Button testID="people-add" icon="plus" label={tr("Add a birth chart", "जन्म कुंडली जोड़ें")} onPress={() => router.push("/astrology/members/new")} />
        ) : undefined
      }
    >
      <PageTitle subtitle={tr("Charts for you and the people you care about. Only you can see them.", "आपकी और आपके अपनों की कुंडलियाँ। इन्हें केवल आप देख सकते हैं।")}>
        {tr("Saved charts", "सहेजी कुंडलियाँ")}
      </PageTitle>

      {!member ? (
        <>
          <Note icon="user">
            {tr(
              "Saving charts needs a free account, so they are there on every device. You can still look without saving.",
              "कुंडली सहेजने के लिए निःशुल्क खाता चाहिए, ताकि वे हर डिवाइस पर रहें। बिना सहेजे भी देख सकते हैं।"
            )}
          </Note>
          <Button style={{ marginTop: 18 }} label={tr("Sign in or create an account", "साइन इन करें या खाता बनाएँ")} onPress={() => router.push("/sign-in")} />
          <Button variant="text" style={{ alignSelf: "center" }} label={tr("Just look, without saving", "बिना सहेजे देखें")} onPress={() => router.push("/astrology/incognito")} />
        </>
      ) : people == null ? (
        <Skeleton lines={4} style={{ marginTop: 20 }} />
      ) : failed ? (
        <ErrorState
          title={tr("Couldn’t load your charts", "आपकी कुंडलियाँ लोड नहीं हो सकीं")}
          body={tr("Check your connection and try again.", "कनेक्शन देखें और फिर कोशिश करें।")}
          retryLabel={tr("Try again", "फिर कोशिश करें")}
          onRetry={() => void load()}
        />
      ) : people.length === 0 ? (
        <Note icon="chart">
          {tr(
            "No charts yet. Add a birth date, time and place once; the chart, its periods and a short daily reading follow.",
            "अभी कोई कुंडली नहीं। एक बार जन्म तिथि, समय और स्थान जोड़ें; कुंडली, दशा और छोटा दैनिक पठन साथ आएँगे।"
          )}
        </Note>
      ) : (
        <>
          <View style={{ gap: 10, marginTop: 18 }}>
            {people.map((m) => (
              <Pressable
                key={m.id}
                testID={`people-${m.id}`}
                accessibilityRole="button"
                onPress={() => router.push(`/astrology/members/${m.id}`)}
                style={({ pressed }) => [styles.person, { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.88 : 1 }]}
              >
                <View style={[styles.initial, { backgroundColor: colors.brassTint }]}>
                  <Text variant="title" color={colors.brassSoft}>
                    {m.name.slice(0, 1).toUpperCase()}
                  </Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text variant="body" numberOfLines={1}>
                    {m.name}
                  </Text>
                  <Text variant="muted" numberOfLines={1}>
                    {line(m)}
                  </Text>
                </View>
                <IconButton icon="trash" label={tr(`Remove ${m.name}’s chart`, `${m.name} की कुंडली हटाएँ`)} plain onPress={() => setRemoving(m)} />
              </Pressable>
            ))}
          </View>
          {people.length >= 2 ? (
            <Group style={{ marginTop: 14 }}>
              <Row icon="people" title={tr("Match two charts", "दो कुंडलियाँ मिलाएँ")} subtitle={tr("Kundli Milan", "कुंडली मिलान")} onPress={() => router.push("/astrology/milan")} />
            </Group>
          ) : null}
        </>
      )}

      <ConfirmSheet
        visible={removing != null}
        onClose={() => setRemoving(null)}
        title={removing ? tr(`Remove ${removing.name}’s chart?`, `${removing.name} की कुंडली हटाएँ?`) : ""}
        body={tr("This cannot be undone. Matches that use this chart are removed too.", "यह वापस नहीं होगा। इस कुंडली वाले मिलान भी हट जाएँगे।")}
        confirm={{
          label: tr("Remove chart", "कुंडली हटाएँ"),
          danger: true,
          loading: busy,
          onPress: () => {
            if (!removing) return;
            setBusy(true);
            void astrologyApi
              .deleteMember(removing.id)
              .then(() => {
                forgetMemberChart(removing.id);
                setPeople((p) => (p ?? []).filter((x) => x.id !== removing.id));
                setRemoving(null);
              })
              .finally(() => setBusy(false));
          },
        }}
        cancelLabel={tr("Keep it", "रहने दें")}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  person: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 20, borderWidth: 1 },
  initial: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
});
