import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Page, PageTitle } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Card, ErrorState, Group, Note, Row, SectionHeading, Segmented, Skeleton, Toggle } from "@/components/ui";
import { ChartFace, useChartStyle } from "@/components/astrology/ChartFace";
import { HousesPanel } from "@/components/astrology/HousesPanel";
import { PressurePracticeCard } from "@/components/astrology/PressurePracticeCard";
import { PLANET_ABBR, planetLabel, vargaOf, type VargaKind } from "@/components/astrology/chartModel";
import { useLanguage } from "@/context/LanguageContext";
import { useMadhav } from "@/context/MadhavContext";
import { useTheme } from "@/context/ThemeContext";
import { useMemberChart } from "@/hooks/useMemberChart";
import { usePredictions } from "@/hooks/usePredictions";
import { useNum, useTr } from "@/hooks/useYou";
import { degLabel, nakshatraName, rashiName } from "@/data/jyotishNames";
import { dayMonth, dayShort } from "@/utils/dates";
import type { ChartOverview, DashaPeriodNode, LifeArea, PredictionsText } from "@/types/astrology";

/**
 * A chart's depth pages (design v3: Houses, Periods, Yogas, Vargas, Timing,
 * Remedies, Reading, ReadingLoading, ReadingFallback), one route each under
 * /astrology/members/[id]/….
 */
type Section = "houses" | "periods" | "yogas" | "vargas" | "timing" | "remedies" | "reading";
const SECTIONS: Section[] = ["houses", "periods", "yogas", "vargas", "timing", "remedies", "reading"];

export default function ChartSection() {
  const params = useLocalSearchParams<{ id: string; section: string }>();
  const id = typeof params.id === "string" ? params.id : undefined;
  const section = (SECTIONS.includes(params.section as Section) ? params.section : "houses") as Section;
  const tr = useTr();
  const data = useMemberChart(id);
  const back = id ? (`/astrology/members/${id}` as const) : "/astrology/members";

  if (data.loading) {
    return (
      <Page testID={`screen-chart-${section}`} fallback={back}>
        <Skeleton lines={6} style={{ marginTop: 24 }} />
      </Page>
    );
  }
  if (!data.member || !data.desk) {
    return (
      <Page testID={`screen-chart-${section}`} fallback={back}>
        <ErrorState
          title={tr("Couldn’t load the chart", "कुंडली लोड नहीं हो सकी")}
          body={tr("Check your connection and try again.", "कनेक्शन देखें और फिर कोशिश करें।")}
          retryLabel={tr("Try again", "फिर कोशिश करें")}
          onRetry={data.reload}
        />
      </Page>
    );
  }
  switch (section) {
    case "periods":
      return <Periods data={data} back={back} />;
    case "yogas":
      return <Yogas data={data} back={back} />;
    case "vargas":
      return <Vargas data={data} back={back} />;
    case "timing":
      return <Timing data={data} back={back} />;
    case "remedies":
      return <Remedies data={data} back={back} />;
    case "reading":
      return <Reading data={data} back={back} />;
    default:
      return <Houses data={data} back={back} />;
  }
}

type Data = ReturnType<typeof useMemberChart>;
type P = { data: Data; back: string };

function AskRow({ data }: { data: Data }) {
  const router = useRouter();
  const tr = useTr();
  const { askAboutChart } = useMadhav();
  return (
    <Button
      variant="text"
      style={{ alignSelf: "center", marginTop: 12 }}
      label={tr("Ask Madhav about this", "इसके बारे में माधव से पूछें")}
      onPress={() => {
        askAboutChart(data.member!.id, undefined, data.member!.name);
        router.push("/madhav");
      }}
    />
  );
}

/* ---------------------------------------------------------------- Houses */

function Houses({ data, back }: P) {
  const router = useRouter();
  const tr = useTr();
  const { lang } = useLanguage();
  const asc = data.desk!.ascendant;
  return (
    <Page testID="screen-chart-houses" fallback={back as never} badge>
      <PageTitle
        subtitle={tr(
          `Whole-sign houses from your ${rashiName(asc?.sign, "en")} ascendant. Strength is a reading of the lord and the planets in each house, not a score of your life.`,
          `आपके ${rashiName(asc?.sign, "hi")} लग्न से संपूर्ण-राशि भाव। बल हर भाव के स्वामी और ग्रहों का पठन है, आपके जीवन का अंक नहीं।`
        )}
      >
        {tr("Houses", "भाव")}
      </PageTitle>
      {data.desk!.tobUnknown ? (
        <Note icon="clock">{tr("Approximate until the birth time is added.", "जन्म समय जुड़ने तक अनुमानित।")}</Note>
      ) : null}
      <View style={{ marginTop: 16 }}>
        <HousesPanel
          desk={data.desk!}
          labelPlanet={(pid) => planetLabel(pid, lang)}
          labelSign={(s) => rashiName(s, lang)}
          onPlanetPress={() => undefined}
          memberId={data.member!.id}
        />
      </View>
      <Group style={{ marginTop: 16 }}>
        <Row
          icon="timer"
          title={tr("Timing factors", "समय के कारक")}
          subtitle={tr("KP cusps, for finer timing", "KP भाव-संधि, सूक्ष्म समय के लिए")}
          onPress={() => router.replace(`/astrology/members/${data.member!.id}/timing`)}
        />
      </Group>
    </Page>
  );
}

/* --------------------------------------------------------------- Periods */

function Periods({ data, back }: P) {
  const tr = useTr();
  const num = useNum();
  const { lang } = useLanguage();
  const { colors } = useTheme();
  const overview = (data.chart?.overview as ChartOverview | undefined) ?? null;
  const tree = ((data.chart?.dasha as { tree?: DashaPeriodNode[] } | undefined)?.tree ?? []).filter(
    (n) => !n.level || n.level === "maha"
  );
  const moon = data.desk!.planets.find((p) => p.id === "moon");
  const now = Date.now();
  const isNow = (n: { start?: string; end?: string }) =>
    n.start && n.end ? new Date(n.start).getTime() <= now && now < new Date(n.end).getTime() : false;
  const year = (s?: string) => (s ? num(String(new Date(s).getFullYear())) : "");
  const monthYear = (s?: string) =>
    s ? `${dayShort(s, lang).split(" ").slice(1).join(" ")} ${num(String(new Date(s).getFullYear()))}` : "";
  const maha = tree.find(isNow);
  const levels: Array<[string, string, { lord?: string; start?: string; end?: string } | null | undefined]> = [
    [tr("Mahadasha", "महादशा"), "maha", overview?.currentMaha],
    [tr("Antardasha", "अंतर्दशा"), "antar", overview?.currentAntar],
    [tr("Pratyantar", "प्रत्यंतर"), "praty", overview?.currentPratyantar],
  ];
  const running = levels.filter(([, , n]) => n?.lord);

  return (
    <Page testID="screen-chart-periods" fallback={back as never} badge>
      <PageTitle
        subtitle={tr(
          `Dasha is a planetary period clock: which planet is running your timing now. Yours is set from the Moon in ${nakshatraName(moon?.nakshatra, "en")}.`,
          `दशा ग्रहों की समय-घड़ी है: अभी आपके समय पर कौन-सा ग्रह चल रहा है। आपकी दशा चन्द्र के ${nakshatraName(moon?.nakshatra, "hi")} नक्षत्र से तय होती है।`
        )}
      >
        {tr("Periods", "दशा")}
      </PageTitle>
      {data.desk!.tobUnknown ? (
        <Note icon="clock">
          {tr(
            "From the Moon at noon · approximate until the birth time is added.",
            "दोपहर के चन्द्र से · जन्म समय जुड़ने तक अनुमानित।"
          )}
        </Note>
      ) : null}
      {running.length ? (
        <>
          <SectionHeading title={tr("Running now", "अभी चल रही")} />
          <Card lamp>
            <Text variant="title">{running.map(([, , n]) => planetLabel(n!.lord!, lang)).join(" › ")}</Text>
            <View style={{ marginTop: 12, gap: 10 }}>
              {running.map(([label, key, n]) => (
                <View key={key} style={styles.periodRow}>
                  <Text variant="body" style={{ width: 92 }}>
                    {planetLabel(n!.lord!, lang)}
                  </Text>
                  <Text variant="muted" style={{ flex: 1 }}>
                    {label} {key === "maha" ? `${year(n!.start)} – ${year(n!.end)}` : `${monthYear(n!.start)} – ${monthYear(n!.end)}`}
                  </Text>
                </View>
              ))}
            </View>
          </Card>
        </>
      ) : null}
      {maha?.children?.length ? (
        <>
          <SectionHeading title={tr(`Within ${planetLabel(maha.lord, "en")}`, `${planetLabel(maha.lord, "hi")} के भीतर`)} />
          <View style={[styles.list, { borderColor: colors.line, backgroundColor: colors.surface }]}>
            {maha.children.map((c) => (
              <View key={`${c.lord}-${c.start}`} style={styles.listRow}>
                <Abbr id={c.lord} />
                <Text variant="body" style={{ flex: 1 }}>
                  {planetLabel(c.lord, lang)}
                </Text>
                <Text variant={isNow(c) ? "label" : "muted"} color={isNow(c) ? colors.brassSoft : undefined}>
                  {isNow(c) ? tr("Now", "अभी") : tr(`until ${monthYear(c.end)}`, `${monthYear(c.end)} तक`)}
                </Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
      {tree.length ? (
        <>
          <SectionHeading title={tr("Mahadashas", "महादशाएँ")} />
          <View style={[styles.list, { borderColor: colors.line, backgroundColor: colors.surface }]}>
            {tree.map((n) => (
              <View key={`${n.lord}-${n.start}`} style={styles.listRow}>
                <Abbr id={n.lord} />
                <Text variant="body" style={{ flex: 1 }}>
                  {planetLabel(n.lord, lang)}
                </Text>
                <Text variant={isNow(n) ? "label" : "muted"} color={isNow(n) ? colors.brassSoft : undefined}>
                  {`${year(n.start)} – ${year(n.end)}`}
                  {isNow(n) ? tr(" · now", " · अभी") : ""}
                </Text>
              </View>
            ))}
          </View>
        </>
      ) : (
        <Note>{tr("The period clock isn’t in this chart yet. Prepare the reading again later.", "दशा अभी इस कुंडली में नहीं है। बाद में पठन फिर तैयार करें।")}</Note>
      )}
      <Note center>{tr("Vimshottari system, 120 years.", "विंशोत्तरी पद्धति, १२० वर्ष।")}</Note>
    </Page>
  );
}

function Abbr({ id }: { id: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.abbr, { backgroundColor: colors.brassTint }]}>
      <Text variant="label" color={colors.brassSoft}>
        {PLANET_ABBR[id] ?? id.slice(0, 2)}
      </Text>
    </View>
  );
}

/* ----------------------------------------------------------------- Yogas */

function Yogas({ data, back }: P) {
  const tr = useTr();
  const { colors } = useTheme();
  const [presentOnly, setPresentOnly] = useState(true);
  const yogas = data.desk!.yogas.filter((y) => !presentOnly || y.present);
  return (
    <Page testID="screen-chart-yogas" fallback={back as never} badge>
      <PageTitle
        subtitle={tr(
          "Named combinations in a chart. A present yoga describes a tendency, never a fate.",
          "कुंडली के नामित संयोग। उपस्थित योग एक प्रवृत्ति बताता है, कभी भाग्य नहीं।"
        )}
      >
        {tr("Yogas", "योग")}
      </PageTitle>
      <View style={styles.toggle}>
        <Text variant="body" style={{ flex: 1 }}>
          {tr("Show present only", "केवल उपस्थित दिखाएँ")}
        </Text>
        <Toggle value={presentOnly} onValueChange={setPresentOnly} label={tr("Show present only", "केवल उपस्थित दिखाएँ")} />
      </View>
      <View style={{ gap: 10 }}>
        {yogas.map((y) => (
          <View key={y.id} style={[styles.yoga, { borderColor: y.present ? colors.brassOutline : colors.line, backgroundColor: colors.surface }]}>
            <View style={styles.yogaHead}>
              <Text variant="body" style={{ flex: 1 }}>
                {y.name}
              </Text>
              <Text variant="label" color={y.present ? colors.brassSoft : colors.textMuted}>
                {y.present ? tr("Present", "उपस्थित") : tr("Not present", "अनुपस्थित")}
              </Text>
            </View>
            {y.detail ? (
              <Text variant="soft" style={{ marginTop: 4 }}>
                {y.detail}
              </Text>
            ) : null}
          </View>
        ))}
        {yogas.length === 0 ? (
          <Note>{tr("None of the yogas we check are present in this chart.", "जिन योगों की हम जाँच करते हैं, उनमें से कोई इस कुंडली में उपस्थित नहीं।")}</Note>
        ) : null}
      </View>
      <Note center>{tr("Read yogas with the whole chart; no single one decides anything.", "योगों को पूरी कुंडली के साथ पढ़ें; कोई एक योग कुछ तय नहीं करता।")}</Note>
      <AskRow data={data} />
    </Page>
  );
}

/* ---------------------------------------------------------------- Vargas */

const VARGAS: Array<[VargaKind, string, string, string, string]> = [
  ["d1", "Rashi (D1)", "राशि (D1)", "The birth chart itself.", "स्वयं जन्म कुंडली।"],
  ["d3", "Drekkana (D3)", "द्रेष्काण (D3)", "Read for siblings and courage.", "भाई-बहन और साहस के लिए।"],
  ["d7", "Saptamsa (D7)", "सप्तांश (D7)", "Read for children and creativity.", "संतान और सृजन के लिए।"],
  ["d9", "Navamsa (D9)", "नवांश (D9)", "Read for partnership and for the deeper strength of each planet.", "साझेदारी और हर ग्रह के गहरे बल के लिए।"],
  ["d10", "Dashamsa (D10)", "दशांश (D10)", "Read for vocation and public life.", "व्यवसाय और सार्वजनिक जीवन के लिए।"],
  ["d12", "Dwadasamsa (D12)", "द्वादशांश (D12)", "Read for parents and lineage.", "माता-पिता और वंश के लिए।"],
];

function Vargas({ data, back }: P) {
  const tr = useTr();
  const [kind, setKind] = useState<VargaKind>("d9");
  const [style] = useChartStyle();
  const v = vargaOf(data.desk!, kind);
  const meta = VARGAS.find((x) => x[0] === kind)!;
  return (
    <Page testID="screen-chart-vargas" fallback={back as never} badge>
      <PageTitle>{tr("Divisional charts", "वर्ग कुंडलियाँ")}</PageTitle>
      <Segmented
        style={{ marginTop: 14 }}
        options={VARGAS.map(([k]) => ({ value: k, label: k.toUpperCase() }))}
        value={kind}
        onChange={(k) => setKind(k as VargaKind)}
      />
      <SectionHeading title={tr(meta[1], meta[2])} />
      <Text variant="soft">{tr(meta[3], meta[4])}</Text>
      {v ? (
        <View style={{ marginTop: 14 }}>
          <ChartFace desk={data.desk!} planets={v.planets} ascendant={v.ascendant} style={style} gateNoTime={kind === "d1" && data.desk!.tobUnknown && !v.ascendant} />
        </View>
      ) : (
        <Note icon="clock">
          {tr("This division needs the birth time to be drawn.", "इस वर्ग के लिए जन्म समय चाहिए।")}
        </Note>
      )}
      <Note center>
        {tr(
          "D3 siblings · D7 children · D9 partnership · D10 vocation · D12 parents.",
          "D3 भाई-बहन · D7 संतान · D9 साझेदारी · D10 व्यवसाय · D12 माता-पिता।"
        )}
      </Note>
    </Page>
  );
}

/* ---------------------------------------------------------------- Timing */

function Timing({ data, back }: P) {
  const tr = useTr();
  const num = useNum();
  const { lang } = useLanguage();
  const { colors } = useTheme();
  const kp = data.desk!.kp;
  const gated = data.desk!.tobUnknown || !kp;
  return (
    <Page testID="screen-chart-timing" fallback={back as never} badge>
      <PageTitle
        subtitle={tr(
          "Placidus cusps with the KP ayanamsa, read through star and sub lords for finer event windows. Kept separate from the whole-sign houses.",
          "KP अयनांश के साथ प्लेसिडस भाव-संधियाँ, सूक्ष्म घटना-काल के लिए नक्षत्र और उप-स्वामी से पढ़ी गईं। संपूर्ण-राशि भावों से अलग रखी गईं।"
        )}
      >
        {tr("Timing factors", "समय के कारक")}
      </PageTitle>
      {gated ? (
        <Note icon="clock">
          {tr("Needs an exact birth time. A few minutes can move a sub lord.", "सटीक जन्म समय चाहिए। कुछ मिनट उप-स्वामी बदल सकते हैं।")}
        </Note>
      ) : (
        <>
          <View style={[styles.table, { borderColor: colors.line, backgroundColor: colors.surface }]}>
            <View style={[styles.tr, { borderBottomColor: colors.line }]}>
              <Text variant="label" style={styles.tdCusp}>
                {tr("Cusp", "संधि")}
              </Text>
              <Text variant="label" style={styles.tdPos}>
                {tr("Position", "स्थिति")}
              </Text>
              <Text variant="label" style={styles.tdLord}>
                {tr("Star / sub lord", "नक्षत्र / उप-स्वामी")}
              </Text>
            </View>
            {kp!.cusps.map((c) => (
              <View key={c.house} style={[styles.tr, { borderBottomColor: colors.line }]}>
                <Text variant="body" style={styles.tdCusp}>
                  {num(c.house)}
                </Text>
                <Text variant="muted" style={styles.tdPos}>
                  {rashiName(c.sign, lang)} {num(degLabel(((c.longitude % 30) + 30) % 30))}
                </Text>
                <Text variant="muted" style={styles.tdLord}>
                  {c.starLord ? planetLabel(c.starLord, lang) : "—"} / {c.subLord ? planetLabel(c.subLord, lang) : "—"}
                </Text>
              </View>
            ))}
          </View>
          <Note>{tr("Needs an exact birth time. A few minutes can move a sub lord.", "सटीक जन्म समय चाहिए। कुछ मिनट उप-स्वामी बदल सकते हैं।")}</Note>
        </>
      )}
    </Page>
  );
}

/* -------------------------------------------------------------- Remedies */

type LalKitab = {
  debts?: Array<{ house: number; title: { en: string; hi: string }; note: { en: string; hi: string }; remedy: { en: string; hi: string } }>;
  remedies?: Array<{ en: string; hi: string; sourceHouse: number }>;
};

function Remedies({ data, back }: P) {
  const tr = useTr();
  const num = useNum();
  const { lang } = useLanguage();
  const { colors } = useTheme();
  const lk = (data.chart?.lalKitab as LalKitab | undefined) ?? null;
  const pick = (b: { en: string; hi: string }) => (lang === "hi" ? b.hi : b.en);
  return (
    <Page testID="screen-chart-remedies" fallback={back as never} badge>
      <PageTitle
        subtitle={tr(
          "These notes are cultural and educational only. They are not medical, legal or financial advice, and they do not replace professional care.",
          "ये टिप्पणियाँ केवल सांस्कृतिक और शैक्षिक हैं। ये चिकित्सा, क़ानूनी या आर्थिक सलाह नहीं हैं, और पेशेवर देखभाल का स्थान नहीं लेतीं।"
        )}
      >
        {tr("Cultural remedies", "पारंपरिक उपाय")}
      </PageTitle>
      <View style={{ gap: 10, marginTop: 16 }}>
        {(lk?.debts ?? []).map((d, i) => (
          <View key={`${d.house}-${i}`} style={[styles.yoga, { borderColor: colors.line, backgroundColor: colors.surface }]}>
            <Text variant="body">
              {pick(d.title)}
              {d.house > 0 ? tr(` · house ${d.house}`, ` · भाव ${num(d.house)}`) : ""}
            </Text>
            <Text variant="soft" style={{ marginTop: 4 }}>
              {pick(d.note)}
            </Text>
            <Text variant="body" color={colors.brassSoft} style={{ marginTop: 8 }}>
              {pick(d.remedy)}
            </Text>
          </View>
        ))}
        {(lk?.remedies ?? []).map((r, i) => (
          <View key={`r-${i}`} style={[styles.yoga, { borderColor: colors.line, backgroundColor: colors.surface }]}>
            <Text variant="muted">{tr(`From house ${r.sourceHouse}`, `भाव ${num(r.sourceHouse)} से`)}</Text>
            <Text variant="body" style={{ marginTop: 4 }}>
              {pick(r)}
            </Text>
          </View>
        ))}
        {!lk || (!(lk.debts?.length) && !(lk.remedies?.length)) ? (
          <Note>{tr("No traditional notes stand out in this chart.", "इस कुंडली में कोई पारंपरिक टिप्पणी विशेष नहीं।")}</Note>
        ) : null}
      </View>
      <Note center>{tr("Kept apart from your reading. Fixed-house style, for reflection.", "आपके पठन से अलग रखा गया। स्थिर-भाव पद्धति, चिंतन के लिए।")}</Note>
      <AskRow data={data} />
    </Page>
  );
}

/* --------------------------------------------------------------- Reading */

const AREAS: Array<["overall" | LifeArea, string, string]> = [
  ["overall", "Overall", "समग्र"],
  ["marriage", "Love", "प्रेम"],
  ["career", "Career", "करियर"],
  ["health", "Health", "स्वास्थ्य"],
  ["finance", "Finance", "धन"],
];

function Reading({ data, back }: P) {
  const tr = useTr();
  const num = useNum();
  const { lang } = useLanguage();
  const { colors } = useTheme();
  const [area, setArea] = useState<"overall" | LifeArea>("overall");
  const predictions = usePredictions({
    language: lang === "hi" ? "hi" : "en",
    getRequest: () => ({ memberId: data.member!.id }),
    onChart: (c) => data.setChart(c),
  });

  useEffect(() => {
    const existing = data.chart?.predictionsText as PredictionsText | undefined;
    if (existing?.portrait && existing.language === (lang === "hi" ? "hi" : "en")) predictions.seed(lang === "hi" ? "hi" : "en", existing);
    else if (!predictions.predictions && !predictions.busy) void predictions.load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const p = predictions.predictions;
  const rulesOnly = p?.source === "rules";
  const today = dayMonth(new Date(), lang);
  const busy = predictions.busy && !p;
  const a = area !== "overall" && p ? p.areas[area] : null;

  return (
    <Page testID="screen-chart-reading" fallback={back as never} badge>
      <PageTitle subtitle={`${data.member!.name} · ${today}`}>{tr("Your reading", "आपका पठन")}</PageTitle>
      <Segmented
        style={{ marginTop: 14 }}
        options={AREAS.map(([k, en, hi]) => ({ value: k, label: tr(en, hi) }))}
        value={area}
        onChange={(v) => setArea(v as "overall" | LifeArea)}
      />
      {busy ? (
        <View style={{ marginTop: 24 }}>
          <Text variant="title">
            {predictions.stage === "composing" ? tr("Composing your reading…", "आपका पठन लिखा जा रहा है…") : tr("Reading the chart…", "कुंडली पढ़ी जा रही है…")}
          </Text>
          <Skeleton lines={5} style={{ marginTop: 16 }} />
          <Note>
            {tr(
              "A reading takes a moment to prepare. You can leave this screen; it will be here when you come back.",
              "पठन तैयार होने में कुछ क्षण लगते हैं। आप यह स्क्रीन छोड़ सकते हैं; लौटने पर यह यहीं होगा।"
            )}
          </Note>
        </View>
      ) : !p ? (
        <ErrorState
          title={tr("The reading didn’t come", "पठन नहीं आया")}
          body={
            predictions.errorKind === "rate-limited" && predictions.retryAfterSec
              ? tr(`The reading service is busy. Try again in ${predictions.retryAfterSec} s.`, `पठन सेवा व्यस्त है। ${num(predictions.retryAfterSec)} सेकंड में फिर कोशिश करें।`)
              : tr("Your chart is unaffected. Try again in a little while.", "आपकी कुंडली पर कोई असर नहीं। थोड़ी देर में फिर कोशिश करें।")
          }
          retryLabel={tr("Try again", "फिर कोशिश करें")}
          onRetry={() => void predictions.load(true)}
        />
      ) : (
        <>
          {rulesOnly ? (
            <Note icon="info">
              {tr(
                "This reading uses chart rules only; the written reading is busy right now. Your chart is unaffected.",
                "यह पठन केवल कुंडली के नियमों से है; लिखित पठन अभी व्यस्त है। आपकी कुंडली पर कोई असर नहीं।"
              )}
            </Note>
          ) : null}
          {area === "overall" ? (
            <>
              <SectionHeading title={tr("Portrait", "स्वरूप")} />
              <Text variant="body">{p.portrait}</Text>
              {AREAS.filter(([k]) => k !== "overall" && p.areas[k as LifeArea]).map(([k, en, hi]) => (
                <Pressable key={k} accessibilityRole="button" onPress={() => setArea(k)} style={[styles.areaRow, { borderColor: colors.line }]}>
                  <Text variant="label" color={colors.brassSoft}>
                    {tr(en, hi)}
                  </Text>
                  <Text variant="body" style={{ marginTop: 2 }}>
                    {p.areas[k as LifeArea]!.headline}
                  </Text>
                </Pressable>
              ))}
            </>
          ) : a ? (
            <>
              <Text variant="title" style={{ marginTop: 20 }}>
                {a.headline}
              </Text>
              <Text variant="body" style={{ marginTop: 8 }}>
                {a.overview}
              </Text>
              {a.now ? (
                <>
                  <SectionHeading title={tr("These days", "इन दिनों")} />
                  <Text variant="body">{a.now}</Text>
                </>
              ) : null}
              {a.nearTerm ? (
                <>
                  <SectionHeading title={tr("In this period", "इस अवधि में")} />
                  <Text variant="body">{a.nearTerm}</Text>
                </>
              ) : null}
              {a.strengths?.length ? (
                <>
                  <SectionHeading title={tr("Strengths", "शक्तियाँ")} />
                  {a.strengths.map((s, i) => (
                    <Text key={i} variant="body" style={{ marginBottom: 6 }}>
                      · {s}
                    </Text>
                  ))}
                </>
              ) : null}
              {a.watchouts?.length ? (
                <>
                  <SectionHeading title={tr("Watch-outs", "सावधानियाँ")} />
                  {a.watchouts.map((s, i) => (
                    <Text key={i} variant="body" style={{ marginBottom: 6 }}>
                      · {s}
                    </Text>
                  ))}
                </>
              ) : null}
              {a.guidance ? (
                <Card style={{ marginTop: 16 }}>
                  <Text variant="label" color={colors.brassSoft}>
                    {tr("Guidance", "मार्गदर्शन")}
                  </Text>
                  <Text variant="body" style={{ marginTop: 4 }}>
                    {a.guidance}
                  </Text>
                </Card>
              ) : null}
            </>
          ) : (
            <Note>{tr("This area isn’t in this reading.", "यह क्षेत्र इस पठन में नहीं है।")}</Note>
          )}
          <PressurePracticeCard memberId={data.member!.id} />
          <Text variant="muted" style={{ marginTop: 14, textAlign: "center" }}>
            {p.generatedAt ? tr(`Prepared ${dayShort(p.generatedAt, "en")}`, `${dayShort(p.generatedAt, "hi")} को तैयार`) : ""}
          </Text>
          <Button
            variant="text"
            style={{ alignSelf: "center" }}
            label={tr("Prepare again", "फिर तैयार करें")}
            loading={predictions.busy}
            onPress={() => void predictions.load(true)}
          />
          <AskRow data={data} />
        </>
      )}
      <Note center>{tr("Informational only, never medical, legal or financial advice.", "केवल जानकारी के लिए, कभी चिकित्सा, क़ानूनी या आर्थिक सलाह नहीं।")}</Note>
    </Page>
  );
}

const styles = StyleSheet.create({
  periodRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  list: { borderWidth: 1, borderRadius: 20, paddingVertical: 6 },
  listRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 9 },
  abbr: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  toggle: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, marginTop: 8 },
  yoga: { borderWidth: 1, borderRadius: 18, padding: 14 },
  yogaHead: { flexDirection: "row", alignItems: "center", gap: 8 },
  table: { borderWidth: 1, borderRadius: 18, marginTop: 16, overflow: "hidden" },
  tr: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  tdCusp: { width: 44 },
  tdPos: { flex: 1 },
  tdLord: { flex: 1.2 },
  areaRow: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 14, marginTop: 4 },
});
