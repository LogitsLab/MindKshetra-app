import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Page, PageTitle } from "@/components/Page";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Sheet } from "@/components/Sheet";
import { AuthPanel } from "@/components/auth/AuthPanel";
import { Chip, ChipWrap, Field, Note } from "@/components/ui";
import { BirthDetailsForm } from "@/components/astrology/BirthDetailsForm";
import { birthPayloadFromDetails, emptyBirthDetails, hasValidDob, type BirthDetails } from "@/components/astrology/birthDetails";
import { fieldInputProps } from "@/components/KeyboardForm";
import { astrologyApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { forgetMemberChart } from "@/hooks/useMemberChart";
import { useTr } from "@/hooks/useYou";
import { relationLabel } from "@/data/jyotishNames";
import { clearPendingAstroSave, setPendingAstroSave } from "@/storage/local";
import { dayMonth } from "@/utils/dates";

/**
 * Birth details (design v3: BirthForm, BirthPlace, BirthPlaceNone, Casting,
 * ChartSaveSheet). New charts and edits (?edit=<member id>). Saving needs an
 * account; without one the chart can still be looked at, unsaved.
 */
const RELATIONS = ["self", "spouse", "child", "friend", "other"] as const;
const GENDERS: Array<[string | null, string, string]> = [
  [null, "Prefer not to say", "बताना नहीं चाहते"],
  ["female", "Female", "महिला"],
  ["male", "Male", "पुरुष"],
  ["other", "Other", "अन्य"],
];

export default function BirthFormScreen() {
  const router = useRouter();
  const tr = useTr();
  const { lang } = useLanguage();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ edit?: string }>();
  const editId = typeof params.edit === "string" && params.edit ? params.edit : null;
  const { isSignedIn, isAnonymous } = useAuth();
  const member = isSignedIn && !isAnonymous;

  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState<string>("self");
  const [gender, setGender] = useState<string | null>(null);
  const [details, setDetails] = useState<BirthDetails>(emptyBirthDetails);
  const [loaded, setLoaded] = useState(!editId);
  const [casting, setCasting] = useState(false);
  const [castStep, setCastStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const cancelled = useRef(false);

  useEffect(() => {
    if (!editId) return;
    let alive = true;
    astrologyApi
      .member(editId)
      .then(({ member: m }) => {
        if (!alive) return;
        setName(m.name);
        setRelationship(m.relationship ?? "self");
        setDetails({
          ...emptyBirthDetails,
          dob: m.dob,
          tob: m.tob ? m.tob.slice(0, 5) : emptyBirthDetails.tob,
          tobUnknown: Boolean(m.tobUnknown),
          place:
            m.placeLabel && m.lat != null && m.lng != null
              ? { label: m.placeLabel, lat: m.lat, lng: m.lng, ianaTz: m.ianaTz ?? "Asia/Kolkata" }
              : null,
        });
      })
      .catch(() => setError(tr("Couldn’t load these birth details.", "ये जन्म विवरण लोड नहीं हो सके।")))
      .finally(() => alive && setLoaded(true));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId]);

  // The casting lines advance while the engine works.
  useEffect(() => {
    if (!casting) return;
    setCastStep(0);
    const a = setTimeout(() => setCastStep(1), 700);
    const b = setTimeout(() => setCastStep(2), 1500);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [casting]);

  const payload = () => {
    const birth = birthPayloadFromDetails(details);
    if (!birth) {
      setError(
        hasValidDob(details)
          ? tr("Choose the place of birth.", "जन्म स्थान चुनें।")
          : tr("Choose the date of birth.", "जन्म तिथि चुनें।")
      );
      return null;
    }
    if (!name.trim()) {
      setError(tr("Add a name for this chart.", "इस कुंडली के लिए एक नाम जोड़ें।"));
      return null;
    }
    const body: Record<string, unknown> = { name: name.trim(), relationship, ...(gender ? { gender } : {}), ...birth };
    return body;
  };

  async function cast() {
    setError(null);
    const body = payload();
    if (!body) return;
    if (!member) {
      setSaveOpen(true);
      return;
    }
    cancelled.current = false;
    setCasting(true);
    try {
      if (editId) {
        await astrologyApi.updateMember(editId, body);
        forgetMemberChart(editId);
        if (!cancelled.current) router.replace(`/astrology/members/${editId}`);
      } else {
        const res = await astrologyApi.createMember(body);
        if (!cancelled.current) router.replace(`/astrology/members/${res.member.id}`);
      }
    } catch (e) {
      if (!cancelled.current) setError((e as Error).message || tr("Couldn’t cast the chart. Try again.", "कुंडली नहीं बन सकी। फिर कोशिश करें।"));
    } finally {
      setCasting(false);
    }
  }

  async function keepForAfterSignIn() {
    const body = payload();
    if (!body) return;
    await setPendingAstroSave({
      name: String(body.name),
      relationship: String(body.relationship),
      dob: String(body.dob),
      tob: (body.tob as string | null) ?? null,
      tobUnknown: Boolean(body.tobUnknown),
      tobPrecision: body.tobPrecision as "exact" | "approx" | "unknown" | undefined,
      tobWindowMinutes: body.tobWindowMinutes as number | undefined,
      gender: gender,
      placeLabel: String(body.placeLabel),
      lat: Number(body.lat),
      lng: Number(body.lng),
      ianaTz: String(body.ianaTz),
      ...(typeof body.utcOffsetMinutes === "number" ? { utcOffsetMinutes: body.utcOffsetMinutes } : {}),
    });
  }

  if (casting) {
    const place = details.place?.label.split(",")[0] ?? "";
    const lines = [
      tr(
        `Placing the planets for ${details.dob ? dayMonth(details.dob, "en", true) : ""}${details.tobUnknown ? "" : `, ${details.tob}`}`,
        `${details.dob ? dayMonth(details.dob, "hi", true) : ""}${details.tobUnknown ? "" : `, ${details.tob}`} के लिए ग्रह रखे जा रहे हैं`
      ),
      tr(`Finding the ascendant over ${place}`, `${place} के ऊपर लग्न खोजा जा रहा है`),
      tr("Setting the dasha clock from the Moon", "चन्द्र से दशा की घड़ी मिलाई जा रही है"),
    ];
    return (
      <Screen testID="screen-casting" padded atmosphere="strong">
        <View style={styles.casting}>
          <ActivityIndicator color={colors.brass} />
          <Text variant="display" style={{ textAlign: "center", marginTop: 20 }}>
            {tr(`Casting ${name.trim() || "the"}’s chart`, `${name.trim() || ""} की कुंडली बन रही है`)}
          </Text>
          <View style={{ gap: 10, marginTop: 20 }}>
            {lines.map((l, i) => (
              <Text key={l} variant="soft" color={i <= castStep ? colors.text : colors.textMuted} style={{ textAlign: "center" }}>
                {l}
              </Text>
            ))}
          </View>
          <Text variant="muted" style={{ marginTop: 24 }}>
            Swiss Ephemeris · {tr("Lahiri ayanamsa", "लाहिड़ी अयनांश")}
          </Text>
        </View>
        <Button
          variant="text"
          label={tr("Cancel", "रद्द करें")}
          onPress={() => {
            cancelled.current = true;
            setCasting(false);
          }}
        />
      </Screen>
    );
  }

  return (
    <Page
      testID="screen-birth-form"
      leading="close"
      fallback="/(tabs)/astrology"
      keyboard
      footer={
        <Button
          testID="birth-cast"
          label={editId ? tr("Save changes", "बदलाव सहेजें") : tr("Cast the chart", "कुंडली बनाएँ")}
          disabled={!loaded}
          onPress={() => void cast()}
        />
      }
    >
      <PageTitle>{editId ? tr("Edit birth details", "जन्म विवरण बदलें") : tr("Birth details", "जन्म विवरण")}</PageTitle>
      <View style={{ marginTop: 16, gap: 14 }}>
        <Field testID="birth-name" label={tr("Name", "नाम")} value={name} onChangeText={setName} {...fieldInputProps} />
        <View>
          <Text variant="label">{tr("This chart is for", "यह कुंडली किसकी है")}</Text>
          <ChipWrap style={{ marginTop: 8 }}>
            {RELATIONS.map((r) => (
              <Chip key={r} label={relationLabel(r, lang)} selected={relationship === r} onPress={() => setRelationship(r)} />
            ))}
          </ChipWrap>
        </View>
      </View>
      <View style={{ marginTop: 18 }}>
        <BirthDetailsForm value={details} onChange={setDetails} />
      </View>
      <Text variant="label" style={{ marginTop: 18 }}>
        {tr("Gender, optional", "लिंग, वैकल्पिक")}
      </Text>
      <ChipWrap style={{ marginTop: 8 }}>
        {GENDERS.map(([g, en, hi]) => (
          <Chip key={en} label={tr(en, hi)} selected={gender === g} onPress={() => setGender(g)} />
        ))}
      </ChipWrap>
      <Note icon="lock">
        {tr("Only you can see saved charts. Historical time zones are applied for you.", "सहेजी कुंडलियाँ केवल आप देख सकते हैं। ऐतिहासिक समय-क्षेत्र अपने-आप लागू होते हैं।")}
      </Note>
      {error ? (
        <Text variant="soft" color={colors.danger} accessibilityRole="alert" style={{ marginTop: 12 }}>
          {error}
        </Text>
      ) : null}

      <Sheet
        visible={saveOpen}
        onClose={() => {
          // Closed without signing in: nothing is saved behind their back later.
          void clearPendingAstroSave();
          setSaveOpen(false);
        }}
      >
        <AuthPanel
          intent="save"
          title={tr("Keep this chart?", "यह कुंडली रखें?")}
          body={tr(
            "Saving needs a free account, so your charts are there on every device. Only you can see them.",
            "सहेजने के लिए निःशुल्क खाता चाहिए, ताकि आपकी कुंडलियाँ हर डिवाइस पर रहें। इन्हें केवल आप देख सकते हैं।"
          )}
          onSignedIn={() => {
            // The chart kept below is saved as soon as the account is ready.
            setSaveOpen(false);
          }}
          alternative={{
            label: tr("Just look this time", "इस बार बस देखें"),
            onPress: () => {
              void clearPendingAstroSave();
              setSaveOpen(false);
              router.replace("/astrology/incognito");
            },
          }}
        />
        <SaveAfterSignIn onArm={keepForAfterSignIn} />
      </Sheet>
    </Page>
  );
}

/** Arms the pending save the moment the sheet opens, so signing in from it saves the chart. */
function SaveAfterSignIn({ onArm }: { onArm: () => Promise<void> }) {
  useEffect(() => {
    void onArm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

const styles = StyleSheet.create({
  casting: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 12 },
});
