import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { TabPage } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Card, Group, Note, PaintingCard, Row, SectionHeading } from "@/components/ui";
import { PressurePracticeCard } from "@/components/astrology/PressurePracticeCard";
import { planetLabel } from "@/components/astrology/chartModel";
import { astrologyApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useFocusRefresh } from "@/hooks/useFocusRefresh";
import { useMemberChart } from "@/hooks/useMemberChart";
import { usePanchang } from "@/hooks/usePanchang";
import { useNum, useTr } from "@/hooks/useYou";
import { nakshatraName, rashiName } from "@/data/jyotishNames";
import { images } from "@/theme/assets";
import type { AstrologyMember } from "@/types";
import type { ChartOverview } from "@/types/astrology";

/**
 * Jyotish (design v3: JyotishStart, Jyotish, AstroDown). A birth moment, read
 * with care: today for you, your chart, and what is for everyone. When the
 * ephemeris check fails, positions are not shown at all.
 */
export default function JyotishTab() {
  const router = useRouter();
  const tr = useTr();
  const num = useNum();
  const { lang } = useLanguage();
  const { colors } = useTheme();
  const { isSignedIn, isAnonymous } = useAuth();
  const member = isSignedIn && !isAnonymous;
  const { panchang } = usePanchang();
  const [people, setPeople] = useState<AstrologyMember[] | null>(null);
  const [down, setDown] = useState(false);
  const [checking, setChecking] = useState(false);

  const check = async (alive: () => boolean = () => true) => {
    setChecking(true);
    const health = await astrologyApi.health().catch(() => null);
    if (!alive()) return;
    // The Moshier fallback is a fault, not a feature: show nothing that could be wrong.
    setDown(!health || !health.ok || (health.ephemeris?.mode != null && health.ephemeris.mode !== "swiss"));
    setChecking(false);
    if (member) {
      const r = await astrologyApi.members().catch(() => null);
      if (alive()) setPeople(r?.members ?? []);
    } else {
      setPeople([]);
    }
  };
  useFocusRefresh(`jyotish:${member}`, (alive) => check(alive), { ttlMs: 30_000 });

  const self = people?.find((m) => m.relationship === "self") ?? people?.[0] ?? null;
  const selfChart = useMemberChart(self?.id);
  const overview = (selfChart.chart?.overview as ChartOverview | undefined) ?? null;
  const moon = selfChart.desk?.planets.find((p) => p.id === "moon");
  const asc = selfChart.desk?.ascendant;

  const sky = panchang
    ? [panchang.tithi, nakshatraName(panchang.nakshatra, lang)].filter(Boolean).join(" · ")
    : tr("Today’s panchang", "आज का पंचांग");

  const everyone = (
    <>
      <SectionHeading title={tr("For everyone", "सबके लिए")} />
      <Group>
        <Row icon="calendar" title={tr("Panchang", "पंचांग")} subtitle={tr("Tithi, nakshatra, times of day", "तिथि, नक्षत्र, दिन के समय")} testID="jyotish-panchang" onPress={() => router.push("/panchang")} />
        <Row icon="clock" title={tr("Muhurat", "मुहूर्त")} subtitle={tr("Good and difficult windows today", "आज के शुभ और कठिन समय")} testID="jyotish-muhurat" onPress={() => router.push("/astrology/muhurat")} />
        <Row icon="moonStar" title={tr("Transits", "गोचर")} subtitle={tr("Where the planets are now", "अभी ग्रह कहाँ हैं")} testID="jyotish-transits" onPress={() => router.push("/astrology/transits")} />
        <Row icon="sun" title={tr("Daily horoscope", "दैनिक राशिफल")} subtitle={tr("By Moon sign, for everyone", "चन्द्र राशि से, सबके लिए")} testID="jyotish-horoscope" onPress={() => router.push("/astrology/horoscope")} />
        <Row
          icon="people"
          title={tr("Kundli Milan", "कुंडली मिलान")}
          subtitle={(people?.length ?? 0) >= 2 ? tr("A gentle count between two charts", "दो कुंडलियों का सौम्य मिलान") : tr("Needs two saved charts", "दो सहेजी कुंडलियाँ चाहिए")}
          testID="jyotish-milan"
          onPress={() => router.push("/astrology/milan")}
        />
      </Group>
    </>
  );

  const note = (
    <Note center style={{ marginTop: 20 }}>
      {tr(
        "Informational only, never medical, legal or financial advice. Swiss Ephemeris, Lahiri ayanamsa.",
        "केवल जानकारी के लिए, कभी चिकित्सा, क़ानूनी या आर्थिक सलाह नहीं। स्विस एफमेरिस, लाहिड़ी अयनांश।"
      )}
    </Note>
  );

  if (down) {
    return (
      <TabPage testID="screen-jyotish-down" title={tr("Jyotish", "ज्योतिष")} subtitle={tr("A birth moment, read with care.", "जन्म का क्षण, सावधानी से पढ़ा गया।")}>
        <Card style={{ marginTop: 18 }}>
          <Icon name="alert" size={24} color={colors.brassSoft} />
          <Text variant="title" style={{ marginTop: 8 }}>
            {tr("Charts are paused for a moment", "कुंडलियाँ कुछ क्षण के लिए रुकी हैं")}
          </Text>
          <Text variant="soft" style={{ marginTop: 6 }}>
            {tr(
              "Our ephemeris check did not pass, so we are not showing positions that could be wrong. Your saved charts are safe. This usually clears within minutes.",
              "हमारी एफमेरिस जाँच सफल नहीं हुई, इसलिए हम ऐसी स्थितियाँ नहीं दिखा रहे जो ग़लत हो सकती हैं। आपकी सहेजी कुंडलियाँ सुरक्षित हैं। यह प्रायः कुछ मिनटों में ठीक हो जाता है।"
            )}
          </Text>
          <Button variant="secondary" style={{ marginTop: 16 }} label={tr("Try again", "फिर कोशिश करें")} loading={checking} onPress={() => void check()} />
        </Card>
        <Group style={{ marginTop: 14 }}>
          <Row icon="book" title={tr("Read today’s verse", "आज का श्लोक पढ़ें")} onPress={() => router.push("/verse-of-the-day")} />
        </Group>
        <Note center style={{ marginTop: 20 }}>
          {tr("Every chart is checked against Swiss Ephemeris before it is shown.", "हर कुंडली दिखाने से पहले स्विस एफमेरिस से जाँची जाती है।")}
        </Note>
      </TabPage>
    );
  }

  return (
    <TabPage testID="screen-astrology" title={tr("Jyotish", "ज्योतिष")} subtitle={tr("A birth moment, read with care.", "जन्म का क्षण, सावधानी से पढ़ा गया।")}>
      <Pressable
        testID="jyotish-sky"
        accessibilityRole="button"
        onPress={() => router.push("/panchang")}
        style={({ pressed }) => [styles.sky, { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.85 : 1 }]}
      >
        <Icon name="moonStar" size={18} color={colors.brassSoft} />
        <Text variant="body" style={{ flex: 1 }} numberOfLines={1}>
          {sky}
        </Text>
        <Icon name="chevronRight" size={16} color={colors.textMuted} />
      </Pressable>

      {self ? (
        <>
          <PressurePracticeCard
            memberId={self.id}
            name={self.name}
            variant="today"
            onOpenReading={() => router.push(`/astrology/members/${self.id}/reading`)}
          />
          <Pressable
            testID="jyotish-your-chart"
            accessibilityRole="button"
            onPress={() => router.push(`/astrology/members/${self.id}`)}
            style={({ pressed }) => [styles.chartCard, { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.88 : 1 }]}
          >
            <View style={[styles.chartMark, { backgroundColor: colors.brassTint }]}>
              <Icon name="chart" size={22} color={colors.brassSoft} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text variant="label" color={colors.brassSoft}>
                {tr("Your chart", "आपकी कुंडली")}
              </Text>
              <Text variant="body" numberOfLines={1}>
                {asc || moon
                  ? [
                      asc ? tr(`${rashiName(asc.sign, "en")} lagna`, `${rashiName(asc.sign, "hi")} लग्न`) : null,
                      moon ? tr(`Moon in ${rashiName(moon.sign, "en")}`, `चन्द्र ${rashiName(moon.sign, "hi")} में`) : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : self.name}
              </Text>
              {overview?.currentMaha?.lord ? (
                <Text variant="muted" numberOfLines={1}>
                  {tr(
                    `${planetLabel(overview.currentMaha.lord, "en")}${overview.currentAntar?.lord ? ` › ${planetLabel(overview.currentAntar.lord, "en")}` : ""} period${overview.currentAntar?.end ? `, until ${new Date(overview.currentAntar.end).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}` : ""}`,
                    `${planetLabel(overview.currentMaha.lord, "hi")}${overview.currentAntar?.lord ? ` › ${planetLabel(overview.currentAntar.lord, "hi")}` : ""} दशा${overview.currentAntar?.end ? `, ${num(new Date(overview.currentAntar.end).getFullYear())} तक` : ""}`
                  )}
                </Text>
              ) : null}
            </View>
            <Icon name="chevronRight" size={18} color={colors.textMuted} />
          </Pressable>
        </>
      ) : people != null ? (
        <PaintingCard image={images.pathAstrology} height={420} focus={[0.28, 0.4]} style={{ marginTop: 16 }} testID="jyotish-start">
          <Text variant="label" color={colors.onPaintingBrass}>
            {tr("Begin with a birth moment", "जन्म के क्षण से आरंभ करें")}
          </Text>
          <Text variant="title" color={colors.onMedia} style={{ marginTop: 4 }}>
            {tr("Your birth chart", "आपकी जन्म कुंडली")}
          </Text>
          <Text variant="soft" color={colors.onMediaMuted} style={{ marginTop: 6 }}>
            {tr(
              "Add a birth date, time and place once. Your chart, your running period and a short daily reading follow, each ending in a verse.",
              "एक बार जन्म तिथि, समय और स्थान जोड़ें। आपकी कुंडली, चल रही दशा और छोटा दैनिक पठन साथ आएँगे, हर एक श्लोक पर पूरा होगा।"
            )}
          </Text>
          <Button testID="jyotish-add-birth" style={{ marginTop: 16 }} label={tr("Add birth details", "जन्म विवरण जोड़ें")} onPress={() => router.push("/astrology/members/new")} />
          <Button variant="text" onMedia label={tr("Just look, without saving", "बिना सहेजे देखें")} onPress={() => router.push("/astrology/incognito")} />
        </PaintingCard>
      ) : null}

      {everyone}

      {self ? (
        <>
          <SectionHeading title={tr("Charts", "कुंडलियाँ")} />
          <Group>
            <Row
              icon="people"
              title={tr("Saved charts", "सहेजी कुंडलियाँ")}
              subtitle={(people ?? []).slice(0, 3).map((p) => p.name).join(", ")}
              testID="jyotish-people"
              onPress={() => router.push("/astrology/members")}
            />
            <Row
              icon="eyeOff"
              title={tr("Just look, without saving", "बिना सहेजे देखें")}
              subtitle={tr("Nothing is kept after this session", "इस सत्र के बाद कुछ नहीं रखा जाता")}
              testID="jyotish-incognito"
              onPress={() => router.push("/astrology/incognito")}
            />
          </Group>
        </>
      ) : null}
      {note}
    </TabPage>
  );
}

const styles = StyleSheet.create({
  sky: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 16, minHeight: 52, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1 },
  chartCard: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 12, padding: 14, borderRadius: 20, borderWidth: 1 },
  chartMark: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
});
