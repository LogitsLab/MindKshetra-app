import React, { useMemo, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Page, PageTitle } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Sheet } from "@/components/Sheet";
import { AuthPanel } from "@/components/auth/AuthPanel";
import { Group, Note, Row, Segmented, Skeleton } from "@/components/ui";
import { BirthDetailsForm } from "@/components/astrology/BirthDetailsForm";
import { birthPayloadFromDetails, emptyBirthDetails, hasValidDob, type BirthDetails } from "@/components/astrology/birthDetails";
import { ChartFace, ChartStylePicker, useChartStyle } from "@/components/astrology/ChartFace";
import { deskChartFromBlob, planetLabel } from "@/components/astrology/chartModel";
import { astrologyApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useMadhav } from "@/context/MadhavContext";
import { useTheme } from "@/context/ThemeContext";
import { usePredictions } from "@/hooks/usePredictions";
import { useNum, useTr } from "@/hooks/useYou";
import { nakshatraName, rashiName } from "@/data/jyotishNames";
import { setPendingAstroSave } from "@/storage/local";
import { images } from "@/theme/assets";
import type { ChartOverview, LifeArea } from "@/types/astrology";

/**
 * Just look (design v3: LookForm, Incognito). A chart cast for this session
 * only; close the screen and it is gone, unless it is saved to the account.
 */
export default function JustLookScreen() {
  const router = useRouter();
  const tr = useTr();
  const num = useNum();
  const { lang } = useLanguage();
  const { colors } = useTheme();
  const { isSignedIn, isAnonymous } = useAuth();
  const member = isSignedIn && !isAnonymous;
  const { setChartSession } = useMadhav();
  const [details, setDetails] = useState<BirthDetails>(emptyBirthDetails);
  const [chart, setChart] = useState<Record<string, unknown> | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [showReading, setShowReading] = useState(false);
  const [area, setArea] = useState<"overall" | LifeArea>("overall");
  const [style, setStyle] = useChartStyle();
  const birthRef = useRef<Record<string, unknown> | null>(null);
  const sessionRef = useRef<string | null>(null);
  const birth = useMemo(() => birthPayloadFromDetails(details), [details]);
  const desk = useMemo(() => deskChartFromBlob(chart), [chart]);
  const predictions = usePredictions({
    language: lang === "hi" ? "hi" : "en",
    getRequest: () => (sessionRef.current || birthRef.current ? { chartSessionId: sessionRef.current ?? undefined, birth: birthRef.current } : null),
    onChart: (c) => setChart(c),
  });

  async function cast() {
    if (!birth) {
      setError(hasValidDob(details) ? tr("Choose the place of birth.", "जन्म स्थान चुनें।") : tr("Choose the date of birth.", "जन्म तिथि चुनें।"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await astrologyApi.compute(birth);
      setChart(res.chart ?? null);
      const sid = res.chartSessionId ?? null;
      setSessionId(sid);
      sessionRef.current = sid;
      birthRef.current = birth;
      if (sid) setChartSession(sid, birth, tr("Just look", "बस देखें"));
      predictions.reset();
    } catch (e) {
      setError((e as Error).message || tr("Couldn’t cast the chart. Try again.", "कुंडली नहीं बन सकी। फिर कोशिश करें।"));
    } finally {
      setBusy(false);
    }
  }

  const pendingPayload = () => {
    const b = birthRef.current;
    if (!b) return null;
    return {
      name: tr("My chart", "मेरी कुंडली"),
      relationship: "self",
      dob: String(b.dob),
      tob: (b.tob as string | null) ?? null,
      tobUnknown: Boolean(b.tobUnknown),
      tobPrecision: b.tobPrecision as "exact" | "approx" | "unknown" | undefined,
      tobWindowMinutes: b.tobWindowMinutes as number | undefined,
      gender: null,
      placeLabel: String(b.placeLabel),
      lat: Number(b.lat),
      lng: Number(b.lng),
      ianaTz: String(b.ianaTz),
      ...(typeof b.utcOffsetMinutes === "number" ? { utcOffsetMinutes: b.utcOffsetMinutes } : {}),
    };
  };

  async function save() {
    const payload = pendingPayload();
    if (!payload) return;
    if (!member) {
      await setPendingAstroSave(payload);
      setSaveOpen(true);
      return;
    }
    setSaving(true);
    try {
      const res = await astrologyApi.createMember(payload);
      router.replace(`/astrology/members/${res.member.id}`);
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  if (!chart || !desk) {
    return (
      <Page
        testID="screen-look-form"
        leading="close"
        fallback="/(tabs)/astrology"
        keyboard
        footer={<Button testID="look-cast" label={tr("Cast chart", "कुंडली बनाएँ")} loading={busy} onPress={() => void cast()} />}
      >
        <PageTitle subtitle={tr("Nothing here is saved, this session only.", "यहाँ कुछ सहेजा नहीं जाता, केवल इस सत्र के लिए।")}>
          {tr("Just look", "बस देखें")}
        </PageTitle>
        <View style={{ marginTop: 16 }}>
          <BirthDetailsForm value={details} onChange={setDetails} />
        </View>
        <Note icon="eyeOff">
          {tr("Cast with Swiss Ephemeris. Close this screen and the chart is gone.", "स्विस एफमेरिस से बनी। यह स्क्रीन बंद करें और कुंडली चली जाएगी।")}
        </Note>
        {error ? (
          <Text variant="soft" color={colors.danger} accessibilityRole="alert" style={{ marginTop: 12 }}>
            {error}
          </Text>
        ) : null}
      </Page>
    );
  }

  const overview = (chart.overview as ChartOverview | undefined) ?? null;
  const moon = desk.planets.find((p) => p.id === "moon");
  const p = predictions.predictions;
  const period = [overview?.currentMaha?.lord, overview?.currentAntar?.lord].filter(Boolean).map((l) => planetLabel(l as string, lang)).join(" › ");

  return (
    <Page
      testID="screen-incognito"
      leading="close"
      fallback="/(tabs)/astrology"
      footer={<Button testID="look-save" icon="bookmark" label={tr("Save to my charts", "मेरी कुंडलियों में सहेजें")} loading={saving} onPress={() => void save()} />}
    >
      <PageTitle subtitle={tr("Nothing here is saved, this session only.", "यहाँ कुछ सहेजा नहीं जाता, केवल इस सत्र के लिए।")}>
        {tr("Birth chart", "जन्म कुंडली")}
      </PageTitle>
      <Text variant="muted" style={{ marginTop: 6 }}>
        {[details.dob, details.tobUnknown ? tr("time unknown", "समय अज्ञात") : details.tob, details.place?.label.split(",")[0]].filter(Boolean).join(" · ")}
      </Text>
      <View style={{ marginTop: 14 }}>
        <ChartStylePicker style={style} onChange={setStyle} />
      </View>
      <View style={{ marginTop: 14 }}>
        <ChartFace desk={desk} style={style} />
      </View>
      <View style={styles.facts}>
        <Fact label={tr("Ascendant", "लग्न")} value={desk.ascendant ? rashiName(desk.ascendant.sign, lang) : "—"} />
        <Fact label={tr("Moon", "चन्द्र")} value={moon ? rashiName(moon.sign, lang) : "—"} />
        <Fact label={tr("Nakshatra", "नक्षत्र")} value={moon ? nakshatraName(moon.nakshatra, lang) : "—"} line={moon ? tr(`pada ${moon.pada}`, `पद ${num(moon.pada)}`) : undefined} />
      </View>
      {period ? (
        <Text variant="soft" style={{ marginTop: 12 }}>
          {tr(`Running period ${period}`, `चल रही दशा ${period}`)}
        </Text>
      ) : null}

      <Group style={{ marginTop: 18 }}>
        <Row
          icon="book"
          title={tr("Read this chart", "यह कुंडली पढ़ें")}
          subtitle={tr("A written reading, ending in a verse", "एक लिखित पठन, एक श्लोक पर पूरा")}
          testID="look-read"
          onPress={() => {
            setShowReading(true);
            if (!p && !predictions.busy) void predictions.load();
          }}
        />
        <Row
          thumb={images.madhavPortrait}
          title={tr("Ask Madhav about this chart", "इस कुंडली के बारे में माधव से पूछें")}
          onPress={() => {
            if (sessionId) setChartSession(sessionId, birthRef.current, tr("Just look", "बस देखें"));
            router.push("/madhav");
          }}
        />
      </Group>

      {showReading ? (
        <View style={{ marginTop: 18 }}>
          <Segmented
            options={[
              { value: "overall", label: tr("Overall", "समग्र") },
              { value: "marriage", label: tr("Love", "प्रेम") },
              { value: "career", label: tr("Career", "करियर") },
              { value: "health", label: tr("Health", "स्वास्थ्य") },
              { value: "finance", label: tr("Finance", "धन") },
            ]}
            value={area}
            onChange={(v) => setArea(v as "overall" | LifeArea)}
          />
          {predictions.busy && !p ? (
            <>
              <Text variant="title" style={{ marginTop: 16 }}>
                {predictions.stage === "composing" ? tr("Composing your reading…", "आपका पठन लिखा जा रहा है…") : tr("Reading the chart…", "कुंडली पढ़ी जा रही है…")}
              </Text>
              <Skeleton lines={4} style={{ marginTop: 12 }} />
            </>
          ) : p ? (
            area === "overall" ? (
              <Text variant="body" style={{ marginTop: 16 }}>
                {p.portrait}
              </Text>
            ) : p.areas[area] ? (
              <>
                <Text variant="title" style={{ marginTop: 16 }}>
                  {p.areas[area]!.headline}
                </Text>
                <Text variant="body" style={{ marginTop: 8 }}>
                  {p.areas[area]!.overview}
                </Text>
                {p.areas[area]!.guidance ? (
                  <Text variant="soft" style={{ marginTop: 8 }}>
                    {p.areas[area]!.guidance}
                  </Text>
                ) : null}
              </>
            ) : null
          ) : (
            <Note>{tr("The reading didn’t come. Try again in a little while.", "पठन नहीं आया। थोड़ी देर में फिर कोशिश करें।")}</Note>
          )}
        </View>
      ) : null}
      {error ? (
        <Text variant="soft" color={colors.danger} accessibilityRole="alert" style={{ marginTop: 12 }}>
          {error}
        </Text>
      ) : null}
      <Note center style={{ marginTop: 18 }}>
        {tr("Informational only, never medical, legal or financial advice.", "केवल जानकारी के लिए, कभी चिकित्सा, क़ानूनी या आर्थिक सलाह नहीं।")}
      </Note>

      <Sheet visible={saveOpen} onClose={() => setSaveOpen(false)}>
        <AuthPanel
          intent="save"
          title={tr("Keep this chart?", "यह कुंडली रखें?")}
          body={tr(
            "Saving needs a free account, so your charts are there on every device. Only you can see them.",
            "सहेजने के लिए निःशुल्क खाता चाहिए, ताकि आपकी कुंडलियाँ हर डिवाइस पर रहें। इन्हें केवल आप देख सकते हैं।"
          )}
          onSignedIn={() => setSaveOpen(false)}
          alternative={{ label: tr("Just look this time", "इस बार बस देखें"), onPress: () => setSaveOpen(false) }}
        />
      </Sheet>
    </Page>
  );
}

function Fact({ label, value, line }: { label: string; value: string; line?: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.fact, { backgroundColor: colors.surface, borderColor: colors.line }]}>
      <Text variant="muted">{label}</Text>
      <Text variant="body">{value}</Text>
      {line ? <Text variant="muted">{line}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  facts: { flexDirection: "row", gap: 8, marginTop: 16 },
  fact: { flex: 1, borderWidth: 1, borderRadius: 16, padding: 12, gap: 2 },
});
