import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import DateTimePicker, {
  DateTimePickerAndroid,
} from "@react-native-community/datetimepicker";
import { Text } from "@/components/Text";
import { fieldInputProps } from "@/components/KeyboardForm";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Chip, ChipWrap, Field } from "@/components/ui";
import { astrologyApi } from "@/api/endpoints";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { radii, spacing } from "@/theme/tokens";
import {
  DEFAULT_TOB,
  PARTS_OF_DAY,
  dateFromDob,
  dateFromTob,
  dobFromDate,
  formatDobDisplay,
  roughWindow,
  shiftTob,
  tobFromDate,
  type BirthDetails,
  type GeoPlace,
  type RoughTime,
} from "@/components/astrology/birthDetails";

const GEOCODE_DEBOUNCE_MS = 380;

type Props = {
  value: BirthDetails;
  onChange: (next: BirthDetails) => void;
};

/**
 * Shared birth-moment form: native date/time pickers (no more raw
 * YYYY-MM-DD typing), a real "time unknown" switch, and debounced
 * auto-geocoding where picking a suggestion IS the confirmation.
 */
export function BirthDetailsForm({ value, onChange }: Props) {
  const { colors, mode } = useTheme();
  const { lang, t } = useLanguage();

  const [placeQuery, setPlaceQuery] = useState(value.place?.label ?? "");
  const [suggestions, setSuggestions] = useState<GeoPlace[]>([]);
  const [geoBusy, setGeoBusy] = useState(false);
  const [iosPicker, setIosPicker] = useState<"date" | "time" | "around" | null>(null);
  const [coordsOpen, setCoordsOpen] = useState(false);
  const [latText, setLatText] = useState("");
  const [lngText, setLngText] = useState("");
  const [coordError, setCoordError] = useState<string | null>(null);
  const [coordBusy, setCoordBusy] = useState(false);

  // Monotonic request id: a slower older geocode response can never
  // overwrite the results of a newer query.
  const geoRequestRef = useRef(0);

  useEffect(() => {
    const q = placeQuery.trim();
    if (q.length < 2 || (value.place && q === value.place.label)) {
      geoRequestRef.current += 1;
      setSuggestions([]);
      setGeoBusy(false);
      return;
    }
    const requestId = ++geoRequestRef.current;
    const timer = setTimeout(() => {
      setGeoBusy(true);
      astrologyApi
        .geocode(q)
        .then((res) => {
          if (geoRequestRef.current !== requestId) return;
          setSuggestions((res.results ?? []) as GeoPlace[]);
        })
        .catch(() => {
          if (geoRequestRef.current === requestId) setSuggestions([]);
        })
        .finally(() => {
          if (geoRequestRef.current === requestId) setGeoBusy(false);
        });
    }, GEOCODE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [placeQuery, value.place]);

  function openDatePicker() {
    Keyboard.dismiss();
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: dateFromDob(value.dob),
        mode: "date",
        maximumDate: new Date(),
        onChange: (event, date) => {
          if (event.type === "set" && date) {
            onChange({ ...value, dob: dobFromDate(date) });
          }
        },
      });
      return;
    }
    setIosPicker((p) => (p === "date" ? null : "date"));
  }

  function openTimePicker() {
    Keyboard.dismiss();
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: dateFromTob(value.tob),
        mode: "time",
        is24Hour: true,
        onChange: (event, date) => {
          if (event.type === "set" && date) {
            onChange({ ...value, tob: tobFromDate(date) });
          }
        },
      });
      return;
    }
    setIosPicker((p) => (p === "time" ? null : "time"));
  }

  /** Time picker for "Around a time…" (±30 minutes). */
  function openAroundPicker() {
    Keyboard.dismiss();
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({
        value: dateFromTob(value.aroundTob ?? DEFAULT_TOB),
        mode: "time",
        is24Hour: true,
        onChange: (event, date) => {
          if (event.type === "set" && date) {
            onChange({ ...value, rough: "around", aroundTob: tobFromDate(date) });
          }
        },
      });
      return;
    }
    setIosPicker((p) => (p === "around" ? null : "around"));
  }

  function pickPlace(s: GeoPlace) {
    onChange({ ...value, place: s });
    setPlaceQuery(s.label);
    setSuggestions([]);
    Keyboard.dismiss();
  }

  function onQueryChange(text: string) {
    setPlaceQuery(text);
    if (value.place && text !== value.place.label) {
      onChange({ ...value, place: null });
    }
  }

  const fieldStyle = [
    styles.field,
    { borderColor: colors.line, backgroundColor: colors.inputBg },
  ];
  const hi = lang === "hi";
  const tr = (en: string, h: string) => (hi ? h : en);
  const approx = roughWindow(value);

  async function applyCoordinates() {
    const lat = Number(latText.replace(",", "."));
    const lng = Number(lngText.replace(",", "."));
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      setCoordError(
        tr(
          "Latitude is between −90 and 90; longitude between −180 and 180.",
          "अक्षांश −90 से 90 के बीच और देशांतर −180 से 180 के बीच होता है।"
        )
      );
      return;
    }
    if (!value.dob) {
      // The offset (and any historical change to it) depends on the date.
      setCoordError(
        tr(
          "Add the date of birth first: the time zone’s offset depends on it.",
          "पहले जन्म तिथि जोड़ें: समय क्षेत्र का अंतर उसी पर निर्भर करता है।"
        )
      );
      return;
    }
    setCoordError(null);
    setCoordBusy(true);
    const label = formatCoords(lat, lng);
    try {
      const r = await astrologyApi.resolveBirth({
        dob: value.dob,
        tob: value.tobUnknown ? null : value.tob,
        tobUnknown: value.tobUnknown,
        lat,
        lng,
        placeLabel: label,
      });
      const place: GeoPlace = { label, lat, lng, ianaTz: r.ianaTz, utcOffsetMinutes: r.utcOffsetMinutes };
      onChange({ ...value, place });
      setPlaceQuery(label);
      setSuggestions([]);
      setCoordsOpen(false);
    } catch {
      setCoordError(tr("Couldn’t find the time zone. Check the numbers.", "समय क्षेत्र नहीं मिला। अंक जाँचें।"));
    } finally {
      setCoordBusy(false);
    }
  }

  const noMatch = !geoBusy && !value.place && placeQuery.trim().length >= 3 && suggestions.length === 0;

  return (
    <View style={{ gap: 10 }}>
      <Text variant="label">{t("astroDob")}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("astroDob")}
        onPress={openDatePicker}
        style={fieldStyle}
      >
        <Icon name="calendar" size={18} color={colors.textMuted} />
        <Text variant="body" style={!value.dob ? { color: colors.textMuted } : null}>
          {value.dob ? formatDobDisplay(value.dob, lang) : t("astroSelectDate")}
        </Text>
      </Pressable>
      {Platform.OS === "ios" && iosPicker === "date" ? (
        <View style={[styles.pickerPanel, { borderColor: colors.line, backgroundColor: colors.field }]}>
          <DateTimePicker
            key="astro-dob"
            value={dateFromDob(value.dob)}
            mode="date"
            display="spinner"
            maximumDate={new Date()}
            themeVariant={mode}
            onChange={(_event, date) => {
              if (date) onChange({ ...value, dob: dobFromDate(date) });
            }}
          />
          <Button label={t("astroPickerDone")} variant="secondary" onPress={() => setIosPicker(null)} />
        </View>
      ) : null}

      {/* Time of birth: "I know it" or "Not sure or unknown" (noon, approximate). */}
      <Text variant="label" style={{ marginTop: 8 }}>
        {t("astroTob")}
      </Text>
      <ChipWrap>
        <Chip
          testID="tob-known"
          label={tr("I know it", "मुझे पता है")}
          selected={!value.tobUnknown}
          onPress={() => onChange({ ...value, tobUnknown: false })}
        />
        <Chip
          testID="tob-unknown"
          label={tr("Not sure or unknown", "पक्का नहीं या पता नहीं")}
          selected={value.tobUnknown}
          onPress={() => {
            setIosPicker((p) => (p === "time" ? null : p));
            onChange({ ...value, tobUnknown: true });
          }}
        />
      </ChipWrap>
      {!value.tobUnknown ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("astroTob")}
            onPress={openTimePicker}
            style={fieldStyle}
          >
            <Icon name="clock" size={18} color={colors.textMuted} />
            <Text variant="body">{value.tob || t("astroSelectTime")}</Text>
          </Pressable>
          {Platform.OS === "ios" && iosPicker === "time" ? (
            <View style={[styles.pickerPanel, { borderColor: colors.line, backgroundColor: colors.field }]}>
              <DateTimePicker
                key="astro-tob"
                value={dateFromTob(value.tob)}
                mode="time"
                display="spinner"
                // Explicit range: Fabric recycles the date picker's
                // maximumDate into this view as Unix epoch (5:30 AM IST)
                // when maximumDate is omitted.
                minimumDate={new Date(1800, 0, 1)}
                maximumDate={new Date(2100, 11, 31)}
                themeVariant={mode}
                onChange={(_event, date) => {
                  if (date) onChange({ ...value, tob: tobFromDate(date) });
                }}
              />
              <Button label={t("astroPickerDone")} variant="secondary" onPress={() => setIosPicker(null)} />
            </View>
          ) : null}
          <Text variant="muted">
            {tr(
              "From a birth certificate if you can. A few minutes can change the ascendant.",
              "हो सके तो जन्म प्रमाणपत्र से। कुछ मिनट भी लग्न बदल सकते हैं।"
            )}
          </Text>
        </>
      ) : (
        <>
          <View style={[styles.field, { borderColor: colors.line, backgroundColor: colors.raised }]}>
            <Icon name="clock" size={18} color={colors.textMuted} />
            <Text variant="body" style={{ flex: 1 }}>
              {approx
                ? tr(
                    `Drawn for ${approx.middle}; checked across ${shiftTob(approx.middle, -approx.halfMinutes)}–${shiftTob(approx.middle, approx.halfMinutes)}`,
                    `${approx.middle} के लिए बनाई जाएगी; ${shiftTob(approx.middle, -approx.halfMinutes)}–${shiftTob(approx.middle, approx.halfMinutes)} तक जाँची जाएगी`
                  )
                : tr("12:00 PM · noon, used by default", "दोपहर 12:00 · डिफ़ॉल्ट रूप से")}
            </Text>
          </View>
          <Text variant="label" style={{ marginTop: 4 }}>
            {tr("Roughly when?", "मोटे तौर पर कब?")}
          </Text>
          <Text variant="muted">{tr("Even a part of the day is enough.", "दिन का हिस्सा भी काफ़ी है।")}</Text>
          <ChipWrap>
            {[
              ...PARTS_OF_DAY.map((p) => ({ id: p.id as RoughTime, label: hi ? p.hi : p.en })),
              { id: "around" as RoughTime, label: tr("Around a time…", "लगभग किसी समय…") },
              { id: "none" as RoughTime, label: tr("No idea", "बिल्कुल पता नहीं") },
            ].map((opt) => (
              <Chip
                key={opt.id}
                testID={`tob-rough-${opt.id}`}
                label={opt.label}
                size="small"
                selected={(value.rough ?? "none") === opt.id}
                onPress={() => {
                  onChange({ ...value, rough: opt.id });
                  if (opt.id === "around") openAroundPicker();
                }}
              />
            ))}
          </ChipWrap>
          {value.rough === "around" ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={tr("Rough time (±30 minutes)", "लगभग समय (±30 मिनट)")}
              onPress={openAroundPicker}
              style={fieldStyle}
            >
              <Icon name="clock" size={18} color={colors.textMuted} />
              <Text variant="body">{tr(`Around ${value.aroundTob ?? DEFAULT_TOB}`, `लगभग ${value.aroundTob ?? DEFAULT_TOB}`)}</Text>
            </Pressable>
          ) : null}
          {Platform.OS === "ios" && iosPicker === "around" ? (
            <View style={[styles.pickerPanel, { borderColor: colors.line, backgroundColor: colors.field }]}>
              <DateTimePicker
                key="astro-around"
                value={dateFromTob(value.aroundTob ?? DEFAULT_TOB)}
                mode="time"
                display="spinner"
                minimumDate={new Date(1800, 0, 1)}
                maximumDate={new Date(2100, 11, 31)}
                themeVariant={mode}
                onChange={(_event, date) => {
                  if (date) onChange({ ...value, rough: "around", aroundTob: tobFromDate(date) });
                }}
              />
              <Button label={t("astroPickerDone")} variant="secondary" onPress={() => setIosPicker(null)} />
            </View>
          ) : null}
          <View style={[styles.note, { backgroundColor: colors.raised }]}>
            <Icon name="info" size={18} color={colors.tealGlow} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text variant="head" style={{ fontSize: 15 }}>
                {tr("Birth time matters for accuracy", "सटीकता के लिए जन्म समय ज़रूरी है")}
              </Text>
              <Text variant="soft" style={{ fontSize: 14, lineHeight: hi ? 24 : 20 }}>
                {tr(
                  "Without the time, some details can’t be read: the ascendant and houses, the navamsa ascendant, KP timing, and usually the dasha dates. Planet signs and the links between planets stay the same all day, so those readings stay. A birth certificate, a hospital record or an elder in the family often knows.",
                  "समय के बिना कुछ बातें नहीं पढ़ी जा सकतीं: लग्न और भाव, नवांश लग्न, KP समय, और अक्सर दशा की तिथियाँ। ग्रहों की राशियाँ और ग्रहों के आपसी संबंध पूरे दिन वही रहते हैं, इसलिए वे पठन बने रहते हैं। जन्म प्रमाणपत्र, अस्पताल का रिकॉर्ड या परिवार के कोई बड़े अक्सर जानते हैं।"
                )}
              </Text>
            </View>
          </View>
        </>
      )}

      <Text variant="label" style={{ marginTop: 8 }}>
        {t("astroPlace")}
      </Text>
      <View style={[styles.field, { borderColor: noMatch ? colors.brassOutline : colors.line, backgroundColor: colors.inputBg }]}>
        <Icon name="search" size={18} color={colors.textMuted} />
        <TextInput
          value={placeQuery}
          onChangeText={onQueryChange}
          placeholder={t("astroPlacePh")}
          placeholderTextColor={colors.textMuted}
          autoCorrect={false}
          accessibilityLabel={t("astroPlace")}
          {...fieldInputProps}
          style={[styles.input, { flex: 1, color: colors.text, minHeight: 50 }]}
        />
        {geoBusy ? <ActivityIndicator color={colors.brass} /> : null}
      </View>
      {suggestions.length ? (
        <View style={[styles.suggestions, { backgroundColor: colors.field, borderColor: colors.cardEdge }]}>
          {suggestions.map((s, i) => (
            <Pressable
              key={`${s.lat}-${s.lng}-${s.label}`}
              accessibilityRole="button"
              onPress={() => pickPlace(s)}
              style={({ pressed }) => [
                styles.suggest,
                i > 0 && { borderTopWidth: 1, borderTopColor: colors.hairline },
                pressed && { backgroundColor: colors.surfaceHover },
              ]}
            >
              <Icon name="pin" size={18} color={colors.tealGlow} />
              <Text variant="body" style={{ flex: 1 }}>
                {s.label}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {value.place ? (
        <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
          <Icon name="globe" size={16} color={colors.tealGlow} />
          <Text variant="muted" style={{ flex: 1 }}>
            {formatCoords(value.place.lat, value.place.lng)} · {value.place.ianaTz}
            {value.place.utcOffsetMinutes != null ? `, UTC${formatOffset(value.place.utcOffsetMinutes)}` : ""}
          </Text>
        </View>
      ) : noMatch ? (
        <View style={{ gap: 4 }}>
          <Text variant="head" style={{ fontSize: 15 }}>
            {tr("No place by that name", "इस नाम की कोई जगह नहीं")}
          </Text>
          <Text variant="muted">
            {tr(
              "Check the spelling, or search for the nearest town or district. A nearby town gives the same chart.",
              "वर्तनी जाँचें, या पास का कस्बा या ज़िला खोजें। पास का कस्बा वही कुंडली देता है।"
            )}
          </Text>
        </View>
      ) : (
        <Text variant="muted">{t("astroPlaceHint")}</Text>
      )}

      {/* Birthplace not listed: coordinates; the time zone comes from them. */}
      {!value.place || coordsOpen ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: coordsOpen }}
          onPress={() => setCoordsOpen((o) => !o)}
          style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6 }}
        >
          <Text variant="link">{tr("Or enter its coordinates", "या उसके निर्देशांक डालें")}</Text>
          <Icon name={coordsOpen ? "chevronUp" : "chevronDown"} size={16} color={colors.brassSoft} />
        </Pressable>
      ) : null}
      {coordsOpen ? (
        <View style={[styles.coords, { backgroundColor: colors.field, borderColor: colors.cardEdge }]}>
          <Text variant="muted">
            {tr("In a maps app, press and hold the place to see them.", "मैप ऐप में जगह को दबाए रखें, निर्देशांक दिख जाएँगे।")}
          </Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Field
                label={tr("Latitude", "अक्षांश")}
                value={latText}
                onChangeText={setLatText}
                keyboardType="numbers-and-punctuation"
                placeholder="26.9124"
              />
            </View>
            <View style={{ flex: 1 }}>
              <Field
                label={tr("Longitude", "देशांतर")}
                value={lngText}
                onChangeText={setLngText}
                keyboardType="numbers-and-punctuation"
                placeholder="75.7873"
              />
            </View>
          </View>
          {coordError ? (
            <Text variant="muted" color={colors.danger}>
              {coordError}
            </Text>
          ) : (
            <Text variant="muted">
              {tr(
                "The time zone comes from the coordinates. Historical changes are applied for the birth date.",
                "समय क्षेत्र निर्देशांकों से आता है। जन्म तिथि के लिए ऐतिहासिक बदलाव लागू होते हैं।"
              )}
            </Text>
          )}
          <Button
            variant="secondary"
            label={tr("Use these coordinates", "ये निर्देशांक इस्तेमाल करें")}
            loading={coordBusy}
            disabled={!latText.trim() || !lngText.trim()}
            onPress={() => void applyCoordinates()}
          />
        </View>
      ) : null}
    </View>
  );
}

/** 26.9124, 75.7873 → "26.91° N, 75.79° E" */
export function formatCoords(lat: number, lng: number): string {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lng >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(2)}° ${ns}, ${Math.abs(lng).toFixed(2)}° ${ew}`;
}

function formatOffset(min: number): string {
  const sign = min >= 0 ? "+" : "−";
  const a = Math.abs(min);
  return `${sign}${String(Math.floor(a / 60)).padStart(2, "0")}:${String(a % 60).padStart(2, "0")}`;
}

const styles = StyleSheet.create({
  field: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: radii.field,
    paddingHorizontal: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  note: {
    flexDirection: "row",
    gap: 12,
    padding: 14,
    borderRadius: radii.lg,
  },
  suggestions: {
    borderRadius: radii.lg,
    borderWidth: 1,
    overflow: "hidden",
  },
  coords: {
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    gap: 12,
  },
  input: {
    fontFamily: "Sora_400Regular",
    fontSize: 16,
  },
  pickerPanel: {
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: radii.lg,
    padding: spacing.sm,
    gap: spacing.xs,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  suggest: {
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
});
