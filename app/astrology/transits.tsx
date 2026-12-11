import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Page } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Sheet } from "@/components/Sheet";
import { Card, ErrorState, Group, Note, Row, SectionHeading, Skeleton } from "@/components/ui";
import { PLANET_ABBR, planetLabel, type DeskPlanet } from "@/components/astrology/chartModel";
import { SignChanges, ingressDate, useSignChanges } from "@/components/astrology/SignChanges";
import { astrologyApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useMadhav } from "@/context/MadhavContext";
import { useTheme } from "@/context/ThemeContext";
import { useFocusRefresh } from "@/hooks/useFocusRefresh";
import { useMemberChart } from "@/hooks/useMemberChart";
import { useNum, useTr } from "@/hooks/useYou";
import { degLabel, houseOrdinal, rashiName, relationLabel } from "@/data/jyotishNames";
import { weekdayDayMonth } from "@/utils/dates";
import type { AstrologyMember } from "@/types";

/**
 * Transits over a saved chart (design v3: Transits): the closest contact now,
 * every contact within 3°, and where each planet is, by house. Positions come
 * from the chart's own transit snapshot (Swiss Ephemeris, refreshed to today
 * on every read); contacts are measured here against the natal points.
 */
const ORB = 3;
const CLASSICAL = new Set(["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn"]);

type TransitPlanet = {
  id: string;
  longitude: number;
  sign: string;
  degreeInSign: number;
  retrograde: boolean;
  house?: number;
};

type Contact = { transit: TransitPlanet; natal: DeskPlanet; natalId: string; orb: number };

function readTransits(chart: Record<string, unknown> | null): { asOfDate: string; planets: TransitPlanet[] } | null {
  const raw = chart?.transits as { asOfDate?: unknown; planets?: unknown } | null | undefined;
  if (!raw || !Array.isArray(raw.planets)) return null;
  const planets = raw.planets
    .map((p) => p as Record<string, unknown>)
    .filter((p) => typeof p.id === "string" && typeof p.longitude === "number")
    .map((p) => ({
      id: p.id as string,
      longitude: p.longitude as number,
      sign: typeof p.sign === "string" ? p.sign : "aries",
      degreeInSign: typeof p.degreeInSign === "number" ? p.degreeInSign : (p.longitude as number) % 30,
      retrograde: Boolean(p.retrograde),
      house: typeof p.house === "number" ? p.house : undefined,
    }));
  return { asOfDate: typeof raw.asOfDate === "string" ? raw.asOfDate : "", planets };
}

/** Smallest angle between two longitudes, 0–180. */
function separation(a: number, b: number): number {
  return Math.abs(((((a - b) % 360) + 540) % 360) - 180);
}

export default function TransitsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ member?: string }>();
  const tr = useTr();
  const num = useNum();
  const { lang } = useLanguage();
  const { colors } = useTheme();
  const { askAboutChart } = useMadhav();
  const { isSignedIn, isAnonymous } = useAuth();
  const isMember = isSignedIn && !isAnonymous;
  const [people, setPeople] = useState<AstrologyMember[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<string | null>(typeof params.member === "string" ? params.member : null);
  const [picker, setPicker] = useState(false);
  const signChanges = useSignChanges();

  const load = async (alive: () => boolean = () => true) => {
    if (!isMember) return setPeople([]);
    setFailed(false);
    const r = await astrologyApi.members().catch(() => null);
    if (!alive()) return;
    if (!r) setFailed(true);
    setPeople(r?.members ?? []);
  };
  useFocusRefresh(`transits:${isMember}`, (alive) => load(alive), { ttlMs: 60_000 });

  const current =
    people?.find((m) => m.id === picked) ?? people?.find((m) => m.relationship === "self") ?? people?.[0] ?? null;
  const { member, chart, desk, loading, error, reload } = useMemberChart(current?.id);

  const page = (children: React.ReactNode) => (
    <Page testID="screen-transits" fallback="/(tabs)/astrology" badge>
      {children}
    </Page>
  );

  if (!isMember) {
    return page(
      <>
        <Text variant="display" accessibilityRole="header" style={{ marginTop: 8 }}>
          {tr("Transits", "गोचर")}
        </Text>
        <Card style={{ marginTop: 18 }}>
          <Icon name="moonStar" size={24} color={colors.brassSoft} />
          <Text variant="title" style={{ marginTop: 8 }}>
            {tr("Transits are read over your chart", "गोचर आपकी कुंडली पर पढ़ा जाता है")}
          </Text>
          <Text variant="soft" style={{ marginTop: 6 }}>
            {tr(
              "Where the planets are today means most when it is measured against where they were when you were born. Save your chart with a free account to see it.",
              "आज ग्रह कहाँ हैं, इसका अर्थ तभी बनता है जब उसे आपके जन्म के समय की स्थिति से मापा जाए। इसे देखने के लिए निःशुल्क खाते से अपनी कुंडली सहेजें।"
            )}
          </Text>
          <Button testID="transits-sign-in" style={{ marginTop: 16 }} label={tr("Sign in or create an account", "साइन इन करें या खाता बनाएँ")} onPress={() => router.push("/sign-in")} />
        </Card>
        <Group style={{ marginTop: 14 }}>
          <Row icon="sun" title={tr("Daily horoscope", "दैनिक राशिफल")} subtitle={tr("By Moon sign, for everyone", "चन्द्र राशि से, सबके लिए")} onPress={() => router.push("/astrology/horoscope")} />
        </Group>
        <SignChanges list={signChanges} />
      </>
    );
  }

  if (people == null || (current && loading)) {
    return page(<Skeleton lines={7} style={{ marginTop: 24 }} />);
  }

  if (failed || (current && (error || !member))) {
    return page(
      <ErrorState
        title={tr("Couldn’t load transits", "गोचर लोड नहीं हो सका")}
        body={tr("Check your connection and try again.", "कनेक्शन देखें और फिर कोशिश करें।")}
        retryLabel={tr("Try again", "फिर कोशिश करें")}
        onRetry={() => (failed ? void load() : reload())}
      />
    );
  }

  if (!current || !member) {
    return page(
      <>
        <Text variant="display" accessibilityRole="header" style={{ marginTop: 8 }}>
          {tr("Transits", "गोचर")}
        </Text>
        <Card style={{ marginTop: 18 }}>
          <Text variant="title">{tr("Add your chart first", "पहले अपनी कुंडली जोड़ें")}</Text>
          <Text variant="soft" style={{ marginTop: 6 }}>
            {tr(
              "Transits are measured against a birth chart. Add a birth date, time and place once, and today’s sky is read over it.",
              "गोचर जन्म कुंडली से मापा जाता है। एक बार जन्म तिथि, समय और स्थान जोड़ें, और आज का आकाश उस पर पढ़ा जाएगा।"
            )}
          </Text>
          <Button testID="transits-add-chart" style={{ marginTop: 16 }} icon="plus" label={tr("Add a birth chart", "जन्म कुंडली जोड़ें")} onPress={() => router.push("/astrology/members/new")} />
        </Card>
        <SignChanges list={signChanges} />
      </>
    );
  }

  const transits = readTransits(chart);
  const noTime = Boolean(member.tobUnknown || desk?.tobUnknown);
  const natal: Array<{ id: string; p: DeskPlanet }> = [
    ...(desk?.planets ?? []).map((p) => ({ id: p.id, p })),
    ...(desk?.ascendant && !noTime ? [{ id: "ascendant", p: desk.ascendant }] : []),
  ];
  const contacts: Contact[] = [];
  for (const t of transits?.planets ?? []) {
    for (const n of natal) {
      // Ketu always mirrors Rahu: its node contacts repeat Rahu's.
      if (t.id === "ketu" && (n.id === "rahu" || n.id === "ketu")) continue;
      const orb = separation(t.longitude, n.p.longitude);
      if (orb <= ORB) contacts.push({ transit: t, natal: n.p, natalId: n.id, orb });
    }
  }
  contacts.sort((a, b) => a.orb - b.orb);
  const closest = contacts.find((c) => c.transit.id !== "moon") ?? contacts[0] ?? null;
  const possessive =
    member.relationship === "self"
      ? tr("Over your chart", "आपकी कुंडली पर")
      : tr(`Over ${member.name}’s chart`, `${member.name} की कुंडली पर`);
  const asOf = transits?.asOfDate ? weekdayDayMonth(transits.asOfDate, lang) : "";
  const ascSign = desk?.ascendant && !noTime ? rashiName(desk.ascendant.sign, lang) : null;

  const houseText = (h?: number) => (h != null && !noTime ? tr(`${houseOrdinal(h, "en")} house`, `भाव ${num(h)}`) : null);
  const pName = (id: string) => planetLabel(id, lang);
  const pos = (p: { sign: string; degreeInSign: number }) => `${rashiName(p.sign, lang)} ${num(degLabel(p.degreeInSign))}`;
  const orbText = (o: number) => `${num(o.toFixed(1))}°`;

  const contactTitle = (c: Contact) =>
    c.natalId === "ascendant"
      ? tr(`${pName(c.transit.id)} on your ascendant`, `${pName(c.transit.id)} आपके लग्न पर`)
      : tr(`${pName(c.transit.id)} on your natal ${pName(c.natalId)}`, `${pName(c.transit.id)} आपके जन्म के ${pName(c.natalId)} पर`);

  const headline = (c: Contact) => {
    if (c.transit.id === c.natalId) return tr(`Your ${pName(c.natalId)} return is close`, `आपके ${pName(c.natalId)} की वापसी निकट है`);
    return contactTitle(c);
  };

  const story = (c: Contact) => {
    const h = c.transit.house != null && !noTime ? c.transit.house : null;
    const natalWhat = c.natalId === "ascendant" ? tr("your ascendant", "आपके लग्न") : tr(`your natal ${pName(c.natalId)}`, `आपके जन्म के ${pName(c.natalId)}`);
    return lang === "hi"
      ? `${pos(c.transit)} पर ${pName(c.transit.id)}, ${natalWhat} (${num(degLabel(c.natal.degreeInSign))}) से ${orbText(c.orb)} दूर है${h ? `, आपके ${houseOrdinal(h, "hi")} भाव में` : ""}।`
      : `${pName(c.transit.id)} at ${pos(c.transit)} is ${orbText(c.orb)} from ${natalWhat} at ${degLabel(c.natal.degreeInSign)}${h ? `, in your ${houseOrdinal(h, "en")} house` : ""}.`;
  };

  const askMadhav = () => {
    askAboutChart(member.id, undefined, member.name);
    router.push("/madhav");
  };

  const abbr = (id: string) => (
    <View style={[styles.abbr, { backgroundColor: colors.brassTint }]}>
      <Text variant="label" color={colors.brassSoft}>
        {PLANET_ABBR[id] ?? id.slice(0, 2)}
      </Text>
    </View>
  );

  const jupiter = transits?.planets.find((p) => p.id === "jupiter");
  const saturn = transits?.planets.find((p) => p.id === "saturn");
  const slowLine = [jupiter, saturn]
    .filter((p): p is TransitPlanet => Boolean(p))
    .map((p) => (p.house != null && !noTime ? tr(`${pName(p.id)} in your ${houseOrdinal(p.house, "en")} house`, `${pName(p.id)} आपके ${houseOrdinal(p.house, "hi")} भाव में`) : tr(`${pName(p.id)} in ${rashiName(p.sign, "en")}`, `${pName(p.id)} ${rashiName(p.sign, "hi")} में`)))
    .join(", ");

  return (
    <Page testID="screen-transits" fallback="/(tabs)/astrology" badge>
      <Text variant="display" accessibilityRole="header" style={{ marginTop: 8 }}>
        {tr("Transits", "गोचर")}
      </Text>
      {people.length > 1 ? (
        <Pressable testID="transits-pick" accessibilityRole="button" accessibilityHint={tr("Choose another chart", "दूसरी कुंडली चुनें")} onPress={() => setPicker(true)} style={styles.over}>
          <Text variant="muted">{[possessive, asOf].filter(Boolean).join(" · ")}</Text>
          <Icon name="chevronDown" size={16} color={colors.textMuted} />
        </Pressable>
      ) : (
        <Text variant="muted" style={{ marginTop: 4 }}>
          {[possessive, asOf].filter(Boolean).join(" · ")}
        </Text>
      )}

      {!transits ? (
        <Card style={{ marginTop: 18 }}>
          <Text variant="title">{tr("Today’s positions aren’t ready", "आज की स्थितियाँ तैयार नहीं हैं")}</Text>
          <Text variant="soft" style={{ marginTop: 6 }}>
            {tr("This chart was cast before transits were added. Opening it once refreshes them.", "यह कुंडली गोचर जुड़ने से पहले बनी थी। इसे एक बार खोलने से वे ताज़ा हो जाते हैं।")}
          </Text>
          <Button variant="secondary" style={{ marginTop: 14 }} label={tr("Try again", "फिर कोशिश करें")} onPress={reload} />
        </Card>
      ) : null}
      {!transits ? <SignChanges list={signChanges} /> : (
        <>
          <SectionHeading title={tr("Closest now", "अभी सबसे निकट")} />
          {closest ? (
            <Card lamp>
              <Text variant="title">{headline(closest)}</Text>
              <Text variant="soft" style={{ marginTop: 6 }}>
                {story(closest)}
              </Text>
              <Button
                testID="transits-reading"
                variant="secondary"
                style={{ marginTop: 14 }}
                label={tr("What it asks of you", "यह आपसे क्या माँगता है")}
                onPress={() => router.push(`/astrology/members/${member.id}/reading`)}
              />
            </Card>
          ) : (
            <Card>
              <Text variant="title">{tr("No close contacts today", "आज कोई निकट संपर्क नहीं")}</Text>
              <Text variant="soft" style={{ marginTop: 6 }}>
                {tr(
                  `No planet is within ${ORB}° of a point in this chart. The slow planets set the tone: ${slowLine}.`,
                  `कोई ग्रह इस कुंडली के किसी बिंदु से ${num(ORB)}° के भीतर नहीं है। धीमे ग्रह स्वर तय करते हैं: ${slowLine}।`
                )}
              </Text>
            </Card>
          )}

          {contacts.length > 0 ? (
            <>
              <SectionHeading title={tr(`Close contacts within ${ORB}°`, `${num(ORB)}° के भीतर निकट संपर्क`)} />
              <Group>
                {contacts.slice(0, 8).map((c, i) => (
                  <View key={`${c.transit.id}-${c.natalId}-${i}`} style={styles.line}>
                    {abbr(c.transit.id)}
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text variant="body">{contactTitle(c)}</Text>
                      <Text variant="muted">
                        {[
                          houseText(c.transit.house),
                          c.transit.retrograde && CLASSICAL.has(c.transit.id) ? tr("retrograde", "वक्री") : null,
                          c.transit.id === "moon" ? tr("passes today", "आज गुज़रता है") : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </Text>
                    </View>
                    <Text variant="muted">{orbText(c.orb)}</Text>
                  </View>
                ))}
              </Group>
            </>
          ) : null}

          <SectionHeading title={tr("All planets now", "अभी सभी ग्रह")} />
          <Group>
            {transits.planets.map((p) => {
              // "Until 3 June 2027": from the sky's next sign change, when it
              // leaves the sign shown here (the snapshot is from today).
              const next = signChanges?.find((g) => g.planet === p.id && g.sign === p.sign);
              const stays = next ? tr(`until ${ingressDate(next.at, "en")}`, `${ingressDate(next.at, "hi")} तक`) : null;
              const sub = [p.retrograde && CLASSICAL.has(p.id) ? tr("Retrograde", "वक्री") : null, stays].filter(Boolean).join(" · ");
              return (
                <View key={p.id} style={styles.line}>
                  {abbr(p.id)}
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text variant="body">
                      {pName(p.id)} · {pos(p)}
                    </Text>
                    {sub ? <Text variant="muted">{sub}</Text> : null}
                  </View>
                  {houseText(p.house) ? <Text variant="muted">{houseText(p.house)}</Text> : null}
                </View>
              );
            })}
          </Group>

          <SignChanges list={signChanges} limit={4} />

          <Note style={{ marginTop: 14 }}>
            {ascSign
              ? tr(
                  `Houses counted from your ${ascSign} ascendant. Positions for ${asOf}, Swiss Ephemeris · Lahiri.`,
                  `भाव आपके ${ascSign} लग्न से गिने गए। ${asOf} की स्थितियाँ, स्विस एफमेरिस · लाहिड़ी।`
                )
              : tr(
                  `Without a birth time, houses aren’t counted. Positions for ${asOf}, Swiss Ephemeris · Lahiri.`,
                  `जन्म समय के बिना भाव नहीं गिने जाते। ${asOf} की स्थितियाँ, स्विस एफमेरिस · लाहिड़ी।`
                )}
          </Note>
          <Group style={{ marginTop: 14 }}>
            <Row icon="chart" testID="transits-ask-madhav" title={tr("Ask Madhav about this chart", "इस कुंडली के बारे में माधव से पूछें")} onPress={askMadhav} />
          </Group>
        </>
      )}

      <Sheet visible={picker} onClose={() => setPicker(false)} title={tr("Read transits over", "किसकी कुंडली पर गोचर")}>
        <Group>
          {people.map((m) => (
            <Row
              key={m.id}
              testID={`transits-member-${m.id}`}
              title={m.name}
              subtitle={relationLabel(m.relationship, lang)}
              trailing={m.id === current.id ? <Icon name="check" size={18} color={colors.brassSoft} /> : undefined}
              chevron={false}
              onPress={() => {
                setPicked(m.id);
                setPicker(false);
              }}
            />
          ))}
        </Group>
      </Sheet>
    </Page>
  );
}

const styles = StyleSheet.create({
  over: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 44, alignSelf: "flex-start" },
  line: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 56 },
  abbr: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
});
