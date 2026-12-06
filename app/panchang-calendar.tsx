import React, { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Page } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Card, ErrorState, Group, IconButton, Note, Row, SectionHeading, Skeleton } from "@/components/ui";
import { panchangApi } from "@/api/endpoints";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useFocusRefresh } from "@/hooks/useFocusRefresh";
import { usePanchang } from "@/hooks/usePanchang";
import { isDefaultCity, usePanchangCity } from "@/hooks/usePanchangCity";
import { useNum, useTr } from "@/hooks/useYou";
import { nakshatraName } from "@/data/jyotishNames";
import { observanceLabel, tithiLabel } from "@/data/panchangNames";
import { dayStamp, monthName, weekdayDayMonth } from "@/utils/dates";

/**
 * Panchang month (design v3: PanchangMonth). The tithi at each sunrise, the
 * Ekadashis, new and full moons marked, a chosen day in brief, and what falls
 * in the month.
 */
type Calendar = Awaited<ReturnType<typeof panchangApi.calendar>>;
type Day = Calendar["days"][number];

const WEEK_EN = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const WEEK_HI = ["र", "सो", "मं", "बु", "गु", "शु", "श"];

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export default function PanchangMonthScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ month?: string; date?: string }>();
  const tr = useTr();
  const num = useNum();
  const { lang } = useLanguage();
  const { colors } = useTheme();
  const { city, isDefault } = usePanchangCity();
  const { panchang } = usePanchang();
  const today = panchang?.date ?? dayStamp();
  const startDate = typeof params.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : null;
  const startMonth =
    startDate?.slice(0, 7) ?? (typeof params.month === "string" && /^\d{4}-\d{2}$/.test(params.month) ? params.month : today.slice(0, 7));
  const [month, setMonth] = useState(startMonth);
  const [selected, setSelected] = useState<string | null>(startDate);
  const [cal, setCal] = useState<Calendar | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(true);
  const at = isDefaultCity(city) ? null : city;

  const load = async (alive: () => boolean = () => true) => {
    setBusy(true);
    setFailed(false);
    const r = await panchangApi.calendar(month, at).catch(() => null);
    if (!alive()) return;
    setCal(r);
    setFailed(!r);
    setBusy(false);
  };
  useFocusRefresh(`panchang-month:${month}:${city.lat.toFixed(2)},${city.lng.toFixed(2)}`, (alive) => load(alive), { ttlMs: 6 * 3600_000 });

  const go = (delta: number) => {
    setMonth((m) => shiftMonth(m, delta));
    setSelected(null);
    setCal(null);
  };

  const [y, m] = month.split("-").map(Number);
  const first = new Date(y, m - 1, 1);
  const lead = first.getDay();
  const days = useMemo(() => (cal?.month === month ? cal.days : []), [cal, month]);
  const cells: Array<Day | null> = [...Array.from({ length: lead }, () => null), ...days];
  while (cells.length % 7) cells.push(null);
  const weeks: Array<Array<Day | null>> = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  const pick = selected && days.some((d) => d.date === selected) ? selected : days.some((d) => d.date === today) ? today : (days[0]?.date ?? null);
  const pickedDay = days.find((d) => d.date === pick) ?? null;
  const isCurrent = month === today.slice(0, 7);
  const tithiOf = new Map(days.map((d) => [d.date, d.tithiIndex ?? null]));
  // Newer servers list the day each Ekadashi, Purnima and Amavasya is kept: a
  // tithi at two sunrises is kept on the first, one at none on the day it
  // runs. Older ones only say which sunrises fall in each tithi.
  const keptOn = (kind: string) =>
    cal?.lunarMonths ? new Set(cal.observances.filter((o) => o.kind === kind).map((o) => o.date)) : null;
  const ekadashiDays = keptOn("ekadashi");
  const purnimaDays = keptOn("purnima");
  const amavasyaDays = keptOn("amavasya");
  const marks = (d: Day) =>
    (ekadashiDays ? ekadashiDays.has(d.date) : d.isEkadashi)
      ? colors.brass
      : (purnimaDays ? purnimaDays.has(d.date) : d.isPurnima)
        ? colors.text
        : (amavasyaDays ? amavasyaDays.has(d.date) : d.isAmavasya)
          ? colors.tealGlow
          : null;
  // "Margashirsha → Pausha": the lunar months this month touches.
  const lunarLine =
    cal?.month === month && cal.lunarMonths?.length
      ? cal.lunarMonths.map((l) => (lang === "hi" ? l.nameHi : l.nameEn)).join(" → ")
      : null;

  const byDate = new Map<string, string[]>();
  for (const o of cal?.month === month ? cal.observances : []) {
    if (isCurrent && o.date < today) continue;
    const label = observanceLabel(o, tithiOf.get(o.date) ?? null, lang);
    if (!label) continue;
    const list = byDate.get(o.date) ?? [];
    if (o.kind === "festival") list.unshift(label);
    else list.push(label);
    byDate.set(o.date, list);
  }
  const listed = [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b));

  return (
    <Page testID="screen-panchang-month" title={tr("Month", "महीना")} fallback="/panchang" badge>
      <View style={styles.head}>
        <IconButton icon="chevronLeft" label={tr("Previous month", "पिछला महीना")} testID="month-prev" onPress={() => go(-1)} />
        <Text variant="title" accessibilityRole="header" style={{ flex: 1, textAlign: "center" }}>
          {monthName(first, lang, true)}
        </Text>
        <IconButton icon="chevronRight" label={tr("Next month", "अगला महीना")} testID="month-next" onPress={() => go(1)} />
      </View>
      {lunarLine ? (
        <Text variant="muted" style={{ textAlign: "center", marginTop: 2 }} testID="month-lunar">
          {lunarLine}
        </Text>
      ) : null}

      <View style={styles.week} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {(lang === "hi" ? WEEK_HI : WEEK_EN).map((w) => (
          <Text key={w} variant="muted" style={styles.weekday}>
            {w}
          </Text>
        ))}
      </View>

      {busy && !days.length ? (
        <Skeleton lines={6} style={{ marginTop: 12 }} />
      ) : failed ? (
        <ErrorState
          title={tr("This month didn’t load", "यह महीना लोड नहीं हुआ")}
          body={tr("Check your connection and try again.", "कनेक्शन देखें और फिर कोशिश करें।")}
          retryLabel={tr("Try again", "फिर कोशिश करें")}
          onRetry={() => void load()}
        />
      ) : (
        <>
          {weeks.map((week, wi) => (
            <View key={wi} style={styles.week}>
              {week.map((d, di) => {
                if (!d) return <View key={`e${di}`} style={styles.cell} />;
                const n = Number(d.date.slice(8));
                const isPick = d.date === pick;
                const isToday = d.date === today;
                const mark = marks(d);
                return (
                  <Pressable
                    key={d.date}
                    testID={`month-day-${n}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isPick }}
                    accessibilityLabel={[weekdayDayMonth(d.date, lang), d.tithiIndex != null ? tithiLabel(d.tithiIndex, lang) : d.tithi].join(", ")}
                    onPress={() => setSelected(d.date)}
                    style={styles.cell}
                  >
                    <View
                      style={[
                        styles.day,
                        { borderColor: isPick ? colors.brass : "transparent", backgroundColor: isToday ? colors.brassTint : "transparent" },
                      ]}
                    >
                      <Text variant="body" color={isToday ? colors.brassSoft : colors.text}>
                        {num(n)}
                      </Text>
                      <View style={[styles.dot, { backgroundColor: mark ?? "transparent" }]} />
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}

          <View style={styles.legend}>
            {[
              [colors.brass, tr("Ekadashi", "एकादशी")],
              [colors.tealGlow, tr("Amavasya", "अमावस्या")],
              [colors.text, tr("Purnima", "पूर्णिमा")],
            ].map(([c, label]) => (
              <View key={label} style={styles.legendItem}>
                <View style={[styles.dot, { backgroundColor: c }]} />
                <Text variant="muted">{label}</Text>
              </View>
            ))}
          </View>

          {pickedDay ? (
            <Card style={{ marginTop: 16 }}>
              <Text variant="label" color={colors.brassSoft}>
                {weekdayDayMonth(pickedDay.date, lang)}
                {pickedDay.date === today ? tr(" · today", " · आज") : ""}
              </Text>
              <Text variant="head" style={{ marginTop: 4 }}>
                {[pickedDay.tithiIndex != null ? tithiLabel(pickedDay.tithiIndex, lang) : pickedDay.tithi, nakshatraName(pickedDay.nakshatra, lang)].join(" · ")}
              </Text>
              {byDate.get(pickedDay.date) ? (
                <Text variant="soft" style={{ marginTop: 4 }}>
                  {byDate.get(pickedDay.date)!.join(" · ")}
                </Text>
              ) : null}
              <Button
                testID="month-open-day"
                variant="secondary"
                style={{ marginTop: 14 }}
                label={tr("Open the day", "वह दिन खोलें")}
                onPress={() => router.push(pickedDay.date === today ? "/panchang" : `/panchang?date=${pickedDay.date}`)}
              />
            </Card>
          ) : null}

          {listed.length ? (
            <>
              <SectionHeading title={isCurrent ? tr("Coming up this month", "इस महीने आगे") : tr(`In ${monthName(first, "en")}`, `${monthName(first, "hi")} में`)} />
              <Group>
                {listed.map(([date, labels]) => (
                  <Row key={date} title={labels.join(" · ")} subtitle={weekdayDayMonth(date, lang)} chevron={false} onPress={() => setSelected(date)} />
                ))}
              </Group>
            </>
          ) : null}
        </>
      )}

      <Note center style={{ marginTop: 18 }}>
        {isDefault
          ? tr("Tithi at sunrise for New Delhi. Change the city on Panchang.", "नई दिल्ली के सूर्योदय पर तिथि। शहर पंचांग पर बदलें।")
          : tr(`Tithi at sunrise for ${city.name}.`, `${city.nameHi ?? city.name} के सूर्योदय पर तिथि।`)}
      </Note>
    </Page>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 8 },
  week: { flexDirection: "row", marginTop: 4 },
  weekday: { flex: 1, textAlign: "center" },
  cell: { flex: 1, alignItems: "center", minHeight: 48, justifyContent: "center" },
  day: { width: 42, height: 46, borderRadius: 14, borderWidth: 1.5, alignItems: "center", justifyContent: "center", gap: 3 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 16, marginTop: 12, justifyContent: "center" },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
});
