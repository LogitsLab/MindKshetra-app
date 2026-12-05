import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Page, PageTitle } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Card, Note, SectionHeading, Skeleton } from "@/components/ui";
import { astrologyApi } from "@/api/endpoints";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { usePanchangCity } from "@/hooks/usePanchangCity";
import { useNum, useTr } from "@/hooks/useYou";
import { dayMonth } from "@/utils/dates";

/**
 * Muhurat (design v3: Muhurat, MuhuratDown). Today's good and difficult
 * windows and the choghadiya: a traditional guide for timing, never a reason
 * to delay care or help.
 */
type Payload = Awaited<ReturnType<typeof astrologyApi.muhurat>>;

const CHOGH: Record<string, [string, string, string, string]> = {
  Amrit: ["Amrit", "अमृत", "Good for beginnings, study and practice.", "आरंभ, अध्ययन और अभ्यास के लिए शुभ।"],
  Shubh: ["Shubh", "शुभ", "Auspicious; good for ceremonies and new work.", "शुभ; संस्कार और नए काम के लिए अच्छा।"],
  Labh: ["Labh", "लाभ", "Good for learning, trade and gains.", "सीखने, व्यापार और लाभ के लिए अच्छा।"],
  Chal: ["Chal", "चल", "Neutral; good for travel and movement.", "सामान्य; यात्रा और गति के लिए ठीक।"],
  Udveg: ["Udveg", "उद्वेग", "Restless; traditionally avoided for beginnings.", "अशांत; परंपरा में नए आरंभ के लिए टाला जाता है।"],
  Rog: ["Rog", "रोग", "Traditionally avoided for new beginnings.", "परंपरा में नए आरंभ के लिए टाला जाता है।"],
  Kaal: ["Kaal", "काल", "Traditionally avoided; keep to routine work.", "परंपरा में टाला जाता है; नियमित काम करें।"],
};

export default function MuhuratScreen() {
  const tr = useTr();
  const num = useNum();
  const { lang } = useLanguage();
  const { colors } = useTheme();
  const { city } = usePanchangCity();
  const [data, setData] = useState<Payload | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setFailed(false);
    setLoading(true);
    astrologyApi
      .muhurat({ lat: city.lat, lng: city.lng })
      .then(setData)
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  }, [city.lat, city.lng]);

  useEffect(() => {
    load();
  }, [load]);

  const time = (iso: string) => {
    try {
      return num(new Date(iso).toLocaleTimeString(lang === "hi" ? "hi-IN" : "en-GB", { hour: "2-digit", minute: "2-digit", hour12: false }));
    } catch {
      return "";
    }
  };
  const now = Date.now();
  const cityName = lang === "hi" ? city.nameHi ?? city.name : city.name;
  const current = data?.choghadiya.find((c) => new Date(c.startIso).getTime() <= now && now < new Date(c.endIso).getTime());
  const next = data?.choghadiya.find((c) => new Date(c.startIso).getTime() > now);
  const label = (kind: string) => {
    const row = CHOGH[kind];
    return row ? tr(row[0], row[1]) : kind;
  };

  return (
    <Page testID="screen-muhurat" fallback="/panchang" badge>
      <PageTitle subtitle={`${dayMonth(new Date(), lang)} · ${cityName}`}>{tr("Muhurat", "मुहूर्त")}</PageTitle>
      {loading && !data ? (
        <Skeleton lines={6} style={{ marginTop: 20 }} />
      ) : failed || !data ? (
        <Card style={{ marginTop: 20 }}>
          <Text variant="title">{tr("Muhurats are resting right now", "मुहूर्त अभी विश्राम में हैं")}</Text>
          <Text variant="soft" style={{ marginTop: 6 }}>
            {tr(
              "The windows could not be loaded. Nothing you have saved is affected; trying again is usually enough.",
              "समय-खंड लोड नहीं हो सके। आपका सहेजा कुछ भी प्रभावित नहीं; फिर कोशिश करना प्रायः काफ़ी है।"
            )}
          </Text>
          <Button variant="secondary" style={{ marginTop: 16 }} label={tr("Try again", "फिर कोशिश करें")} onPress={load} />
        </Card>
      ) : (
        <>
          {current ? (
            <Card lamp style={{ marginTop: 18 }}>
              <Text variant="label" color={colors.brassSoft}>
                {tr(`Now · ${time(new Date().toISOString())}`, `अभी · ${time(new Date().toISOString())}`)}
              </Text>
              <Text variant="title" style={{ marginTop: 4 }}>
                {tr(`${label(current.kind)}, until ${time(current.endIso)}`, `${label(current.kind)}, ${time(current.endIso)} तक`)}
              </Text>
              <Text variant="soft" style={{ marginTop: 6 }}>
                {CHOGH[current.kind] ? tr(CHOGH[current.kind][2], CHOGH[current.kind][3]) : ""}
                {next ? tr(` Next: ${label(next.kind)} from ${time(next.startIso)}.`, ` आगे: ${label(next.kind)}, ${time(next.startIso)} से।`) : ""}
              </Text>
            </Card>
          ) : null}
          {data.muhurats.length ? (
            <>
              <SectionHeading title={tr("Good windows", "शुभ समय")} />
              <View style={[styles.list, { borderColor: colors.line, backgroundColor: colors.surface }]}>
                {data.muhurats.map((m) => (
                  <View key={m.startIso} style={styles.row}>
                    <Text variant="body" style={{ flex: 1 }}>
                      {lang === "hi" ? m.nameHi : m.nameEn}
                    </Text>
                    <Text variant="muted">
                      {time(m.startIso)}–{time(m.endIso)}
                    </Text>
                  </View>
                ))}
              </View>
            </>
          ) : null}
          <SectionHeading title={tr("Choghadiya", "चौघड़िया")} />
          <View style={[styles.list, { borderColor: colors.line, backgroundColor: colors.surface }]}>
            {data.choghadiya.map((c) => {
              const isNow = c === current;
              const tone = c.quality === "good" ? colors.brassSoft : c.quality === "avoid" ? colors.textMuted : colors.text;
              return (
                <View key={c.startIso} style={[styles.row, isNow && { backgroundColor: colors.brassTint }]}>
                  <Text variant="body" color={tone} style={{ width: 84 }}>
                    {label(c.kind)}
                  </Text>
                  <Text variant="muted" style={{ flex: 1 }}>
                    {time(c.startIso)}–{time(c.endIso)}
                  </Text>
                  <Text variant="label" color={tone}>
                    {c.quality === "good" ? tr("Good", "शुभ") : c.quality === "avoid" ? tr("Avoided", "टाला") : tr("Neutral", "सामान्य")}
                  </Text>
                </View>
              );
            })}
          </View>
          <Note center style={{ marginTop: 18 }}>
            {tr(
              "Timing windows are approximate. A traditional guide for timing, never a reason to delay care or help.",
              "समय-खंड अनुमानित हैं। समय के लिए एक पारंपरिक मार्गदर्शक, कभी देखभाल या सहायता टालने का कारण नहीं।"
            )}
          </Note>
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  list: { borderWidth: 1, borderRadius: 20, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, minHeight: 48 },
});
