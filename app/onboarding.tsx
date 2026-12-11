import React, { useCallback, useEffect, useState } from "react";
import { BackHandler, Image, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Redirect, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Screen } from "@/components/Screen";
import { DockedBar } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { BrandMark } from "@/components/BrandMark";
import { GoalIcon } from "@/components/GoalIcon";
import { Icon } from "@/components/Icon";
import { AuthPanel } from "@/components/auth/AuthPanel";
import { OnboardingBackdrop } from "@/components/onboarding/OnboardingBackdrop";
import { OnboardingProgress } from "@/components/onboarding/OnboardingProgress";
import { Chip, ChipWrap, ChoiceCard, Field, IconButton, PaintingCard, Segmented } from "@/components/ui";
import { KeyboardFormScroll, fieldInputProps } from "@/components/KeyboardForm";
import { notificationPrefsApi, userApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { useTheme } from "@/context/ThemeContext";
import { useReadingPrefs, type VerseOpenPref } from "@/hooks/useReadingPrefs";
import { useTr } from "@/hooks/useYou";
import {
  EMPTY_PERSONALIZATION,
  GOALS,
  ONBOARDING_VERSION,
  PERSONALIZATION_STORAGE_KEY,
  type GoalId,
  type GuidanceStyleId,
  type PersonalizationDraft,
} from "@/data/personalization";
import { getPushPermission, pushSupported, registerPush, requestPushPermission } from "@/notifications/push";
import { getNotifPromptState, setNotifPromptState } from "@/storage/local";
import { images } from "@/theme/assets";
import { hourLabel } from "@/utils/dates";

/**
 * First run (design v3: OnbWelcome → OnbGoals → OnbScene → OnbKnow → OnbTime →
 * OnbReminder (+ OnbNotify, OnbNotifyOff) → OnbSetup → OnbSave, OnbGuestFailed).
 * Eight steps; the optional ones say so. Skip intro goes straight to Today.
 */
const STEPS = ["welcome", "goals", "scene", "know", "time", "reminder", "setup", "save"] as const;
type Step = (typeof STEPS)[number];
const OPTIONAL: Step[] = ["know", "reminder"];

type Know = "new" | "little" | "close";
type Reminder = "morning" | "evening" | "custom" | "none";

const GOAL_LABEL: Record<GoalId, [string, string]> = {
  inner_peace: ["Inner peace", "आंतरिक शांति"],
  stress_relief: ["Stress relief", "तनाव मुक्ति"],
  self_realization: ["Self-realization", "आत्म-साक्षात्कार"],
  devotion: ["Devotion", "भक्ति"],
  purpose: ["Purpose", "उद्देश्य"],
  healing: ["Healing", "उपचार"],
  knowledge: ["Knowledge", "ज्ञान"],
  relationships: ["Relationships", "संबंध"],
  other: ["Other", "अन्य"],
};

const KNOW_OPEN: Record<Know, VerseOpenPref> = { new: "plain", little: "meaning", close: "commentary" };
const REMINDER_HOUR: Record<Exclude<Reminder, "none" | "custom">, number> = { morning: 6, evening: 20 };

export default function OnboardingScreen() {
  const router = useRouter();
  const tr = useTr();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { lang, setLang } = useLanguage();
  const { markComplete, complete, forceReplay } = useOnboarding();
  const { configured, isSignedIn, signInAnonymously } = useAuth();
  const { update: updateReading } = useReadingPrefs();

  const [index, setIndex] = useState(0);
  const [draft, setDraft] = useState<PersonalizationDraft>({ ...EMPTY_PERSONALIZATION, preferredLanguage: lang });
  const [know, setKnow] = useState<Know | null>(null);
  const [reminder, setReminder] = useState<Reminder | null>(null);
  const [customHour, setCustomHour] = useState(7);
  const [remindersDeclined, setRemindersDeclined] = useState(false);
  const [reminderPlan, setReminderPlan] = useState<number | null>(null);
  const [asking, setAsking] = useState(false);
  const [guestBusy, setGuestBusy] = useState(false);
  const [guestFailed, setGuestFailed] = useState(false);
  const step: Step = STEPS[index];

  const goTo = useCallback((i: number) => setIndex(Math.max(0, Math.min(STEPS.length - 1, i))), []);
  const next = useCallback(() => goTo(index + 1), [goTo, index]);

  const goBack = useCallback(() => {
    if (step === "reminder" && remindersDeclined) {
      setRemindersDeclined(false);
      return true;
    }
    if (index <= 0) return false;
    goTo(index - 1);
    return true;
  }, [goTo, index, remindersDeclined, step]);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", goBack);
    return () => sub.remove();
  }, [goBack]);

  if (!forceReplay && (complete || isSignedIn) && step !== "save") {
    return <Redirect href="/(tabs)/home" />;
  }

  async function persistDraft(nextDraft: PersonalizationDraft, skipped: boolean) {
    const payload = { ...nextDraft, preferredLanguage: lang, skipped };
    await AsyncStorage.setItem(
      PERSONALIZATION_STORAGE_KEY,
      JSON.stringify({ ...payload, onboardingVersion: ONBOARDING_VERSION })
    ).catch(() => undefined);
    if (!configured) return;
    try {
      await userApi.completeOnboarding({
        goals: payload.goals,
        inspirations: payload.inspirations,
        dailyTimeMinutes: payload.dailyTimeMinutes,
        guidanceStyle: payload.guidanceStyle,
        displayName: payload.displayName,
        preferredLanguage: payload.preferredLanguage,
        skipped,
      });
    } catch {
      /* the phone's copy stands for guests and offline */
    }
  }

  /** Reminders chosen on step 6 are set once there is a session to hold them. */
  async function applyReminder() {
    if (reminderPlan == null || !pushSupported()) return;
    try {
      if ((await getPushPermission()) !== "granted") return;
      await registerPush();
      await notificationPrefsApi.update({ pushEnabled: true, dailyVerse: true, sendHourLocal: reminderPlan });
    } catch {
      /* Settings › Notifications can finish this later */
    }
  }

  async function finish(skipped: boolean) {
    await persistDraft(draft, skipped);
    await applyReminder();
    await markComplete();
    router.replace("/(tabs)/home");
  }

  async function continueAsGuest() {
    setGuestBusy(true);
    setGuestFailed(false);
    try {
      await signInAnonymously();
      await finish(false);
    } catch {
      setGuestFailed(true);
    } finally {
      setGuestBusy(false);
    }
  }

  async function onReminderNext() {
    if (!reminder || reminder === "none") {
      const prev = await getNotifPromptState();
      if (reminder === "none") {
        await setNotifPromptState({ lastPromptAt: Date.now(), declineCount: prev.declineCount + 1 });
      }
      next();
      return;
    }
    const hour = reminder === "custom" ? customHour : REMINDER_HOUR[reminder];
    if (!pushSupported()) {
      next();
      return;
    }
    setAsking(true);
    try {
      let permission = await getPushPermission();
      if (permission !== "granted") permission = (await requestPushPermission()) ? "granted" : "denied";
      if (permission === "granted") {
        setReminderPlan(hour);
        next();
      } else {
        setRemindersDeclined(true);
      }
    } finally {
      setAsking(false);
    }
  }

  /* ------------------------------------------------------------- welcome */

  if (step === "welcome") {
    return (
      <View style={[styles.root, { backgroundColor: colors.void }]} testID="screen-onboarding">
        <OnboardingBackdrop reading={0} />
        <View style={[styles.welcome, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 20 }]}>
          <View style={styles.langRow} accessibilityLabel="Language · भाषा">
            {(["en", "hi"] as const).map((l) => (
              <Pressable
                key={l}
                testID={`onboarding-lang-${l}`}
                accessibilityRole="button"
                accessibilityState={{ selected: lang === l }}
                onPress={() => {
                  setLang(l);
                  setDraft((d) => ({ ...d, preferredLanguage: l }));
                }}
                style={[
                  styles.langPill,
                  lang === l
                    ? { backgroundColor: "rgba(246,243,236,0.92)" }
                    : { backgroundColor: "rgba(7,9,15,0.38)", borderColor: "rgba(246,243,236,0.28)", borderWidth: 1 },
                ]}
              >
                <Text variant="label" color={lang === l ? "#07090f" : colors.onMedia}>
                  {l === "en" ? "English" : "हिंदी"}
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.welcomeBrand}>
            <BrandMark size={64} />
            <Text variant="display" color={colors.onMedia} accessibilityRole="header" style={{ textAlign: "center" }}>
              MindKshetra
            </Text>
            <Text variant="label" color={colors.onMediaMuted}>
              {tr("by LogitsLab", "LogitsLab द्वारा")}
            </Text>
          </View>
          <View style={{ flex: 1 }} />
          <Text variant="title" color={colors.onMedia} style={styles.tagline}>
            {tr("“Clarity from the Gita, for the battlefield of the mind.”", "“गीता से स्पष्टता, मन के कुरुक्षेत्र के लिए।”")}
          </Text>
          <View style={{ alignItems: "center", marginTop: 20 }} accessibilityLabel={tr("Step 1 of 8", "चरण १ / ८")}>
            <OnboardingProgress step={0} total={STEPS.length} />
          </View>
          <View style={styles.pair}>
            <Button
              testID="onboarding-skip"
              variant="secondary"
              style={{ flex: 1 }}
              label={tr("Skip intro", "परिचय छोड़ें")}
              onPress={() => void finish(true)}
            />
            <Button testID="onboarding-continue" style={{ flex: 1.4 }} label={tr("Continue", "आगे बढ़ें")} onPress={next} />
          </View>
          <View style={styles.signInRow}>
            <Text variant="soft" color={colors.onMediaMuted}>
              {tr("Already have an account?", "पहले से खाता है?")}
            </Text>
            <Button
              variant="text"
              testID="onboarding-sign-in"
              label={tr("Sign in", "साइन इन करें")}
              onPress={() => router.push("/sign-in")}
            />
          </View>
        </View>
      </View>
    );
  }

  /* ------------------------------------------------------------- steps 2-8 */

  const header = (
    <View style={styles.header}>
      <IconButton icon="chevronLeft" label={tr("Back", "वापस")} onPress={goBack} testID="onboarding-back" />
      <View style={{ flex: 1, alignItems: "center" }} accessibilityLabel={tr(`Step ${index + 1} of 8`, `चरण ${"१२३४५६७८"[index]} / ८`)}>
        <OnboardingProgress step={index} total={STEPS.length} />
      </View>
      <View style={styles.optionalSlot}>
        {OPTIONAL.includes(step) && !remindersDeclined ? (
          <Text variant="muted">{tr("Optional", "वैकल्पिक")}</Text>
        ) : null}
      </View>
    </View>
  );

  const footer = (opts: {
    skip?: { label: string; onPress: () => void };
    nextLabel: string;
    onNext: () => void;
    disabled?: boolean;
    loading?: boolean;
    testID: string;
  }) => (
    <DockedBar>
      <View style={styles.footer}>
      {opts.skip ? (
        <Button variant="secondary" style={{ flex: 1 }} label={opts.skip.label} onPress={opts.skip.onPress} testID={`${opts.testID}-skip`} />
      ) : null}
      <Button
        testID={opts.testID}
        style={{ flex: opts.skip ? 1.4 : 1 }}
        label={opts.nextLabel}
        onPress={opts.onNext}
        disabled={opts.disabled}
        loading={opts.loading}
      />
      </View>
    </DockedBar>
  );

  const title = (t: string, body?: string) => (
    <>
      <Text variant="display" accessibilityRole="header" style={{ marginTop: 18 }}>
        {t}
      </Text>
      {body ? (
        <Text variant="soft" style={{ marginTop: 10 }}>
          {body}
        </Text>
      ) : null}
    </>
  );

  let body: React.ReactNode = null;
  let foot: React.ReactNode = null;

  if (step === "goals") {
    body = (
      <>
        {title(tr("What brings you here?", "आप यहाँ क्यों आए हैं?"), tr("Choose all that speak to you.", "जो भी आपको छूता है, चुनें।"))}
        <View style={styles.goalGrid} accessibilityRole="none" accessibilityLabel={tr("What brings you here", "आप यहाँ क्यों आए हैं")}>
          {GOALS.map((g) => {
            const on = draft.goals.includes(g.id);
            const [en, hi] = GOAL_LABEL[g.id];
            return (
              <Pressable
                key={g.id}
                testID={`onboarding-goal-${g.id}`}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() =>
                  setDraft((d) => ({ ...d, goals: on ? d.goals.filter((x) => x !== g.id) : [...d.goals, g.id] }))
                }
                style={[
                  styles.goal,
                  on
                    ? { backgroundColor: colors.brassTint, borderColor: colors.brass, borderWidth: 1.5 }
                    : { backgroundColor: colors.field, borderColor: colors.line, borderWidth: 1 },
                ]}
              >
                {on ? (
                  <View style={[styles.goalCheck, { backgroundColor: colors.brass }]}>
                    <Icon name="check" size={12} color={colors.onBrass} />
                  </View>
                ) : null}
                <GoalIcon id={g.id} color={on ? colors.brassSoft : colors.textSoft} size={28} />
                <Text variant="label" color={on ? colors.brassSoft : colors.text} style={{ textAlign: "center" }}>
                  {tr(en, hi)}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text variant="muted" style={{ marginTop: 16 }}>
          {tr(
            "This shapes your verses and practices. Change it any time in Settings.",
            "इसी से आपके श्लोक और अभ्यास तय होंगे। सेटिंग्स में कभी भी बदलें।"
          )}
        </Text>
      </>
    );
    foot = footer({
      skip: { label: tr("Skip intro", "परिचय छोड़ें"), onPress: () => void finish(true) },
      nextLabel: tr("Next", "आगे"),
      onNext: next,
      testID: "onboarding-goals-next",
    });
  } else if (step === "scene") {
    body = (
      <>
        <Text variant="label" color={colors.brassSoft} style={{ marginTop: 18 }}>
          {tr("Kurukshetra", "कुरुक्षेत्र")}
        </Text>
        <Text variant="display" accessibilityRole="header" style={{ marginTop: 4 }}>
          {tr("When all feels against you", "जब सब खिलाफ लगे")}
        </Text>
        <Text variant="soft" style={{ marginTop: 10 }}>
          {tr("The Gita begins here, where doubt meets clarity.", "गीता यहीं से शुरू होती है, जहाँ संशय और स्पष्टता मिलते हैं।")}
        </Text>
        <PaintingCard image={images.krishnaKurukshetra} height={168} radius={18} focus={[0.5, 0.42]} veil="picture" style={{ marginTop: 20 }} />
        <Bubble image={images.arjunPortrait} who={tr("Arjun", "अर्जुन")} line="सब खिलाफ है माधव" gloss="Everyone is against me, Madhav" />
        <Bubble image={images.madhavPortrait} who={tr("Madhav", "माधव")} line="सब हारेंगे पार्थ" gloss="Everyone will lose, Parth" right />
        <View style={[styles.verse, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <Text variant="label" color={colors.brassSoft}>
            {tr("Bhagavad Gita 2.3", "भगवद्गीता २.३")}
          </Text>
          <Text variant="sanskrit" style={{ marginTop: 8 }}>
            {"क्लैब्यं मा स्म गमः पार्थ नैतत्त्वय्युपपद्यते।\nक्षुद्रं हृदयदौर्बल्यं त्यक्त्वोत्तिष्ठ परन्तप॥"}
          </Text>
          <Text variant="soft" style={{ marginTop: 8 }}>
            {tr(
              "Do not yield to this weakness, O Partha. It does not become you. Cast it off and stand up, conqueror of foes.",
              "हे पार्थ! इस दुर्बलता को मत अपनाओ, यह तुम्हें शोभा नहीं देती। इसे त्याग कर खड़े हो जाओ, हे परंतप!"
            )}
          </Text>
        </View>
      </>
    );
    foot = footer({
      skip: { label: tr("Skip", "छोड़ें"), onPress: next },
      nextLabel: tr("Continue with Madhav", "माधव के साथ आगे"),
      onNext: next,
      testID: "onboarding-scene-next",
    });
  } else if (step === "know") {
    const options: [Know, string, string][] = [
      ["new", tr("New to the Gita", "गीता से पहला परिचय"), tr("Plain words first, with the Sanskrit a tap away.", "पहले सरल शब्द, संस्कृत एक टैप पर।")],
      ["little", tr("I know a little", "थोड़ा परिचय है"), tr("Sanskrit, meaning and a short note on each verse.", "संस्कृत, अर्थ और हर श्लोक पर छोटी टिप्पणी।")],
      ["close", tr("I study it closely", "गहन अध्ययन"), tr("Teachers’ commentaries side by side, where we have them.", "जहाँ उपलब्ध हों, आचार्यों की व्याख्याएँ साथ-साथ।")],
    ];
    body = (
      <>
        {title(
          tr("How well do you know the Gita?", "गीता से आपका कितना परिचय है?"),
          tr(
            "We’ll open verses at the right depth for you. Change it any time in Reading settings.",
            "हम श्लोक आपके अनुकूल गहराई से खोलेंगे। पठन सेटिंग्स में कभी भी बदलें।"
          )
        )}
        <View style={styles.choices}>
          {options.map(([id, t, sub]) => (
            <ChoiceCard key={id} testID={`onboarding-know-${id}`} title={t} subtitle={sub} selected={know === id} onPress={() => setKnow(id)} />
          ))}
        </View>
      </>
    );
    foot = footer({
      skip: { label: tr("Skip", "छोड़ें"), onPress: next },
      nextLabel: tr("Next", "आगे"),
      onNext: () => {
        if (know) updateReading({ open: KNOW_OPEN[know] });
        next();
      },
      testID: "onboarding-know-next",
    });
  } else if (step === "time") {
    const times: [number, string, string][] = [
      [5, "5 min", "५ मिनट"],
      [10, "10 min", "१० मिनट"],
      [20, "20 min", "२० मिनट"],
      [30, "30 min", "३० मिनट"],
      [60, "1 hour or more", "१ घंटा या अधिक"],
    ];
    body = (
      <>
        {title(
          tr("How much time can you dedicate?", "आप कितना समय दे सकते हैं?"),
          tr(
            "We’ll suggest sits and practices that fit. Most people begin with ten minutes.",
            "हम उसी के अनुकूल बैठक और अभ्यास सुझाएँगे। अधिकतर लोग दस मिनट से शुरू करते हैं।"
          )
        )}
        <View style={styles.choices}>
          {times.map(([m, en, hi]) => (
            <ChoiceCard
              key={m}
              role="radio"
              testID={`onboarding-time-${m}`}
              icon="clock"
              title={tr(en, hi)}
              selected={draft.dailyTimeMinutes === m}
              onPress={() => setDraft((d) => ({ ...d, dailyTimeMinutes: m }))}
            />
          ))}
        </View>
      </>
    );
    foot = footer({
      skip: { label: tr("Skip", "छोड़ें"), onPress: next },
      nextLabel: tr("Next", "आगे"),
      onNext: next,
      testID: "onboarding-time-next",
    });
  } else if (step === "reminder") {
    if (remindersDeclined) {
      body = (
        <>
          {title(
            tr("Reminders are off", "याद दिलाना बंद है"),
            tr(
              "That’s fine. The day’s verse will be waiting when you open the app. We won’t ask again for two weeks, and you can allow reminders any time in Settings.",
              "कोई बात नहीं। ऐप खोलने पर उस दिन का श्लोक प्रतीक्षा करेगा। हम दो सप्ताह तक फिर नहीं पूछेंगे, और आप सेटिंग्स में कभी भी अनुमति दे सकते हैं।"
            )
          )}
        </>
      );
      foot = footer({
        nextLabel: tr("Continue", "आगे बढ़ें"),
        onNext: () => {
          setRemindersDeclined(false);
          next();
        },
        testID: "onboarding-reminders-off-continue",
      });
    } else {
      const options: [Reminder, string, string][] = [
        ["morning", tr("Morning", "सुबह"), tr("Around 06:30, with the day’s verse", "लगभग ०६:३०, उस दिन के श्लोक के साथ")],
        ["evening", tr("Evening", "शाम"), tr("Around 20:00, a quiet close to the day", "लगभग २०:००, दिन का शांत समापन")],
        ["custom", tr("At a time I choose", "मेरे चुने समय पर"), tr("Choose the hour below", "नीचे घंटा चुनें")],
        ["none", tr("No reminders", "कोई याद नहीं"), tr("I’ll come on my own", "अपनी लय में, बिना याद के")],
      ];
      body = (
        <>
          {title(
            tr("When should we remind you?", "हम आपको कब याद दिलाएँ?"),
            tr(
              "At most one gentle note a day. Nothing else, unless you turn it on.",
              "दिन में अधिकतम एक कोमल सूचना। इसके अलावा कुछ नहीं, जब तक आप न चाहें।"
            )
          )}
          <View style={styles.choices}>
            {options.map(([id, t, sub]) => (
              <ChoiceCard
                key={id}
                role="radio"
                testID={`onboarding-reminder-${id}`}
                icon={id === "none" ? "bellOff" : id === "evening" ? "moon" : id === "morning" ? "sunrise" : "clock"}
                title={t}
                subtitle={sub}
                selected={reminder === id}
                onPress={() => setReminder(id)}
              />
            ))}
          </View>
          {reminder === "custom" ? (
            <ChipWrap style={{ marginTop: 14 }}>
              {Array.from({ length: 18 }, (_, i) => i + 4).map((h) => (
                <Chip key={h} size="small" label={hourLabel(h, lang)} selected={customHour === h} onPress={() => setCustomHour(h)} />
              ))}
            </ChipWrap>
          ) : null}
          {Platform.OS === "web" ? (
            <Text variant="muted" style={{ marginTop: 14 }}>
              {tr("Reminders arrive on the phone app.", "याद फ़ोन वाले ऐप पर आती है।")}
            </Text>
          ) : null}
        </>
      );
      foot = footer({
        skip: { label: tr("Skip", "छोड़ें"), onPress: next },
        nextLabel: tr("Next", "आगे"),
        onNext: () => void onReminderNext(),
        loading: asking,
        testID: "onboarding-reminder-next",
      });
    }
  } else if (step === "setup") {
    const guides: [GuidanceStyleId, string, string][] = [
      ["balanced", tr("Balanced", "संतुलित"), tr("Verse and practice together: a Gita teaching, then a short sit, japa or breath.", "श्लोक और अभ्यास साथ: गीता की शिक्षा, फिर छोटी बैठक, जप या श्वास।")],
      ["gita_first", tr("Gita first", "गीता पहले"), tr("Start with a verse and Madhav’s clarity. Practice follows when you’re ready.", "पहले श्लोक और माधव की स्पष्टता। अभ्यास जब आप तैयार हों।")],
      ["practice_first", tr("Practice first", "अभ्यास पहले"), tr("Lead with the body and breath: japa, sits and pranayama, then meet the verse.", "पहले शरीर और श्वास: जप, बैठक और प्राणायाम, फिर श्लोक।")],
    ];
    body = (
      <>
        {title(tr("Your journey setup", "आपकी यात्रा की तैयारी"))}
        <Text variant="label" style={{ marginTop: 20 }}>
          {tr("Preferred language", "पसंदीदा भाषा")}
        </Text>
        <Segmented
          style={{ marginTop: 8 }}
          options={[
            { value: "en", label: "English" },
            { value: "hi", label: "हिंदी" },
          ]}
          value={lang}
          onChange={(v) => {
            setLang(v as "en" | "hi");
            setDraft((d) => ({ ...d, preferredLanguage: v as "en" | "hi" }));
          }}
        />
        <Text variant="label" style={{ marginTop: 22 }}>
          {tr("How should we guide you?", "हम कैसे मार्गदर्शन करें?")}
        </Text>
        <Text variant="muted" style={{ marginTop: 4 }}>
          {tr(
            "The Gita teaches through verse. Practice is what you do with the body and breath, including japa, the quiet repetition of a mantra on a mala.",
            "गीता श्लोक से शिक्षा देती है। अभ्यास वह है जो आप शरीर और श्वास से करते हैं, इसमें जप भी है: माला पर मंत्र का शांत दोहराव।"
          )}
        </Text>
        <View style={styles.choices}>
          {guides.map(([id, t, sub]) => (
            <ChoiceCard
              key={id}
              role="radio"
              testID={`onboarding-guide-${id}`}
              title={t}
              subtitle={sub}
              selected={(draft.guidanceStyle ?? "balanced") === id}
              onPress={() => setDraft((d) => ({ ...d, guidanceStyle: id }))}
            />
          ))}
        </View>
        <View style={{ marginTop: 22 }}>
          <Field
            testID="onboarding-name"
            label={tr("Your name", "आपका नाम")}
            value={draft.displayName}
            onChangeText={(displayName) => setDraft((d) => ({ ...d, displayName }))}
            placeholder={tr("Optional", "वैकल्पिक")}
            hint={tr("Only used to greet you.", "केवल अभिवादन के लिए।")}
            {...fieldInputProps}
          />
        </View>
      </>
    );
    foot = footer({
      skip: { label: tr("Skip", "छोड़ें"), onPress: next },
      nextLabel: tr("Start my journey", "यात्रा शुरू करें"),
      onNext: () => {
        void persistDraft(draft, false);
        next();
      },
      testID: "onboarding-setup-next",
    });
  } else if (step === "save") {
    body = (
      <View style={{ marginTop: 18 }}>
        <AuthPanel
          intent="save"
          onSignedIn={() => void finish(false)}
          onGuest={() => (guestFailed ? void finish(false) : void continueAsGuest())}
          guestBusy={guestBusy}
          guestFailed={guestFailed}
          onContinue={() => void finish(false)}
        />
      </View>
    );
  }

  const Scroller = step === "setup" || step === "save" ? KeyboardFormScroll : ScrollView;

  return (
    <Screen testID={`screen-onboarding-${step}`} padded={false} edges={["top", "left", "right"]}>
      {header}
      <Scroller
        contentContainerStyle={[styles.body, { paddingBottom: foot ? 140 + insets.bottom : 40 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {body}
      </Scroller>
      {foot}
    </Screen>
  );
}

function Bubble({ image, who, line, gloss, right }: { image: number; who: string; line: string; gloss: string; right?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.bubbleRow, right && { flexDirection: "row-reverse" }]}>
      <Image source={image} style={styles.portrait} accessibilityLabel={who} />
      <View style={[styles.bubble, { backgroundColor: right ? colors.brassTint : colors.surface, borderColor: right ? colors.brassOutline : colors.line }]}>
        <Text variant="muted" color={right ? colors.brassSoft : colors.textMuted}>
          {who}
        </Text>
        <Text variant="body" style={{ fontFamily: "NotoSerifDevanagari_500Medium" }}>
          {line}
        </Text>
        <Text variant="muted">{gloss}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  welcome: { flex: 1, paddingHorizontal: 20 },
  langRow: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
  langPill: { minHeight: 36, paddingHorizontal: 14, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  welcomeBrand: { alignItems: "center", gap: 6, marginTop: 40 },
  tagline: { textAlign: "center" },
  pair: { flexDirection: "row", gap: 10, marginTop: 20 },
  signInRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, marginTop: 8, flexWrap: "wrap" },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingTop: 6, gap: 8 },
  optionalSlot: { width: 72, alignItems: "flex-end" },
  body: { paddingHorizontal: 20 },
  goalGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 24 },
  goal: {
    width: "31.4%",
    aspectRatio: 1,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    padding: 8,
  },
  goalCheck: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  choices: { gap: 10, marginTop: 20 },
  footer: { flexDirection: "row", gap: 10 },
  verse: { marginTop: 16, borderWidth: 1, borderRadius: 20, padding: 16 },
  bubbleRow: { flexDirection: "row", alignItems: "flex-end", gap: 10, marginTop: 14 },
  portrait: { width: 40, height: 40, borderRadius: 20 },
  bubble: { flex: 1, borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, gap: 2 },
});
