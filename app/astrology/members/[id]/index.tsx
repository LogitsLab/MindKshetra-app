import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Page } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { ConfirmSheet, Sheet } from "@/components/Sheet";
import { Banner, ErrorState, Group, IconButton, Note, Row, SectionHeading, Skeleton } from "@/components/ui";
import { ChartFace, ChartStylePicker, useChartStyle } from "@/components/astrology/ChartFace";
import { PLANET_ABBR, planetLabel, type DeskPlanet } from "@/components/astrology/chartModel";
import { astrologyApi } from "@/api/endpoints";
import { useLanguage } from "@/context/LanguageContext";
import { useMadhav } from "@/context/MadhavContext";
import { useTheme } from "@/context/ThemeContext";
import { forgetMemberChart, useMemberChart } from "@/hooks/useMemberChart";
import { useNum, useTr } from "@/hooks/useYou";
import { degLabel, nakshatraName, rashiName, relationLabel } from "@/data/jyotishNames";
import { images } from "@/theme/assets";
import { dayShort } from "@/utils/dates";
import type { ChartOverview } from "@/types/astrology";

/**
 * A saved chart (design v3: Chart, ChartMenu, ChartNoTime, ChartRemove).
 * The wheel in the reader's style, the planets, and the ways to go deeper.
 */
const DIGNITY: Record<string, [string, string]> = {
  exalted: ["Exalted", "उच्च"],
  debilitated: ["Debilitated", "नीच"],
  own: ["Own sign", "स्वराशि"],
  mooltrikona: ["Mooltrikona", "मूलत्रिकोण"],
};

export default function ChartScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const tr = useTr();
  const num = useNum();
  const { lang } = useLanguage();
  const { colors } = useTheme();
  const { askAboutChart } = useMadhav();
  const { member, chart, desk, loading, error, reload } = useMemberChart(typeof id === "string" ? id : undefined);
  const [style, setStyle] = useChartStyle();
  const [menu, setMenu] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removing, setRemoving] = useState(false);

  if (loading) {
    return (
      <Page testID="screen-chart" fallback="/astrology/members">
        <Skeleton lines={6} style={{ marginTop: 24 }} />
      </Page>
    );
  }
  if (error || !member) {
    return (
      <Page testID="screen-chart" fallback="/astrology/members">
        <ErrorState
          title={error === "not-found" ? tr("This chart isn’t here", "यह कुंडली यहाँ नहीं है") : tr("Couldn’t load the chart", "कुंडली लोड नहीं हो सकी")}
          body={
            error === "not-found"
              ? tr("It may have been removed on another device.", "शायद इसे किसी और डिवाइस पर हटाया गया।")
              : tr("Check your connection and try again.", "कनेक्शन देखें और फिर कोशिश करें।")
          }
          retryLabel={error === "not-found" ? undefined : tr("Try again", "फिर कोशिश करें")}
          onRetry={error === "not-found" ? undefined : reload}
        />
      </Page>
    );
  }

  const noTime = Boolean(member.tobUnknown || desk?.tobUnknown);
  const overview = (chart?.overview as ChartOverview | undefined) ?? null;
  const moon = desk?.planets.find((p) => p.id === "moon");
  const sun = desk?.planets.find((p) => p.id === "sun");
  const asc = desk?.ascendant ?? null;
  const yogasPresent = desk?.yogas.filter((y) => y.present).length ?? 0;
  const time = member.tobUnknown
    ? tr("12:00 PM, time not known", "दोपहर १२:००, समय ज्ञात नहीं")
    : member.tob
      ? num(member.tob.slice(0, 5))
      : "";
  const meta = [
    relationLabel(member.relationship, lang),
    member.dob ? dayShort(member.dob, lang) + " " + num(member.dob.slice(0, 4)) : "",
    time,
    member.placeLabel?.split(",")[0] ?? "",
  ]
    .filter(Boolean)
    .join(" · ");
  const period = [overview?.currentMaha?.lord, overview?.currentAntar?.lord, overview?.currentPratyantar?.lord]
    .filter(Boolean)
    .map((l) => planetLabel(l as string, lang))
    .join(" › ");
  const coords =
    member.lat != null && member.lng != null
      ? `${Math.abs(member.lat).toFixed(2)}° ${member.lat >= 0 ? "N" : "S"}, ${Math.abs(member.lng).toFixed(2)}° ${member.lng >= 0 ? "E" : "W"}`
      : "";

  const askMadhav = () => {
    setMenu(false);
    askAboutChart(member.id, undefined, member.name);
    router.push("/madhav");
  };
  const go = (section: string) => router.push(`/astrology/members/${member.id}/${section}`);

  const planetRow = (p: DeskPlanet) => {
    const dignity = desk?.dignities[p.id];
    const dig = dignity && DIGNITY[dignity] ? tr(DIGNITY[dignity][0], DIGNITY[dignity][1]) : null;
    return (
      <View key={p.id} style={styles.planet}>
        <View style={[styles.abbr, { backgroundColor: colors.brassTint }]}>
          <Text variant="label" color={colors.brassSoft}>
            {PLANET_ABBR[p.id] ?? p.id.slice(0, 2)}
          </Text>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="body">
            {planetLabel(p.id, lang)}
            {p.retrograde ? tr(" (retrograde)", " (वक्री)") : ""} · {rashiName(p.sign, lang)} {num(degLabel(p.degreeInSign))}
          </Text>
          <Text variant="muted">
            {[
              p.house != null && !noTime ? tr(`House ${p.house}`, `भाव ${num(p.house)}`) : null,
              `${nakshatraName(p.nakshatra, lang)} ${num(p.pada)}`,
              dig,
            ]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <Page
      testID="screen-chart"
      fallback="/astrology/members"
      actions={<IconButton icon="more" label={tr("Chart options", "कुंडली विकल्प")} onPress={() => setMenu(true)} testID="chart-menu" />}
      footer={<Button testID="chart-read" icon="book" label={tr("Read your chart", "अपनी कुंडली पढ़ें")} onPress={() => go("reading")} />}
    >
      <Text variant="display" accessibilityRole="header" style={{ marginTop: 8 }}>
        {member.name}
      </Text>
      <Text variant="muted" style={{ marginTop: 4 }}>
        {meta}
      </Text>

      {desk?.ephemerisMode && desk.ephemerisMode !== "swiss" ? (
        <View style={{ marginTop: 14 }}>
          <Banner
            danger
            icon="alert"
            text={tr(
              "The precise ephemeris didn’t answer, so positions may be off. We’ll show the checked chart as soon as it does.",
              "सटीक एफमेरिस ने उत्तर नहीं दिया, इसलिए स्थितियाँ थोड़ी अलग हो सकती हैं। जाँची हुई कुंडली मिलते ही दिखाएँगे।"
            )}
            action={tr("Try again", "फिर कोशिश करें")}
            onAction={reload}
          />
        </View>
      ) : null}

      {noTime ? (
        <Note icon="clock">
          {tr(
            "Cast for 12:00 PM (noon) because the birth time isn’t known. The ascendant and houses are approximate.",
            "जन्म समय ज्ञात नहीं, इसलिए कुंडली दोपहर १२:०० के लिए बनी है। लग्न और भाव अनुमानित हैं।"
          )}
        </Note>
      ) : null}

      {desk ? (
        <>
          <ChartStylePicker style={style} onChange={setStyle} />
          <View style={{ marginTop: 14 }}>
            <ChartFace desk={desk} style={style} legend={noTime ? tr("Chart at noon · approximate", "दोपहर की कुंडली · अनुमानित") : undefined} />
          </View>
          <View style={styles.facts}>
            <Fact
              label={tr("Ascendant", "लग्न")}
              value={asc ? rashiName(asc.sign, lang) : "—"}
              line={asc ? (noTime ? tr("approximate", "अनुमानित") : num(degLabel(asc.degreeInSign))) : ""}
            />
            <Fact
              label={tr("Moon", "चन्द्र")}
              value={moon ? rashiName(moon.sign, lang) : "—"}
              line={moon ? `${nakshatraName(moon.nakshatra, lang)} ${num(moon.pada)}` : ""}
            />
            <Fact label={tr("Sun", "सूर्य")} value={sun ? rashiName(sun.sign, lang) : "—"} line={sun ? num(degLabel(sun.degreeInSign)) : ""} />
          </View>

          {noTime ? (
            <>
              <SectionHeading title={tr("Birth time matters for accuracy", "सटीकता के लिए जन्म समय ज़रूरी है")} />
              <Text variant="soft">
                {tr(
                  "The ascendant and houses can change every two hours, so readings that depend on them are marked approximate until you add the time. Even “morning” or “evening” helps.",
                  "लग्न और भाव हर दो घंटे में बदल सकते हैं, इसलिए उन पर निर्भर पठन समय जुड़ने तक अनुमानित रहते हैं। “सुबह” या “शाम” भी काम आता है।"
                )}
              </Text>
              <Button
                variant="secondary"
                style={{ marginTop: 14 }}
                label={tr("Add the birth time", "जन्म समय जोड़ें")}
                onPress={() => router.push({ pathname: "/astrology/members/new", params: { edit: member.id } })}
              />
            </>
          ) : null}

          <SectionHeading title={tr("Planets", "ग्रह")} />
          <View style={[styles.planets, { borderColor: colors.line, backgroundColor: colors.surface }]}>
            {desk.planets.map(planetRow)}
          </View>
        </>
      ) : (
        <Note icon="alert">{tr("The chart couldn’t be drawn just now.", "अभी कुंडली नहीं बन सकी।")}</Note>
      )}

      <SectionHeading title={tr("Go deeper", "और गहराई में")} />
      <Group>
        <Row
          icon="compass"
          title={tr("Houses", "भाव")}
          subtitle={noTime ? tr("Approximate until the time is added", "समय जुड़ने तक अनुमानित") : tr("Twelve areas of life, their lords and strength", "जीवन के बारह क्षेत्र, उनके स्वामी और बल")}
          testID="chart-houses"
          onPress={() => go("houses")}
        />
        <Row
          icon="clock"
          title={tr("Periods", "दशा")}
          subtitle={period ? tr(`${period}, now`, `${period}, अभी`) : tr("The dasha clock", "दशा का क्रम")}
          testID="chart-periods"
          onPress={() => go("periods")}
        />
        <Row
          icon="star"
          title={tr("Yogas", "योग")}
          subtitle={tr(`${yogasPresent} present`, `${num(yogasPresent)} उपस्थित`)}
          testID="chart-yogas"
          onPress={() => go("yogas")}
        />
        <Row
          icon="chart"
          title={tr("Divisional charts", "वर्ग कुंडलियाँ")}
          subtitle={tr("Navamsa D9, Dashamsa D10 and more", "नवांश D9, दशांश D10 और अन्य")}
          testID="chart-vargas"
          onPress={() => go("vargas")}
        />
        <Row
          icon="timer"
          title={tr("Timing factors", "समय के कारक")}
          subtitle={tr("KP cusps with star and sub lords", "KP भाव-संधि, नक्षत्र और उप-स्वामी")}
          testID="chart-timing"
          onPress={() => go("timing")}
        />
        <Row
          icon="leaf"
          title={tr("Cultural remedies", "पारंपरिक उपाय")}
          subtitle={tr("Educational notes, not prescriptions", "शैक्षिक टिप्पणियाँ, नुस्ख़े नहीं")}
          testID="chart-remedies"
          onPress={() => go("remedies")}
        />
        <Row
          thumb={images.madhavPortrait}
          title={tr("Ask Madhav about this chart", "इस कुंडली के बारे में माधव से पूछें")}
          subtitle={tr("Answers from your placements and running period", "आपकी ग्रह-स्थिति और चल रही दशा से उत्तर")}
          testID="chart-ask-madhav"
          onPress={askMadhav}
        />
      </Group>
      <Text variant="muted" style={{ marginTop: 16, textAlign: "center" }}>
        {["Swiss Ephemeris · Lahiri", coords, member.ianaTz].filter(Boolean).join(" · ")}
      </Text>

      <Sheet visible={menu} onClose={() => setMenu(false)} title={member.name}>
        <Group>
          <Row
            icon="edit"
            title={tr("Edit birth details", "जन्म विवरण बदलें")}
            subtitle={tr("The reading is prepared again after a change", "बदलाव के बाद पठन फिर से तैयार होता है")}
            onPress={() => {
              setMenu(false);
              router.push({ pathname: "/astrology/members/new", params: { edit: member.id } });
            }}
          />
          <Row thumb={images.madhavPortrait} title={tr("Ask Madhav about this chart", "इस कुंडली के बारे में माधव से पूछें")} onPress={askMadhav} />
          <Row
            icon="trash"
            danger
            title={tr("Remove this chart", "यह कुंडली हटाएँ")}
            chevron={false}
            onPress={() => {
              setMenu(false);
              setRemoveOpen(true);
            }}
          />
        </Group>
      </Sheet>
      <ConfirmSheet
        visible={removeOpen}
        onClose={() => setRemoveOpen(false)}
        title={tr(`Remove ${member.name}’s chart?`, `${member.name} की कुंडली हटाएँ?`)}
        body={tr(
          "This cannot be undone. Matches that use this chart are removed too.",
          "यह वापस नहीं होगा। इस कुंडली वाले मिलान भी हट जाएँगे।"
        )}
        confirm={{
          label: tr("Remove chart", "कुंडली हटाएँ"),
          danger: true,
          loading: removing,
          onPress: () => {
            setRemoving(true);
            void astrologyApi
              .deleteMember(member.id)
              .then(() => {
                forgetMemberChart(member.id);
                setRemoveOpen(false);
                router.replace("/astrology/members");
              })
              .catch(() => setRemoving(false));
          },
        }}
        cancelLabel={tr("Keep it", "रहने दें")}
      />
    </Page>
  );
}

function Fact({ label, value, line }: { label: string; value: string; line: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.fact, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <Text variant="muted">{label}</Text>
      <Text variant="title">{value}</Text>
      {line ? <Text variant="muted">{line}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  facts: { flexDirection: "row", gap: 8, marginTop: 16 },
  fact: { flex: 1, borderWidth: 1, borderRadius: 16, padding: 12, gap: 2 },
  planets: { borderWidth: 1, borderRadius: 20, paddingVertical: 6 },
  planet: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  abbr: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
});

