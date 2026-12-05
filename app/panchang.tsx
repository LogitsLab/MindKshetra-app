import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Svg, { Circle, Path } from "react-native-svg";
import { Page } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Card, ErrorState, Group, IconButton, Note, Row, SectionHeading, Skeleton } from "@/components/ui";
import { SIGNS } from "@/components/astrology/chartModel";
import { panchangApi } from "@/api/endpoints";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useFocusRefresh } from "@/hooks/useFocusRefresh";
import { usePanchang } from "@/hooks/usePanchang";
import { isDefaultCity, usePanchangCity } from "@/hooks/usePanchangCity";
import { useVotd } from "@/hooks/useVotd";
import { useNum, useTr } from "@/hooks/useYou";
import { nakshatraByIndex, nakshatraIndex, nakshatraName, rashiName } from "@/data/jyotishNames";
import { moonToday } from "@/data/moonTransit";
import { loreForPanchang, pickBlurb } from "@/data/panchangLore";
import {
  clockOfMinutes,
  dayWindows,
  ekadashiName,
  karanaLabel,
  nextKarana,
  nextYogaLabel,
  observanceLabel,
  rituLabel,
  tithiLabel,
  vaarLabel,
  wallMinutes,
  yogaLabel,
  type DayWindow,
} from "@/data/panchangNames";
import { wallClock, weekdayDayMonth } from "@/utils/dates";
import type { PanchangDay } from "@/types";

/**
 * Panchang for a day (design v3: Panchang). The five limbs at the city's
 * sunrise, the Moon and Sun, the classical windows of the day worked out from
 * that sunrise and sunset, why today's verse was chosen, and what is coming.
 */
type Upcoming = { date: string; label: string };

function cityNow(tz: string | undefined): number | null {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
    const h = Number(parts.find((p) => p.type === "hour")?.value);
    const m = Number(parts.find((p) => p.type === "minute")?.value);
    return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
  } catch {
    return null;
  }
}

function SunPath({ sunrise, sunset, now, label }: { sunrise: number; sunset: number; now: number | null; label: string | null }) {
  const { colors } = useTheme();
  const [w, setW] = useState(0);
  const h = 96;
  const t = now == null ? null : (now - sunrise) / (sunset - sunrise);
  // The arc peaks about a third of the way down, leaving room for "Now" above it.
  const p0 = { x: 8, y: h - 8 };
  const p1 = { x: w / 2, y: -20 };
  const p2 = { x: w - 8, y: h - 8 };
  const at = (s: number) => ({
    x: (1 - s) ** 2 * p0.x + 2 * (1 - s) * s * p1.x + s ** 2 * p2.x,
    y: (1 - s) ** 2 * p0.y + 2 * (1 - s) * s * p1.y + s ** 2 * p2.y,
  });
  const dot = t != null && t >= 0 && t <= 1 ? at(t) : null;
  return (
    <View style={{ height: h }} onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible={false} importantForAccessibility="no-hide-descendants">
      {w > 0 ? (
        <Svg width={w} height={h}>
          <Path d={`M ${p0.x} ${p0.y} Q ${p1.x} ${p1.y} ${p2.x} ${p2.y}`} stroke={colors.line} strokeWidth={1.5} strokeDasharray="4 5" fill="none" />
          {dot ? <Circle cx={dot.x} cy={dot.y} r={6} fill={colors.brass} /> : null}
        </Svg>
      ) : null}
      {dot && label ? (
        <Text variant="muted" color={colors.textSoft} style={[styles.nowLabel, { left: Math.min(Math.max(dot.x - 40, 0), w - 80), top: Math.max(dot.y - 30, 0) }]}>
          {label}
        </Text>
      ) : null}
    </View>
  );
}

export default function PanchangScreen() {
  const router = useRouter();
  const tr = useTr();
  const num = useNum();
  const { lang } = useLanguage();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ date?: string }>();
  const { city, isDefault } = usePanchangCity();
  const todays = usePanchang();
  // Another day, opened from the month: fetched on its own, never cached as today.
  const wanted = typeof params.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : null;
  const otherDay = Boolean(wanted && todays.panchang && wanted !== todays.panchang.date);
  const [other, setOther] = useState<PanchangDay | null>(null);
  const [otherFailed, setOtherFailed] = useState(false);
  const [otherKey, setOtherKey] = useState(0);
  const { votd, nakshatra: votdNakshatra } = useVotd();
  const [upcoming, setUpcoming] = useState<Upcoming[] | null>(null);

  const cityName = lang === "hi" ? (city.nameHi ?? city.name) : city.name;
  const at = isDefaultCity(city) ? null : city;

  useFocusRefresh(
    `panchang-day:${wanted}:${city.lat.toFixed(2)},${city.lng.toFixed(2)}:${otherKey}`,
    async (alive) => {
      if (!wanted) return;
      setOtherFailed(false);
      const r = await panchangApi.day(wanted, at).catch(() => null);
      if (!alive()) return;
      setOther(r);
      setOtherFailed(!r);
    },
    { enabled: otherDay }
  );
  const panchang = otherDay ? other : todays.panchang;
  const loading = otherDay ? !other && !otherFailed : todays.loading;
  const error = otherDay ? (otherFailed ? "failed" : null) : todays.error;
  const reload = otherDay ? () => setOtherKey((k) => k + 1) : todays.reload;

  // What's coming: this month's observances, and next month's when few remain.
  useFocusRefresh(
    `panchang-upcoming:${city.lat.toFixed(2)},${city.lng.toFixed(2)}:${panchang?.date ?? ""}:${lang}`,
    async (alive) => {
      if (!panchang) return;
      const today = panchang.date;
      const month = today.slice(0, 7);
      const [y, m] = month.split("-").map(Number);
      const nextMonth = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
      const collect = (cal: Awaited<ReturnType<typeof panchangApi.calendar>> | null) => {
        if (!cal) return [] as Upcoming[];
        const tithiOf = new Map(cal.days.map((d) => [d.date, d.tithiIndex ?? null]));
        const byDate = new Map<string, string[]>();
        for (const o of cal.observances ?? []) {
          if (o.date <= today) continue;
          const label = observanceLabel(o, tithiOf.get(o.date) ?? null, lang);
          if (!label) continue;
          const list = byDate.get(o.date) ?? [];
          // A festival leads its day ("Gita Jayanti · Shukla Ekadashi").
          if (o.kind === "festival") list.unshift(label);
          else list.push(label);
          byDate.set(o.date, list);
        }
        return [...byDate.entries()].map(([date, labels]) => ({ date, label: labels.join(" · ") }));
      };
      const first = collect(await panchangApi.calendar(month, at).catch(() => null));
      let all = first;
      if (first.length < 4) all = [...first, ...collect(await panchangApi.calendar(nextMonth, at).catch(() => null))];
      if (alive()) setUpcoming(all.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4));
    },
    { ttlMs: 6 * 3600_000, enabled: Boolean(panchang) }
  );

  const calendarAction = (
    <IconButton icon="calendar" label={tr("Month calendar", "महीने का कैलेंडर")} testID="panchang-month" onPress={() => router.push("/panchang-calendar")} />
  );

  if (loading) {
    return (
      <Page testID="screen-panchang" title={tr("Panchang", "पंचांग")} actions={calendarAction}>
        <Skeleton lines={8} style={{ marginTop: 20 }} />
      </Page>
    );
  }
  if (error && !panchang) {
    return (
      <Page testID="screen-panchang" title={tr("Panchang", "पंचांग")} actions={calendarAction}>
        <ErrorState
          title={tr("Today’s panchang didn’t load", "आज का पंचांग लोड नहीं हुआ")}
          body={tr("Check your connection and try again.", "कनेक्शन देखें और फिर कोशिश करें।")}
          retryLabel={tr("Try again", "फिर कोशिश करें")}
          onRetry={reload}
        />
      </Page>
    );
  }
  if (!panchang) return null;

  const p = panchang;
  const weekday = new Date(`${p.date}T12:00:00Z`).getUTCDay();
  const dateLine = (() => {
    const d = new Date(`${p.date}T12:00:00`);
    try {
      return num(d.toLocaleDateString(lang === "hi" ? "hi-IN" : "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
    } catch {
      return weekdayDayMonth(p.date, lang);
    }
  })();
  const until = (iso: string | null) => {
    const c = wallClock(iso, lang, p.date);
    return c ? tr(`until ${c}`, `${c} तक`) : undefined;
  };

  const moonSign =
    p.moonLongitude != null ? Math.floor((((p.moonLongitude % 360) + 360) % 360) / 30) : (moonToday(p.nakshatra, p.pada)?.sign ?? null);
  const sunSign = p.sunLongitude != null ? Math.floor((((p.sunLongitude % 360) + 360) % 360) / 30) : null;
  const ritu = rituLabel(p.sunLongitude, lang);
  // "Margashirsha · Hemanta ritu · Vikram Samvat 2083"; month and samvat come
  // from newer servers only.
  const monthLine = [
    p.masa ? (lang === "hi" ? p.masa.nameHi : p.masa.nameEn) : null,
    ritu,
    p.samvat ? tr(`Vikram Samvat ${p.samvat.vikram}`, `विक्रम संवत ${num(p.samvat.vikram)}`) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const ekadashi = ekadashiName(p, lang);
  // Kept today though the sunrise tithi is Dashami: it begins and ends before
  // tomorrow's sunrise.
  const ekadashiWhole = Boolean(p.ekadashi && !p.isEkadashi);
  const nak = nakshatraIndex(p.nakshatra);
  const nextNak = nak != null ? nakshatraByIndex(nak + 1, lang) : null;
  const karanaNext = nextKarana(p.tithiIndex, p.karana, lang);
  const yogaNext = nextYogaLabel(p.yoga, lang);

  const rise = wallMinutes(p.sunrise);
  const set = wallMinutes(p.sunset);
  // Present only on newer servers; null means no moonrise (or moonset) today.
  const hasMoonTimes = p.moonrise !== undefined || p.moonset !== undefined;
  const moonrise = wallMinutes(p.moonrise);
  const moonset = wallMinutes(p.moonset);
  const now = cityNow(p.ianaTz);
  const isToday = (() => {
    try {
      return new Intl.DateTimeFormat("en-CA", { timeZone: p.ianaTz }).format(new Date()) === p.date;
    } catch {
      return true;
    }
  })();
  const windows: DayWindow[] = rise != null && set != null ? dayWindows(rise, set, weekday) : [];
  const windowText: Record<DayWindow["id"], [string, string, string | null, string | null]> = {
    brahma: ["Brahma muhurat", "ब्रह्म मुहूर्त", "Before dawn, for practice", "भोर से पहले, साधना के लिए"],
    abhijit: ["Abhijit", "अभिजित", "Midday, broadly good", "मध्याह्न, सामान्यतः शुभ"],
    rahu: ["Rahu kaal", "राहु काल", "Traditionally avoided for beginnings", "परंपरा से नए आरंभ के लिए टाला जाता है"],
    yamaganda: ["Yamaganda", "यमगण्ड", null, null],
    gulika: ["Gulika", "गुलिक", null, null],
  };
  const span = (w: DayWindow) => num(`${clockOfMinutes(w.start)}–${clockOfMinutes(w.end)}`);

  const lore = loreForPanchang(p);
  const festival = p.festivals?.[0];
  const festivalStory = festival ? (lang === "hi" ? festival.storyHi : festival.storyEn) : null;
  const ref = votd ? `${votd.chapter}.${votd.verse_number}` : null;
  const votdNak = votdNakshatra ? nakshatraName(votdNakshatra, lang) : null;
  const nakUntil = votdNakshatra && votdNakshatra === p.nakshatra ? wallClock(p.nakshatraEndsAt, lang, p.date) : null;
  const why = [
    votdNak
      ? nakUntil
        ? tr(`The Moon is in ${votdNak} until ${nakUntil}.`, `चन्द्रमा ${nakUntil} तक ${votdNak} में है।`)
        : tr(`The Moon is in ${votdNak} today.`, `आज चन्द्रमा ${votdNak} में है।`)
      : null,
    pickBlurb(votdNakshatra ? lore.nakshatra : (lore.special ?? lore.tithi), lang),
    ref ? tr(`So today’s verse is Gita ${ref}.`, `इसलिए आज का श्लोक गीता ${num(ref)} है।`) : null,
  ]
    .filter(Boolean)
    .join(" ");

  const limb = (value: string, label: string, right?: string) => (
    <View key={label} style={styles.limb}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="body">{value}</Text>
        <Text variant="muted">{label}</Text>
      </View>
      {right ? <Text variant="muted">{right}</Text> : null}
    </View>
  );

  return (
    <Page testID="screen-panchang" title={tr("Panchang", "पंचांग")} actions={calendarAction} badge>
      <Text variant="muted" style={{ marginTop: 8 }}>
        {dateLine}
      </Text>
      <Text variant="display" accessibilityRole="header" style={{ marginTop: 4 }}>
        {tithiLabel(p.tithiIndex, lang)}
      </Text>
      {monthLine ? (
        <Text variant="muted" style={{ marginTop: 4 }}>
          {monthLine}
        </Text>
      ) : null}

      <Pressable
        testID="panchang-change-city"
        accessibilityRole="button"
        accessibilityLabel={tr(`Panchang city, ${city.name}. Change`, `पंचांग शहर, ${cityName}। बदलें`)}
        onPress={() => router.push("/panchang-city")}
        style={({ pressed }) => [styles.city, { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.85 : 1 }]}
      >
        <Text variant="head" style={{ flex: 1 }} numberOfLines={1}>
          {cityName}
          {isDefault ? <Text variant="muted">{tr(" · the default sky", " · डिफ़ॉल्ट आकाश")}</Text> : null}
        </Text>
        <Text variant="link">{tr("Change", "बदलें")}</Text>
      </Pressable>

      {rise != null && set != null ? (
        <View style={{ marginTop: 16 }}>
          <SunPath sunrise={rise} sunset={set} now={isToday ? now : null} label={isToday && now != null ? tr(`Now ${clockOfMinutes(now)}`, `अभी ${num(clockOfMinutes(now))}`) : null} />
          <View style={styles.sunRow}>
            <Text variant="muted">{tr(`Sunrise ${clockOfMinutes(rise)}`, `सूर्योदय ${num(clockOfMinutes(rise))}`)}</Text>
            <Text variant="muted">{tr(`Sunset ${clockOfMinutes(set)}`, `सूर्यास्त ${num(clockOfMinutes(set))}`)}</Text>
          </View>
        </View>
      ) : null}
      {hasMoonTimes ? (
        <View style={styles.sunRow} testID="panchang-moon-times">
          <Text variant="muted">
            {moonrise != null
              ? tr(`Moonrise ${clockOfMinutes(moonrise)}`, `चन्द्रोदय ${num(clockOfMinutes(moonrise))}`)
              : tr("No moonrise today", "आज चन्द्रोदय नहीं")}
          </Text>
          <Text variant="muted">
            {moonset != null
              ? tr(`Moonset ${clockOfMinutes(moonset)}`, `चन्द्रास्त ${num(clockOfMinutes(moonset))}`)
              : tr("No moonset today", "आज चन्द्रास्त नहीं")}
          </Text>
        </View>
      ) : null}

      {festival || ekadashi ? (
        <Card lamp style={{ marginTop: 18 }}>
          <Text variant="label" color={colors.brassSoft}>
            {isToday ? tr("Today", "आज") : weekdayDayMonth(p.date, lang)}
          </Text>
          <Text variant="title" style={{ marginTop: 6 }}>
            {festival ? (lang === "hi" ? festival.labelHi : festival.labelEn) : ekadashi}
          </Text>
          {festival && ekadashi ? (
            <Text variant="muted" style={{ marginTop: 2 }}>
              {ekadashi}
            </Text>
          ) : null}
          {festivalStory ? (
            <Text variant="soft" style={{ marginTop: 6 }}>
              {festivalStory}
            </Text>
          ) : ekadashi ? (
            <Text variant="soft" style={{ marginTop: 6 }}>
              {tr("A traditional day of fasting and remembrance.", "उपवास और स्मरण का पारंपरिक दिन।")}
            </Text>
          ) : null}
          {ekadashiWhole ? (
            <Text variant="muted" style={{ marginTop: 6 }}>
              {tr(
                "Ekadashi begins after sunrise and ends before tomorrow’s, so it is kept today.",
                "एकादशी सूर्योदय के बाद आरम्भ होकर कल के सूर्योदय से पहले समाप्त होती है, इसलिए आज रखी जाती है।"
              )}
            </Text>
          ) : null}
        </Card>
      ) : null}

      <SectionHeading title={tr("The five limbs", "पाँच अंग")} />
      <Group>
        {limb(tithiLabel(p.tithiIndex, lang), tr("Tithi", "तिथि"), until(p.tithiEndsAt))}
        {limb(
          tr(`${nakshatraName(p.nakshatra, "en")}, pada ${p.pada}`, `${nakshatraName(p.nakshatra, "hi")}, पद ${num(p.pada)}`),
          [tr("Nakshatra", "नक्षत्र"), nextNak ? tr(`then ${nextNak}`, `फिर ${nextNak}`) : null].filter(Boolean).join(" · "),
          until(p.nakshatraEndsAt)
        )}
        {limb(
          yogaLabel(p.yoga, lang),
          [tr("Yoga", "योग"), yogaNext ? tr(`then ${yogaNext}`, `फिर ${yogaNext}`) : null].filter(Boolean).join(" · "),
          p.yogaEndsAt ? until(p.yogaEndsAt) : undefined
        )}
        {limb(
          karanaLabel(p.karana, lang),
          [tr("Karana", "करण"), karanaNext ? tr(`then ${karanaNext.label}`, `फिर ${karanaNext.label}`) : null].filter(Boolean).join(" · "),
          // Newer servers send the karana's own end; else only when it ends with the tithi.
          p.karanaEndsAt ? until(p.karanaEndsAt) : karanaNext?.endsWithTithi ? until(p.tithiEndsAt) : undefined
        )}
        {limb(vaarLabel(weekday, lang), tr("Vaar", "वार"))}
      </Group>

      <SectionHeading title={tr("Moon and Sun", "चन्द्र और सूर्य")} />
      <View style={styles.pair}>
        <View style={[styles.fact, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <Text variant="muted">{tr("Moon in", "चन्द्र")}</Text>
          <Text variant="head" style={{ marginTop: 2 }}>
            {moonSign != null ? rashiName(SIGNS[moonSign], lang) : "—"}
          </Text>
        </View>
        <View style={[styles.fact, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <Text variant="muted">{tr("Sun in", "सूर्य")}</Text>
          <Text variant="head" style={{ marginTop: 2 }}>
            {sunSign != null ? rashiName(SIGNS[sunSign], lang) : "—"}
          </Text>
        </View>
      </View>

      {windows.length ? (
        <>
          <SectionHeading title={tr("Times of day", "दिन के समय")} action={tr("Choghadiya", "चौघड़िया")} onAction={() => router.push("/astrology/muhurat")} />
          <Group>
            {windows.map((w) => {
              const [en, hi, subEn, subHi] = windowText[w.id];
              return limb(tr(en, hi), subEn && subHi ? tr(subEn, subHi) : "", span(w));
            })}
          </Group>
        </>
      ) : null}

      {votd && isToday && !otherDay ? (
        <>
          <SectionHeading title={tr("Why today’s verse", "आज का श्लोक क्यों")} />
          <Text variant="soft">{why}</Text>
          <Button testID="panchang-votd" style={{ marginTop: 14 }} icon="book" label={tr("Read today’s verse", "आज का श्लोक पढ़ें")} onPress={() => router.push("/verse-of-the-day")} />
        </>
      ) : null}

      {upcoming && upcoming.length ? (
        <>
          <SectionHeading title={tr("Coming up", "आगे")} />
          <Group>
            {upcoming.map((u) => (
              <Row key={u.date} title={u.label} subtitle={weekdayDayMonth(u.date, lang)} onPress={() => router.push(`/panchang-calendar?date=${u.date}`)} />
            ))}
          </Group>
        </>
      ) : null}

      <Note center style={{ marginTop: 18 }}>
        {isDefault
          ? tr(
              "Computed at local sunrise for New Delhi, Lahiri ayanamsa. Choose your city for your own sunrise and times.",
              "नई दिल्ली के स्थानीय सूर्योदय पर गणना, लाहिड़ी अयनांश। अपने सूर्योदय और समय के लिए अपना शहर चुनें।"
            )
          : tr(`Computed at local sunrise for ${city.name}, Lahiri ayanamsa.`, `${cityName} के स्थानीय सूर्योदय पर गणना, लाहिड़ी अयनांश।`)}
        {p.masa
          ? tr(
              " Month names are purnimanta (North Indian); amanta calendars give the dark half the name of the month before.",
              " माह के नाम पूर्णिमांत (उत्तर भारतीय) पद्धति से हैं; अमांत पंचांग कृष्ण पक्ष को पिछले माह का नाम देते हैं।"
            )
          : ""}
      </Note>
    </Page>
  );
}

const styles = StyleSheet.create({
  city: { marginTop: 14, minHeight: 48, borderRadius: 24, borderWidth: 1, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 10 },
  sunRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 4 },
  nowLabel: { position: "absolute", width: 80, textAlign: "center" },
  limb: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 64, paddingHorizontal: 16, paddingVertical: 12 },
  pair: { flexDirection: "row", gap: 8 },
  fact: { flex: 1, minWidth: 0, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1 },
});
