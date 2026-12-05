import React, { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Page, PageTitle } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { FluteSettings } from "@/components/FluteSwitch";
import { Sheet } from "@/components/Sheet";
import { ReadingSettingsSheet } from "@/components/gita/ReadingSettingsSheet";
import { Chip, ChipWrap, ChoiceCard, Group, Row, SectionHeading, Segmented, Toggle } from "@/components/ui";
import { userApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useTextScale } from "@/context/TextScaleContext";
import { useTheme } from "@/context/ThemeContext";
import { useNotifications } from "@/hooks/useNotifications";
import { usePanchangCity } from "@/hooks/usePanchangCity";
import { useReadingPrefs, type VerseOpenPref } from "@/hooks/useReadingPrefs";
import { useNum, useTr } from "@/hooks/useYou";
import {
  EMPTY_PERSONALIZATION,
  GOALS,
  ONBOARDING_VERSION,
  PERSONALIZATION_STORAGE_KEY,
  type GoalId,
  type GuidanceStyleId,
  type PersonalizationDraft,
} from "@/data/personalization";
import { setUsageCounts, usageCountsAllowed } from "@/storage/local";
import { getAppVersion } from "@/utils/appVersion";
import { exportMyData } from "@/utils/exportData";

/**
 * Settings (design v3: Settings). Language, appearance, sound, the choices
 * from the first day, reading, practice, privacy and the account. Every
 * change saves as it is made.
 */
const TIMES = [
  { minutes: 5, en: "5 min", hi: "५ मि" },
  { minutes: 10, en: "10 min", hi: "१० मि" },
  { minutes: 20, en: "20 min", hi: "२० मि" },
  { minutes: 30, en: "30 min", hi: "३० मि" },
  { minutes: 60, en: "1 hr+", hi: "१ घं+" },
] as const;

const sentence = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

export default function SettingsScreen() {
  const router = useRouter();
  const tr = useTr();
  const num = useNum();
  const { lang, setLang } = useLanguage();
  const { preference, setPreference } = useTheme();
  const { scale } = useTextScale();
  const { prefs, update } = useReadingPrefs();
  const { city } = usePanchangCity();
  const { user, isSignedIn, isAnonymous } = useAuth();
  const notifications = useNotifications();
  const member = isSignedIn && !isAnonymous;

  const [draft, setDraft] = useState<PersonalizationDraft>({ ...EMPTY_PERSONALIZATION, preferredLanguage: lang });
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [readingOpen, setReadingOpen] = useState(false);
  const [usage, setUsage] = useState(usageCountsAllowed());
  const [saveError, setSaveError] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(PERSONALIZATION_STORAGE_KEY);
        if (raw && alive) setDraft((d) => ({ ...d, ...(JSON.parse(raw) as Partial<PersonalizationDraft>) }));
      } catch {
        /* keep defaults */
      }
      if (!member) return;
      try {
        const p = await userApi.preferences();
        if (!alive) return;
        setDraft((d) => ({
          ...d,
          goals: Array.isArray(p.goals) ? (p.goals as GoalId[]) : d.goals,
          dailyTimeMinutes: typeof p.dailyTimeMinutes === "number" ? p.dailyTimeMinutes : d.dailyTimeMinutes,
          guidanceStyle: (p.guidanceStyle as GuidanceStyleId | null) ?? d.guidanceStyle,
          displayName: typeof p.displayName === "string" ? p.displayName : d.displayName,
        }));
      } catch {
        /* the phone's copy stands */
      }
    })();
    return () => {
      alive = false;
    };
  }, [member]);

  /** Saves one change on this phone and, for members, to the account. */
  const savePractice = useCallback(
    async (patch: Partial<PersonalizationDraft>) => {
      const next = { ...draft, ...patch, preferredLanguage: lang, skipped: false };
      setDraft(next);
      setSaveError(false);
      try {
        await AsyncStorage.setItem(
          PERSONALIZATION_STORAGE_KEY,
          JSON.stringify({ ...next, onboardingVersion: ONBOARDING_VERSION })
        );
        if (member) await userApi.updatePreferences({ ...patch, onboardingVersion: ONBOARDING_VERSION });
      } catch {
        setSaveError(true);
      }
    },
    [draft, lang, member]
  );

  const changeLanguage = (v: "en" | "hi") => {
    setLang(v);
    if (member) void userApi.updatePreferences({ preferredLanguage: v }).catch(() => undefined);
  };

  const goalLabel = (id: GoalId) => {
    const g = GOALS.find((x) => x.id === id);
    if (!g) return id;
    return lang === "hi" ? g.hi : sentence(g.en);
  };

  const scaleLabel =
    scale === "sm" ? tr("Small", "छोटा") : scale === "lg" ? tr("Large", "बड़ा") : tr("Medium", "मध्यम");
  const scriptLabel =
    prefs.script === "devanagari"
      ? tr("Devanagari", "देवनागरी")
      : prefs.script === "iast"
        ? "IAST"
        : tr("Devanagari + IAST", "देवनागरी + IAST");
  const notifValue = notifications.loaded
    ? notifications.onCount > 0
      ? tr(`${notifications.onCount} on`, `${num(notifications.onCount)} चालू`)
      : tr("Off", "बंद")
    : undefined;
  const cityName = lang === "hi" ? city.nameHi ?? city.name : city.name;

  return (
    <Page testID="screen-settings" fallback="/profile">
      <PageTitle>{tr("Settings", "सेटिंग्स")}</PageTitle>

      <SectionHeading title={tr("Language", "भाषा")} />
      <Segmented
        options={[
          { value: "en", label: "English" },
          { value: "hi", label: "हिंदी" },
        ]}
        value={lang}
        onChange={(v) => changeLanguage(v as "en" | "hi")}
      />
      <Text variant="muted" style={styles.note}>
        {tr(
          "Everything is written in both languages, side by side. Nothing is machine-translated.",
          "सब कुछ दोनों भाषाओं में साथ-साथ लिखा गया है। कुछ भी मशीन-अनुवाद नहीं।"
        )}
      </Text>

      <SectionHeading title={tr("Appearance", "रूप-रंग")} />
      <Segmented
        options={[
          { value: "system", label: tr("System", "सिस्टम") },
          { value: "light", label: tr("Light", "हल्का") },
          { value: "dark", label: tr("Dark", "गहरा") },
        ]}
        value={preference}
        onChange={(v) => setPreference(v as "system" | "light" | "dark")}
      />
      <Text variant="muted" style={styles.note} testID="settings-theme">
        {tr(
          "System follows your phone, light by day and dark by night if your phone does.",
          "सिस्टम आपके फ़ोन के अनुसार चलता है, फ़ोन चाहे तो दिन में हल्का और रात में गहरा।"
        )}
      </Text>

      <FluteSettings />

      <SectionHeading title={tr("Your practice", "आपका अभ्यास")} />
      <Text variant="label">{tr("What brings you here", "आप यहाँ क्यों आए हैं")}</Text>
      <ChipWrap style={styles.controlGap}>
        {draft.goals.map((g) => (
          <Chip key={g} label={goalLabel(g)} selected onPress={() => setGoalsOpen(true)} />
        ))}
        <Chip testID="settings-goals" icon="pencil" label={tr("Change", "बदलें")} onPress={() => setGoalsOpen(true)} />
      </ChipWrap>

      <Text variant="label" style={styles.labelGap}>
        {tr("Time each day", "प्रतिदिन समय")}
      </Text>
      <Segmented
        style={styles.controlGap}
        options={TIMES.map((t) => ({ value: String(t.minutes), label: tr(t.en, t.hi) }))}
        value={String(draft.dailyTimeMinutes ?? 10)}
        onChange={(v) => void savePractice({ dailyTimeMinutes: Number(v) })}
      />

      <Text variant="label" style={styles.labelGap}>
        {tr("How we guide you", "मार्गदर्शन का ढंग")}
      </Text>
      <Segmented
        style={styles.controlGap}
        options={[
          { value: "balanced", label: tr("Balanced", "संतुलित") },
          { value: "gita_first", label: tr("Gita first", "गीता पहले") },
          { value: "practice_first", label: tr("Practice first", "अभ्यास पहले") },
        ]}
        value={draft.guidanceStyle ?? "balanced"}
        onChange={(v) => void savePractice({ guidanceStyle: v as GuidanceStyleId })}
      />

      <Text variant="label" style={styles.labelGap}>
        {tr("How verses open", "श्लोक कैसे खुलें")}
      </Text>
      <Segmented
        style={styles.controlGap}
        options={[
          { value: "plain", label: tr("Plain words", "सरल शब्द") },
          { value: "meaning", label: tr("Meaning", "अर्थ") },
          { value: "commentary", label: tr("Commentaries", "व्याख्याएँ") },
        ]}
        value={prefs.open}
        onChange={(v) => update({ open: v as VerseOpenPref })}
      />
      <Text variant="muted" style={styles.note}>
        {tr(
          "These are the choices from your first day. Change them whenever your practice changes.",
          "ये आपके पहले दिन के चुनाव हैं। अभ्यास बदले तो इन्हें कभी भी बदलें।"
        )}
      </Text>
      {saveError ? (
        <Text variant="muted" accessibilityRole="alert" style={styles.note}>
          {tr(
            "Saved on this phone. Your account will catch up when you are online.",
            "इस फ़ोन पर सहेजा गया। ऑनलाइन होने पर आपका खाता भी अपडेट होगा।"
          )}
        </Text>
      ) : null}

      <SectionHeading title={tr("Reading", "पठन")} />
      <Group>
        <Row icon="textSize" title={tr("Text size", "अक्षर आकार")} value={scaleLabel} onPress={() => setReadingOpen(true)} />
        <Row icon="book" title={tr("Script", "लिपि")} value={scriptLabel} onPress={() => setReadingOpen(true)} />
        <View style={styles.toggleRow}>
          <Text variant="body" style={{ flex: 1 }}>
            {tr("Keep screen awake while reading", "पढ़ते समय स्क्रीन चालू रखें")}
          </Text>
          <Toggle
            value={prefs.keepAwake}
            onValueChange={(v) => update({ keepAwake: v })}
            label={tr("Keep screen awake", "स्क्रीन चालू रखें")}
          />
        </View>
      </Group>

      <SectionHeading title={tr("Practice", "अभ्यास")} />
      <Group>
        <Row
          icon="bell"
          title={tr("Notifications", "सूचनाएँ")}
          value={notifValue}
          testID="settings-notifications"
          onPress={() => router.push("/account/notifications")}
        />
        <Row
          icon="pin"
          title={tr("Panchang city", "पंचांग का शहर")}
          value={cityName}
          testID="settings-panchang-city"
          onPress={() => router.push("/panchang-city")}
        />
        <Row
          icon="pulse"
          title={tr("Motion", "गति")}
          subtitle={tr("Reduced motion turns every animation off", "कम गति हर एनिमेशन बंद कर देती है")}
          value={tr("As your phone", "फ़ोन के अनुसार")}
          chevron={false}
        />
      </Group>

      <SectionHeading title={tr("Privacy and data", "निजता और डेटा")} />
      <Group>
        <View style={styles.toggleRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="body">{tr("Usage counts", "उपयोग गणना")}</Text>
            <Text variant="muted">
              {tr("First-party only, no IP address or device ID", "केवल अपनी, न IP पता न डिवाइस ID")}
            </Text>
          </View>
          <Toggle
            value={usage}
            onValueChange={(v) => {
              setUsage(v);
              void setUsageCounts(v);
            }}
            label={tr("Usage counts", "उपयोग गणना")}
          />
        </View>
        {member ? (
          <Row
            icon="download"
            title={tr("Download my data", "मेरा डेटा डाउनलोड करें")}
            testID="settings-export"
            onPress={() => void exportMyData().catch(() => undefined)}
          />
        ) : null}
        <Row icon="shield" title={tr("Privacy, plainly", "निजता, साफ़-साफ़")} testID="settings-privacy" onPress={() => router.push("/privacy")} />
      </Group>

      <SectionHeading title={tr("Account", "खाता")} />
      <Group>
        <Row
          icon="user"
          title={tr("Account", "खाता")}
          value={member ? user?.email ?? undefined : isSignedIn ? tr("Guest", "अतिथि") : tr("Sign in", "साइन इन")}
          testID="settings-account"
          onPress={() => router.push("/account")}
        />
        <Row
          icon="info"
          title={tr("About MindKshetra", "MindKshetra के बारे में")}
          value={tr(`Version ${getAppVersion()}`, `संस्करण ${num(getAppVersion())}`)}
          testID="settings-about"
          onPress={() => router.push({ pathname: "/support", params: { view: "about" } })}
        />
      </Group>

      <ReadingSettingsSheet visible={readingOpen} onClose={() => setReadingOpen(false)} />

      <Sheet
        visible={goalsOpen}
        onClose={() => setGoalsOpen(false)}
        title={tr("What brings you here", "आप यहाँ क्यों आए हैं")}
      >
        <View style={{ gap: 10 }}>
          {GOALS.map((g) => {
            const on = draft.goals.includes(g.id);
            return (
              <ChoiceCard
                key={g.id}
                role="checkbox"
                title={lang === "hi" ? g.hi : sentence(g.en)}
                selected={on}
                onPress={() =>
                  void savePractice({
                    goals: on ? draft.goals.filter((x) => x !== g.id) : [...draft.goals, g.id],
                  })
                }
              />
            );
          })}
        </View>
        <Button style={{ marginTop: 16 }} label={tr("Done", "हो गया")} onPress={() => setGoalsOpen(false)} />
      </Sheet>
    </Page>
  );
}

const styles = StyleSheet.create({
  note: { marginTop: 10 },
  labelGap: { marginTop: 18 },
  controlGap: { marginTop: 8 },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
});
