import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Page } from "@/components/Page";
import { Text } from "@/components/Text";
import { Card, Chip, ChipWrap, ErrorState, Group, Note, Row, Skeleton, TextLink } from "@/components/ui";
import { SIGNS } from "@/components/astrology/chartModel";
import { astrologyApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useFocusRefresh } from "@/hooks/useFocusRefresh";
import { useMemberChart } from "@/hooks/useMemberChart";
import { usePanchang } from "@/hooks/usePanchang";
import { useNum, useTr } from "@/hooks/useYou";
import { houseOrdinal, rashiName } from "@/data/jyotishNames";
import { MOON_FROM_MOON, houseFromMoon, moonToday } from "@/data/moonTransit";
import { verseIdFor } from "@/utils/verseRef";
import { wallClock, weekdayDayMonth } from "@/utils/dates";
import type { AstrologyMember } from "@/types";

const SIGN_KEY = "mindkshetra-moon-sign";

/**
 * Daily horoscope by Moon sign (design v3: Horoscope). For everyone: pick a
 * Moon sign (your chart's, when you have one) and read where today's Moon
 * falls from it. The sign comes from today's Panchang; the words are fixed.
 */
export default function HoroscopeScreen() {
  const router = useRouter();
  const tr = useTr();
  const num = useNum();
  const { lang } = useLanguage();
  const { colors } = useTheme();
  const { isSignedIn, isAnonymous } = useAuth();
  const member = isSignedIn && !isAnonymous;
  const { panchang, loading, error, reload } = usePanchang();
  const [people, setPeople] = useState<AstrologyMember[] | null>(null);
  // undefined while the saved choice is read; null when there is none.
  const [stored, setStored] = useState<number | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(SIGN_KEY)
      .then((v) => {
        const n = v == null ? NaN : Number(v);
        if (alive) setStored(Number.isInteger(n) && n >= 0 && n < 12 ? n : null);
      })
      .catch(() => alive && setStored(null));
    return () => {
      alive = false;
    };
  }, []);

  useFocusRefresh(
    `horoscope:${member}`,
    async (alive) => {
      if (!member) return setPeople([]);
      const r = await astrologyApi.members().catch(() => null);
      if (alive()) setPeople(r?.members ?? []);
    },
    { ttlMs: 60_000 }
  );

  const self = people?.find((m) => m.relationship === "self") ?? null;
  const selfChart = useMemberChart(self?.id);
  const chartSign = selfChart.desk?.planets.find((p) => p.id === "moon")?.signIndex ?? null;
  const chosen = stored ?? chartSign ?? null;

  const pick = (i: number) => {
    setStored(i);
    void AsyncStorage.setItem(SIGN_KEY, String(i)).catch(() => undefined);
  };

  const signName = (i: number) => rashiName(SIGNS[i], lang);
  const today = panchang ? moonToday(panchang.nakshatra, panchang.pada) : null;
  const house = today && chosen != null ? houseFromMoon(today.sign, chosen) : null;
  const reading = house ? MOON_FROM_MOON[house - 1] : null;
  const ownChart = () => router.push(self ? `/astrology/members/${self.id}/reading` : "/astrology/members/new");

  const where = (): string => {
    if (!today || !house || !panchang) return "";
    const time = wallClock(panchang.nakshatraEndsAt, lang, panchang.date);
    const sign = signName(today.sign);
    const next = signName(today.next);
    const ord = houseOrdinal(house, lang);
    if (lang === "hi") {
      const place = house === 1 ? "आपकी अपनी राशि में" : `${sign} में, आपकी चन्द्र राशि से ${ord} भाव में`;
      if (today.change === "at" && time) return `चन्द्रमा ${time} तक ${place} है; फिर ${next} में जाएगा।`;
      if (today.change === "before" && time) return `चन्द्रमा ${place} है, और ${time} से पहले ${next} में जाएगा।`;
      return `चन्द्रमा ${place} है।`;
    }
    const place = house === 1 ? "in your own sign" : `in ${sign}, the ${ord} from your Moon sign,`;
    if (today.change === "at" && time) return `The Moon is ${place} until ${time}, then moves into ${next}.`;
    if (today.change === "before" && time) return `The Moon is ${place} and moves into ${next} before ${time}.`;
    return `The Moon is ${place.replace(/,$/, "")}.`;
  };

  const dateLine = [
    panchang ? weekdayDayMonth(panchang.date, lang) : weekdayDayMonth(new Date(), lang),
    tr("by Moon sign", "चन्द्र राशि से"),
  ].join(" · ");

  const ref = reading ? `${reading.verse.chapter}.${reading.verse.verse}` : "";
  const verseId = reading ? verseIdFor(reading.verse) : null;

  return (
    <Page testID="screen-horoscope" title={tr("Daily horoscope", "दैनिक राशिफल")} fallback="/(tabs)/astrology" badge>
      <Text variant="muted" style={{ textAlign: "center", marginTop: 6 }}>
        {dateLine}
      </Text>

      <View accessibilityRole="radiogroup" accessibilityLabel={tr("Moon sign", "चन्द्र राशि")} style={{ marginTop: 16 }}>
        <ChipWrap>
          {SIGNS.map((s, i) => (
            <Chip key={s} size="small" testID={`horoscope-sign-${s}`} label={signName(i)} selected={chosen === i} onPress={() => pick(i)} />
          ))}
        </ChipWrap>
      </View>

      {chosen != null && chartSign === chosen ? (
        <Text variant="muted" style={{ marginTop: 10 }}>
          {tr(`${signName(chosen)} is your Moon sign, from your chart.`, `${signName(chosen)} आपकी चन्द्र राशि है, आपकी कुंडली से।`)}
        </Text>
      ) : chartSign != null ? (
        <TextLink
          style={{ marginTop: 6 }}
          testID="horoscope-use-chart"
          label={tr(`Your chart puts your Moon in ${signName(chartSign)} · use it`, `आपकी कुंडली में चन्द्रमा ${signName(chartSign)} में है · यही चुनें`)}
          onPress={() => pick(chartSign)}
        />
      ) : null}

      {loading || stored === undefined ? (
        <Skeleton lines={5} style={{ marginTop: 18 }} />
      ) : !panchang || !today ? (
        <ErrorState
          title={tr("Today’s sky didn’t load", "आज का आकाश लोड नहीं हुआ")}
          body={
            error
              ? tr("Check your connection and try again.", "कनेक्शन देखें और फिर कोशिश करें।")
              : tr("Today’s Moon couldn’t be read. Try again in a moment.", "आज का चन्द्रमा पढ़ा नहीं जा सका। थोड़ी देर में फिर कोशिश करें।")
          }
          retryLabel={tr("Try again", "फिर कोशिश करें")}
          onRetry={reload}
        />
      ) : chosen == null || !reading ? (
        <Card style={{ marginTop: 18 }}>
          <Text variant="title">{tr("Choose your Moon sign", "अपनी चन्द्र राशि चुनें")}</Text>
          <Text variant="soft" style={{ marginTop: 6 }}>
            {tr(
              "Your Moon sign is the sign the Moon was in when you were born. Pick it above to read today. If you don’t know it, your chart will tell you.",
              "चन्द्र राशि वह राशि है जिसमें आपके जन्म के समय चन्द्रमा था। आज का पठन पढ़ने के लिए ऊपर चुनें। यदि आप नहीं जानते, आपकी कुंडली बता देगी।"
            )}
          </Text>
          <TextLink style={{ marginTop: 6 }} label={tr("Cast your chart", "अपनी कुंडली बनाएँ")} onPress={() => router.push("/astrology/members/new")} />
        </Card>
      ) : (
        <Card lamp style={{ marginTop: 18 }}>
          <Text variant="label" color={colors.brassSoft}>
            {tr(`Today, for Moon in ${signName(chosen)}`, `आज, चन्द्र राशि ${signName(chosen)} के लिए`)}
          </Text>
          <Text variant="title" accessibilityRole="header" style={{ marginTop: 8 }}>
            {tr(reading.head[0], reading.head[1])}
          </Text>
          <Text variant="soft" style={{ marginTop: 8 }}>
            {`${where()} ${tr(reading.body[0], reading.body[1])}`}
          </Text>
          <View style={[styles.action, { backgroundColor: colors.tealTint }]}>
            <Text variant="label" color={colors.tealGlow}>
              {tr("One small action today", "आज एक छोटा कदम")}
            </Text>
            <Text variant="body" style={{ marginTop: 4 }}>
              {tr(reading.action[0], reading.action[1])}
            </Text>
          </View>
          {verseId != null ? (
            <TextLink
              style={{ marginTop: 8 }}
              testID="horoscope-verse"
              label={tr(`Gita ${ref} · ${reading.verseLabel[0]}`, `गीता ${num(ref)} · ${reading.verseLabel[1]}`)}
              onPress={() => router.push(`/sloka/${verseId}`)}
            />
          ) : null}
        </Card>
      )}

      <Group style={{ marginTop: 16 }}>
        <Row
          icon="chart"
          testID="horoscope-own-chart"
          title={tr("Read your own chart instead", "इसके बजाय अपनी कुंडली पढ़ें")}
          subtitle={tr("A sign reading is broad; your chart is personal", "राशि का पठन व्यापक है; आपकी कुंडली व्यक्तिगत है")}
          onPress={ownChart}
        />
      </Group>

      <Note center style={{ marginTop: 16 }}>
        {tr(
          "Informational only, never medical, legal or financial advice. Swiss Ephemeris · Lahiri.",
          "केवल जानकारी के लिए, कभी चिकित्सा, क़ानूनी या आर्थिक सलाह नहीं। स्विस एफमेरिस · लाहिड़ी।"
        )}
      </Note>
    </Page>
  );
}

const styles = StyleSheet.create({
  action: { marginTop: 14, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16 },
});
