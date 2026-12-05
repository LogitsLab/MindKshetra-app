import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { Icon } from "@/components/Icon";
import { Field, Group, SectionHeading } from "@/components/ui";
import { astrologyApi } from "@/api/endpoints";
import { useTheme } from "@/context/ThemeContext";
import { useTr } from "@/hooks/useYou";
import {
  DEFAULT_PANCHANG_CITY,
  usePanchangCity,
  type PanchangCity,
} from "@/hooks/usePanchangCity";
import { spacing } from "@/theme/tokens";
import { locateCity } from "@/utils/currentCity";

const SHORT_LIST: PanchangCity[] = [
  DEFAULT_PANCHANG_CITY,
  { name: "Mumbai", nameHi: "मुंबई", lat: 19.076, lng: 72.8777, tz: "Asia/Kolkata" },
  { name: "Bengaluru", nameHi: "बेंगलुरु", lat: 12.9716, lng: 77.5946, tz: "Asia/Kolkata" },
  { name: "Jaipur", nameHi: "जयपुर", lat: 26.9124, lng: 75.7873, tz: "Asia/Kolkata" },
  { name: "Kolkata", nameHi: "कोलकाता", lat: 22.5726, lng: 88.3639, tz: "Asia/Kolkata" },
  { name: "Chennai", nameHi: "चेन्नई", lat: 13.0827, lng: 80.2707, tz: "Asia/Kolkata" },
  { name: "Varanasi", nameHi: "वाराणसी", lat: 25.3176, lng: 82.9739, tz: "Asia/Kolkata" },
];

/**
 * Panchang city (design v3, board M · PanchangCity). Sunrise, the end of each
 * tithi and Rahu kaal depend on where you are. New Delhi until you choose.
 * Only the city and its coordinates are kept.
 */
export default function PanchangCityScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const tr = useTr();
  const { city, choose } = usePanchangCity();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<PanchangCity[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [locateNote, setLocateNote] = useState<{ text: string; settings: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    const term = q.trim();
    if (term.length < 2) {
      setResults([]);
      setError(null);
      return;
    }
    timer.current = setTimeout(() => {
      setBusy(true);
      astrologyApi
        .geocode(term)
        .then((r) => {
          setResults(
            (r.results ?? []).slice(0, 8).map((x) => ({
              name: x.label,
              lat: x.lat,
              lng: x.lng,
              tz: x.ianaTz,
            }))
          );
          setError(null);
        })
        .catch(() => setError(tr("Couldn’t search right now. Try a city from the list.", "अभी खोज नहीं हो पाई। सूची से कोई शहर चुनें।")))
        .finally(() => setBusy(false));
    }, 350);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [q, tr]);

  const pick = (c: PanchangCity) => {
    void choose(c.name === DEFAULT_PANCHANG_CITY.name && c.lat === DEFAULT_PANCHANG_CITY.lat ? null : c).then(() =>
      router.canGoBack() ? router.back() : router.replace("/panchang")
    );
  };

  const locateHere = async () => {
    if (locating) return;
    setLocating(true);
    setLocateNote(null);
    const r = await locateCity(SHORT_LIST).catch(() => ({ ok: false as const, reason: "unavailable" as const }));
    setLocating(false);
    if (r.ok) {
      void choose(r.city).then(() => (router.canGoBack() ? router.back() : router.replace("/panchang")));
      return;
    }
    setLocateNote(
      r.reason === "blocked"
        ? {
            text: tr(
              "Location is off for MindKshetra. Allow it in Settings, or choose a city below.",
              "MindKshetra के लिए स्थान बंद है। सेटिंग्स में अनुमति दें, या नीचे से शहर चुनें।"
            ),
            settings: Platform.OS !== "web",
          }
        : r.reason === "denied"
          ? { text: tr("No problem. Choose a city below.", "कोई बात नहीं। नीचे से शहर चुनें।"), settings: false }
          : {
              text: tr("Couldn’t find where you are. Choose a city below.", "आपका स्थान नहीं मिल सका। नीचे से शहर चुनें।"),
              settings: false,
            }
    );
  };

  const isCurrent = (c: PanchangCity) =>
    Math.abs(c.lat - city.lat) < 1e-3 && Math.abs(c.lng - city.lng) < 1e-3;

  const CityRow = ({ c, sub }: { c: PanchangCity; sub?: string }) => (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: isCurrent(c) }}
      onPress={() => pick(c)}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceHover }]}
    >
      <View style={[styles.tile, { backgroundColor: colors.tealTint }]}>
        <Icon name="pin" size={20} color={colors.tealGlow} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body" numberOfLines={2}>
          {tr(c.name, c.nameHi ?? c.name)}
        </Text>
        {sub ? <Text variant="muted">{sub}</Text> : null}
      </View>
      {isCurrent(c) ? <Icon name="check" size={20} color={colors.brassSoft} /> : null}
    </Pressable>
  );

  return (
    <Screen testID="screen-panchang-city" padded={false}>
      <View style={styles.bar}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tr("Back", "वापस")}
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/panchang"))}
          style={[styles.back, { backgroundColor: colors.raised }]}
        >
          <Icon name="chevronLeft" size={20} color={colors.text} />
        </Pressable>
        <Text variant="head" accessibilityRole="header" style={{ flex: 1, textAlign: "center" }}>
          {tr("Panchang city", "पंचांग शहर")}
        </Text>
        <View style={{ width: 44 }} />
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: spacing.page, paddingBottom: insets.bottom + 48 }}
      >
        <Text variant="soft" style={{ marginTop: 16 }}>
          {tr(
            "Sunrise, the end of each tithi and Rahu kaal depend on where you are. Choose your city; New Delhi is used until you do.",
            "सूर्योदय, हर तिथि का अंत और राहु काल इस पर निर्भर करते हैं कि आप कहाँ हैं। अपना शहर चुनें; तब तक नई दिल्ली का उपयोग होता है।"
          )}
        </Text>
        <Group style={{ marginTop: 16 }}>
          <Pressable
            testID="city-use-location"
            accessibilityRole="button"
            accessibilityState={{ busy: locating }}
            onPress={() => void locateHere()}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceHover }]}
          >
            <View style={[styles.tile, { backgroundColor: colors.brassTint }]}>
              {locating ? <ActivityIndicator color={colors.brassSoft} /> : <Icon name="compass" size={20} color={colors.brassSoft} />}
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="body">
                {locating ? tr("Finding where you are…", "आपका स्थान खोज रहे हैं…") : tr("Use my current location", "मेरा वर्तमान स्थान लें")}
              </Text>
              <Text variant="muted">
                {tr("Rounded to about 11 km; only the city is kept", "लगभग 11 किमी तक गोल; केवल शहर रखा जाता है")}
              </Text>
            </View>
          </Pressable>
        </Group>
        {locateNote ? (
          <View style={styles.note}>
            <Text variant="muted" style={{ flex: 1 }}>
              {locateNote.text}
            </Text>
            {locateNote.settings ? (
              <Pressable accessibilityRole="link" onPress={() => void Linking.openSettings()} hitSlop={8}>
                <Text variant="link">{tr("Settings", "सेटिंग्स")}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
        <View style={{ marginTop: 16 }}>
          <Field
            icon="search"
            value={q}
            onChangeText={setQ}
            placeholder={tr("Search any city", "कोई भी शहर खोजें")}
            accessibilityLabel={tr("Search any city", "कोई भी शहर खोजें")}
            returnKeyType="search"
            autoCorrect={false}
            trailing={busy ? <ActivityIndicator color={colors.textMuted} /> : null}
            error={error}
          />
        </View>

        {results.length ? (
          <>
            <SectionHeading title={tr("Results", "परिणाम")} />
            <Group>
              {results.map((c) => (
                <CityRow key={`${c.lat},${c.lng}`} c={c} sub={c.tz} />
              ))}
            </Group>
          </>
        ) : null}

        <SectionHeading title={tr("Cities", "शहर")} />
        <Group>
          {SHORT_LIST.map((c, i) => (
            <CityRow
              key={c.name}
              c={c}
              sub={i === 0 ? tr("Default · the reference sky", "डिफ़ॉल्ट · संदर्भ आकाश") : undefined}
            />
          ))}
        </Group>
        <Text variant="muted" style={{ marginTop: 14 }}>
          {tr(
            "Outside India? Search any city; its times follow its own time zone.",
            "भारत के बाहर हैं? कोई भी शहर खोजें; उसका समय उसके अपने समय क्षेत्र से चलता है।"
          )}
        </Text>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: spacing.page, paddingTop: 8 },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  row: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, paddingVertical: 12 },
  tile: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  note: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 10 },
});
