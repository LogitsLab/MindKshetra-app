import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { useKeepAwake } from "expo-keep-awake";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { DockedBar } from "@/components/Page";
import { ConfirmSheet } from "@/components/Sheet";
import { RecitationBar } from "@/components/RecitationBar";
import { MoodIcon } from "@/components/MoodIcon";
import { Chip, ChipWrap, IconButton, Note, Segmented } from "@/components/ui";
import { MilestoneLine, takeNewMilestone } from "@/components/PracticeMarks";
import { clockLabel } from "@/components/practice/SessionUI";
import { multilineInputProps } from "@/components/KeyboardForm";
import { playSoftBell } from "@/audio/ambient";
import { astrologyApi, contentApi, journeysApi, sadhanaApi, userApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useNum, useTr } from "@/hooks/useYou";
import { moods, previewMoodIds } from "@/data/moods";
import { nextDayFrom } from "@/data/journeys";
import { promptForTags } from "@/data/reflectionPrompts";
import type { Milestone } from "@/data/milestones";
import {
  addJournalDraft,
  appendSadhanaLog,
  getPracticeDays,
  istDayStamp,
  localDayStamp,
  markGuestJourneyDay,
  recordGuestPracticeDay,
} from "@/storage/local";
import { clearSitCredit, readTodaySitCredit } from "@/storage/sitCredit";
import { splitVerseLines, verseGloss } from "@/utils/verseDisplay";
import { uuidv4 } from "@/utils/uuid";
import type { Mood, SadhanaStreak, Sloka } from "@/types";

/**
 * Today's practice (design v3: Checkin → SVerse → SPractice → SSit → SReflect
 * → SDone, with SLeave and SMilestone). Name the mind, sit with a verse, sit
 * in silence, leave one line. Opened from a journey day it carries that day's
 * verse and length (?pathId&pathDay&pathTotal&slokaId|chapter&verse&minutes).
 */
type Step = "checkin" | "verse" | "practice" | "sit" | "reflect" | "done";
type Kind = "sit" | "breathe" | "japa";
const STEP_NO: Partial<Record<Step, number>> = { checkin: 1, verse: 2, practice: 3, sit: 3, reflect: 4 };
const LENGTHS = [3, 5, 10] as const;
const MINUTE_WORDS: Record<number, [string, string]> = {
  3: ["Three minutes", "तीन मिनट"],
  5: ["Five minutes", "पाँच मिनट"],
  10: ["Ten minutes", "दस मिनट"],
};

export default function SadhanaScreen() {
  useKeepAwake();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tr = useTr();
  const num = useNum();
  const { lang } = useLanguage();
  const L = lang === "hi" ? "hi" : "en";
  const { colors } = useTheme();
  const { session, isSignedIn } = useAuth();
  const params = useLocalSearchParams<{
    pathId?: string;
    pathDay?: string;
    pathTotal?: string;
    chapter?: string;
    verse?: string;
    minutes?: string;
    slokaId?: string;
  }>();

  const sadhanaMoods = previewMoodIds.map((id) => moods.find((m) => m.id === id)).filter((m): m is Mood => Boolean(m));

  const [step, setStep] = useState<Step>("checkin");
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [moodId, setMoodId] = useState<string | null>(null);
  const [verse, setVerse] = useState<Sloka | null>(null);
  const [verseLoading, setVerseLoading] = useState(false);
  const [verseFailed, setVerseFailed] = useState(false);
  const [fromPath, setFromPath] = useState(false);
  const moodReqRef = useRef(0);
  const [kind, setKind] = useState<Kind>("sit");
  const [minutes, setMinutes] = useState<number>(5);
  const [remaining, setRemaining] = useState(5 * 60);
  const [running, setRunning] = useState(false);
  const remainingRef = useRef(5 * 60);
  const satSecRef = useRef(0);
  const [reflection, setReflection] = useState("");
  const [saving, setSaving] = useState(false);
  const [streakRes, setStreakRes] = useState<SadhanaStreak | null>(null);
  const [week, setWeek] = useState<boolean[]>([]);
  const [guestSaved, setGuestSaved] = useState(false);
  const doneLoggedRef = useRef(false);
  const pathBootstrapped = useRef(false);
  const [pathContext, setPathContext] = useState<{ pathId: string; pathDay: number; pathTotal: number | null } | null>(null);
  const [tomorrowDay, setTomorrowDay] = useState<number | null>(null);
  const [milestone, setMilestone] = useState<Milestone | null>(null);
  const [chartOffer, setChartOffer] = useState<{ verseId: number; ref: string } | null>(null);

  const fetchVerse = (load: () => Promise<Sloka | null>) => {
    setVerse(null);
    setVerseFailed(false);
    setVerseLoading(true);
    const req = ++moodReqRef.current;
    load()
      .then((s) => {
        if (moodReqRef.current !== req) return;
        setVerse(s);
        setVerseFailed(!s);
      })
      .catch(() => {
        if (moodReqRef.current === req) setVerseFailed(true);
      })
      .finally(() => {
        if (moodReqRef.current === req) setVerseLoading(false);
      });
  };

  // A journey day: its verse and its length.
  useEffect(() => {
    if (pathBootstrapped.current) return;
    const pathId = typeof params.pathId === "string" ? params.pathId : null;
    const pathDay = params.pathDay ? Number(params.pathDay) : NaN;
    const pathTotal = params.pathTotal ? Number(params.pathTotal) : NaN;
    const mins = params.minutes ? Number(params.minutes) : NaN;
    const slokaId = params.slokaId ? Number(params.slokaId) : NaN;
    const chapter = params.chapter ? Number(params.chapter) : NaN;
    const verseNum = params.verse ? Number(params.verse) : NaN;
    const hasPath =
      pathId && Number.isInteger(pathDay) && pathDay >= 1
        ? { pathId, pathDay, pathTotal: Number.isInteger(pathTotal) && pathTotal >= pathDay && pathTotal <= 60 ? pathTotal : null }
        : null;
    const hasId = Number.isInteger(slokaId) && slokaId > 0;
    const hasRef = Number.isInteger(chapter) && chapter >= 1 && Number.isInteger(verseNum) && verseNum >= 1;
    if (!hasId && !hasRef && !hasPath) return;
    pathBootstrapped.current = true;
    if (hasPath) setPathContext(hasPath);
    if (Number.isFinite(mins) && mins >= 1 && mins <= 60) {
      const m = Math.round(mins);
      setMinutes(m);
      remainingRef.current = m * 60;
      setRemaining(m * 60);
    }
    if (hasId) {
      setFromPath(true);
      fetchVerse(() => contentApi.sloka(slokaId));
    } else if (hasRef) {
      setFromPath(true);
      fetchVerse(() =>
        contentApi.slokas({ chapter }).then((r) => r.slokas.find((s) => s.verse_number === verseNum) ?? null)
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  // Signed in with a chart: offer the chart's verse at check-in.
  useEffect(() => {
    if (!isSignedIn || fromPath) return;
    let cancelled = false;
    astrologyApi
      .members()
      .then(async ({ members }) => {
        if (!members?.length || cancelled) return;
        const self = members.find((m) => m.relationship === "self") ?? members[0];
        const card = await astrologyApi.practiceCard(self.id);
        if (card?.verse && !cancelled) setChartOffer({ verseId: card.verse.id, ref: card.verse.ref });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [isSignedIn, fromPath]);

  // A guided or daily sit already done today can stand in for this one.
  const [sitCredit, setSitCredit] = useState<number | null>(null);
  useEffect(() => {
    if (step !== "practice") return;
    let alive = true;
    void readTodaySitCredit().then((credit) => {
      if (alive && credit) setSitCredit(credit.durationSec);
    });
    return () => {
      alive = false;
    };
  }, [step]);
  const applySitCredit = () => {
    satSecRef.current = Math.max(satSecRef.current, sitCredit ?? 0);
    void clearSitCredit();
    setSitCredit(null);
    setStep("reflect");
  };

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      satSecRef.current += 1;
      remainingRef.current = Math.max(0, remainingRef.current - 1);
      setRemaining(remainingRef.current);
      if (remainingRef.current <= 0) {
        setRunning(false);
        void playSoftBell();
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
        setStep("reflect");
      }
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const pickMood = (id: string) => {
    setMoodId(id);
    if (fromPath) return;
    fetchVerse(() => contentApi.moodSlokas(id).then((r) => r.slokas?.[0] ?? null));
  };

  const pickLength = (m: number) => {
    setMinutes(m);
    remainingRef.current = m * 60;
    setRemaining(m * 60);
  };

  const beginSit = () => {
    remainingRef.current = minutes * 60;
    setRemaining(minutes * 60);
    void playSoftBell();
    setRunning(true);
    setStep("sit");
  };

  const recordPathDay = async () => {
    const pc = pathContext;
    if (!pc) return;
    const daysCount = pc.pathTotal ?? 400;
    let nextDay: number | null = null;
    let completedCount = 0;
    const markLocally = async () => {
      const days = await markGuestJourneyDay(pc.pathId, pc.pathDay, daysCount);
      completedCount = days.length;
      nextDay = pc.pathTotal ? nextDayFrom(days, pc.pathTotal, "open") : null;
    };
    if (isSignedIn) {
      try {
        const data = await journeysApi.markDay(pc.pathId, pc.pathDay);
        completedCount = data.completedDays?.length ?? 0;
        nextDay = data.currentDay ?? null;
      } catch {
        await markLocally();
      }
    } else {
      await markLocally();
    }
    const pathDone = pc.pathTotal !== null && completedCount >= pc.pathTotal;
    setTomorrowDay(nextDay !== null && nextDay > pc.pathDay && !pathDone ? nextDay : null);
  };

  const finish = async (keepLine: boolean) => {
    if (doneLoggedRef.current) {
      setStep("done");
      return;
    }
    setSaving(true);
    const text = keepLine ? reflection.trim() : "";
    if (text) {
      try {
        if (isSignedIn && verse) await userApi.addJournal(verse.id, text);
        else if (isSignedIn) await userApi.addJournal(text, { kind: "reflection" });
        else await addJournalDraft(verse?.id ?? 0, text, verse ? "verse" : "reflection");
      } catch {
        await addJournalDraft(verse?.id ?? 0, text, verse ? "verse" : "reflection");
      }
    }
    const durationSec = Math.max(1, satSecRef.current);
    const entry = { practice: "flow" as const, occurredOn: localDayStamp(), durationSec, clientRef: uuidv4() };
    let timezone: string | undefined;
    try {
      timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
    } catch {
      timezone = undefined;
    }
    if (session) {
      try {
        const res = await sadhanaApi.log({ practice: "flow", durationSec, clientRef: entry.clientRef, timezone });
        setStreakRes(res.streak);
      } catch {
        await appendSadhanaLog(entry);
        setGuestSaved(true);
      }
    } else {
      await appendSadhanaLog(entry);
      setGuestSaved(true);
    }
    await recordPathDay();
    doneLoggedRef.current = true;
    const g = await recordGuestPracticeDay();
    if (!session) setStreakRes({ current: g.current, longest: g.current });
    const days = new Set(await getPracticeDays());
    const today = new Date();
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
    setWeek(
      Array.from({ length: 7 }, (_, i) => {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        return days.has(istDayStamp(d));
      })
    );
    setMilestone(await takeNewMilestone());
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    setSaving(false);
    setStep("done");
  };

  const leave = () => {
    setRunning(false);
    setLeaveOpen(false);
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/home");
  };

  const mood = sadhanaMoods.find((m) => m.id === moodId);
  const stepNo = STEP_NO[step];
  const header =
    step !== "done" ? (
      <View style={styles.top}>
        <IconButton icon="close" label={tr("Leave practice", "अभ्यास छोड़ें")} onPress={() => setLeaveOpen(true)} testID="sadhana-leave" />
        <View style={styles.dots} accessibilityLabel={tr(`Step ${stepNo} of 4`, `चरण ${num(stepNo ?? 1)} / ४`)}>
          {[1, 2, 3, 4].map((n) => (
            <View key={n} style={[styles.dot, { backgroundColor: (stepNo ?? 0) >= n ? colors.brass : colors.line, width: stepNo === n ? 18 : 6 }]} />
          ))}
        </View>
        <Text variant="muted" style={{ width: 44, textAlign: "right" }}>
          {num(`${stepNo}/4`)}
        </Text>
      </View>
    ) : null;

  let body: React.ReactNode = null;
  let foot: React.ReactNode = null;

  if (step === "checkin") {
    body = (
      <>
        <Text variant="display" accessibilityRole="header">
          {tr("How is your mind right now?", "अभी मन कैसा है?")}
        </Text>
        <Text variant="soft" style={{ marginTop: 10 }}>
          {tr("No right answer. It helps us choose today’s practice.", "कोई सही उत्तर नहीं। इससे आज का अभ्यास चुनने में मदद मिलती है।")}
        </Text>
        <View style={styles.moodGrid} accessibilityLabel={tr("Mood", "मनोदशा")}>
          {sadhanaMoods.map((m) => {
            const on = moodId === m.id;
            return (
              <Pressable
                key={m.id}
                testID={`sadhana-mood-${m.id}`}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                onPress={() => pickMood(m.id)}
                style={[
                  styles.mood,
                  on ? { backgroundColor: colors.brassTint, borderColor: colors.brass } : { backgroundColor: colors.field, borderColor: colors.line },
                ]}
              >
                <MoodIcon id={m.id} size={28} />
                <Text variant="label" color={on ? colors.brassSoft : colors.text}>
                  {L === "hi" ? m.labelHi : m.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {chartOffer && !fromPath ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setMoodId("chart");
              fetchVerse(() => contentApi.sloka(chartOffer.verseId));
            }}
            style={[styles.offer, { borderColor: moodId === "chart" ? colors.brass : colors.line, backgroundColor: colors.surface }]}
          >
            <Text variant="body">{tr(`From your chart: Gita ${chartOffer.ref}`, `आपकी कुंडली से: गीता ${num(chartOffer.ref)}`)}</Text>
            <Text variant="muted">{tr("Use the verse your chart points to today", "आज कुंडली जिस श्लोक की ओर इशारा करती है, वही लें")}</Text>
          </Pressable>
        ) : null}
      </>
    );
    foot = (
      <Button
        testID="sadhana-continue"
        label={tr("Continue", "आगे बढ़ें")}
        disabled={!moodId && !fromPath}
        onPress={() => setStep("verse")}
      />
    );
  } else if (step === "verse") {
    const lines = verse ? splitVerseLines(verse.sanskrit_devanagari) : [];
    body = (
      <>
        <Text variant="label" color={colors.brassSoft}>
          {fromPath ? tr("The day’s verse", "दिन का श्लोक") : tr("A verse for today", "आज के लिए एक श्लोक")}
        </Text>
        {verseLoading ? (
          <ActivityIndicator color={colors.brass} style={{ marginTop: 32 }} />
        ) : verse ? (
          <>
            <Text variant="sanskritHero" style={{ marginTop: 14 }}>
              {lines.join("\n")}
            </Text>
            <Text variant="soft" style={{ marginTop: 14 }}>
              {L === "hi" ? verse.hindi_translation : verse.english_translation}
            </Text>
            <Text variant="label" color={colors.brassSoft} style={{ marginTop: 12 }}>
              {tr(`Gita ${verse.chapter}.${verse.verse_number}`, `गीता ${num(`${verse.chapter}.${verse.verse_number}`)}`)}
            </Text>
            <View style={{ marginTop: 16 }}>
              <RecitationBar chapter={verse.chapter} verse={verse.verse_number} />
            </View>
            <Note>{tr("Read it slowly, twice. Notice one word that stays with you.", "इसे धीरे-धीरे, दो बार पढ़ें। कोई एक शब्द देखें जो मन में ठहर जाए।")}</Note>
          </>
        ) : (
          <Note icon="offline">
            {verseFailed
              ? tr("The verse didn’t load. You can still sit; the practice counts.", "श्लोक लोड नहीं हुआ। फिर भी बैठ सकते हैं; अभ्यास गिना जाएगा।")
              : tr("Choose how the mind is first.", "पहले चुनें कि मन कैसा है।")}
          </Note>
        )}
      </>
    );
    foot = <Button testID="sadhana-verse-continue" label={tr("Continue", "आगे बढ़ें")} onPress={() => setStep("practice")} />;
  } else if (step === "practice") {
    const [mEn, mHi] = MINUTE_WORDS[minutes] ?? [`${minutes} minutes`, `${num(minutes)} मिनट`];
    body = (
      <>
        <Text variant="display" accessibilityRole="header">
          {tr(`${mEn} to sit`, `बैठने के ${mHi}`)}
        </Text>
        <Text variant="soft" style={{ marginTop: 10 }}>
          {mood
            ? tr(
                `Your mind felt ${mood.label.toLowerCase()}, so let’s keep it simple: breathe naturally, and when the mind wanders, come back.`,
                `मन ${mood.labelHi} लगा, इसलिए सरल रखें: स्वाभाविक साँस लें, और जब मन भटके, लौट आएँ।`
              )
            : tr("Let’s keep it simple: breathe naturally, and when the mind wanders, come back.", "सरल रखें: स्वाभाविक साँस लें, और जब मन भटके, लौट आएँ।")}
        </Text>
        <Text variant="section" style={{ marginTop: 24 }}>
          {tr("Practice", "अभ्यास")}
        </Text>
        <Segmented
          style={{ marginTop: 10 }}
          options={[
            { value: "sit", label: tr("Sit", "बैठें") },
            { value: "breathe", label: tr("Breathe", "श्वास") },
            { value: "japa", label: tr("Japa", "जप") },
          ]}
          value={kind}
          onChange={(v) => setKind(v as Kind)}
        />
        <Text variant="section" style={{ marginTop: 24 }}>
          {tr("Length", "अवधि")}
        </Text>
        <ChipWrap style={{ marginTop: 10 }}>
          {Array.from(new Set([...LENGTHS, minutes])).sort((a, b) => a - b).map((m) => (
            <Chip key={m} label={tr(`${m} min`, `${num(m)} मिनट`)} selected={minutes === m} onPress={() => pickLength(m)} />
          ))}
        </ChipWrap>
        <Note>{tr("A soft bell starts and ends the sit. Your screen can lock.", "एक कोमल घंटी बैठक शुरू और समाप्त करती है। स्क्रीन लॉक हो सकती है।")}</Note>
        {sitCredit ? (
          <View style={[styles.offer, { borderColor: colors.brassOutline, backgroundColor: colors.brassTint }]}>
            <Text variant="body">
              {tr(
                `You already sat today for ${Math.max(1, Math.round(sitCredit / 60))} min.`,
                `आज आप पहले ही ${num(Math.max(1, Math.round(sitCredit / 60)))} मिनट बैठ चुके हैं।`
              )}
            </Text>
            <Button variant="text" label={tr("Count that sit and continue", "उसी बैठक को गिनें और आगे बढ़ें")} onPress={applySitCredit} />
          </View>
        ) : null}
      </>
    );
    foot = <Button testID="sadhana-begin-sit" label={tr("Begin the sit", "बैठक शुरू करें")} onPress={beginSit} />;
  } else if (step === "sit") {
    const guide =
      kind === "breathe"
        ? tr("In for five, out for five. Let the count carry you.", "पाँच तक भीतर, पाँच तक बाहर। गिनती आपको ले चले।")
        : kind === "japa"
          ? tr("Repeat your mantra with each breath, aloud or silently.", "हर श्वास के साथ अपना मंत्र दोहराएँ, बोलकर या मौन।")
          : tr("Breathe naturally. When the mind wanders, come back.", "स्वाभाविक साँस लें। जब मन भटके, लौट आएँ।");
    body = (
      <View style={styles.sit}>
        <Text style={[styles.clock, { color: colors.text }]}>{num(clockLabel(remaining))}</Text>
        <Text variant="muted">{tr(`of ${clockLabel(minutes * 60)}`, `${num(clockLabel(minutes * 60))} में से`)}</Text>
        <Text variant="soft" style={{ marginTop: 20, textAlign: "center" }}>
          {guide}
        </Text>
        <IconButton
          icon={running ? "pause" : "play"}
          label={running ? tr("Pause", "रोकें") : tr("Resume", "फिर शुरू करें")}
          onPress={() => setRunning((r) => !r)}
          size={64}
          iconSize={26}
          testID="sadhana-pause"
        />
      </View>
    );
    foot = (
      <Button
        variant="secondary"
        testID="sadhana-end-sit"
        label={tr("End the sit", "बैठक समाप्त करें")}
        onPress={() => {
          setRunning(false);
          void playSoftBell();
          setStep("reflect");
        }}
      />
    );
  } else if (step === "reflect") {
    const prompt = verse
      ? promptForTags(verse.tags)[L]
      : tr("What would you gladly carry into the rest of the day?", "दिन के बाकी हिस्से में आप ख़ुशी से क्या ले जाएँगे?");
    body = (
      <>
        <Text variant="display" accessibilityRole="header">
          {tr("One line, if you like", "एक पंक्ति, यदि चाहें")}
        </Text>
        <Text variant="soft" style={{ marginTop: 10 }}>
          {prompt}
        </Text>
        <TextInput
          testID="sadhana-reflection"
          value={reflection}
          onChangeText={setReflection}
          placeholder={tr("Write here…", "यहाँ लिखें…")}
          placeholderTextColor={colors.textMuted}
          {...multilineInputProps}
          style={[styles.input, { color: colors.text, borderColor: colors.line, backgroundColor: colors.field }]}
        />
        <Note icon="lock">{tr("Private to you", "केवल आपके लिए")}</Note>
      </>
    );
    foot = (
      <>
        <Button testID="sadhana-finish" label={tr("Finish practice", "अभ्यास पूर्ण करें")} loading={saving} onPress={() => void finish(true)} />
        <Button variant="text" testID="sadhana-skip-finish" label={tr("Skip and finish", "छोड़कर पूर्ण करें")} disabled={saving} onPress={() => void finish(false)} />
      </>
    );
  } else {
    const n = streakRes?.current ?? 1;
    const letters = lang === "hi" ? ["सो", "मं", "बु", "गु", "शु", "श", "र"] : ["M", "T", "W", "T", "F", "S", "S"];
    body = (
      <View style={{ paddingTop: 24 }}>
        <Text variant="label" color={colors.brassSoft}>
          {tr("Practice complete", "अभ्यास पूर्ण")}
        </Text>
        <Text variant="display" style={{ marginTop: 4 }}>
          {tr(`Day ${n}`, `दिन ${num(n)}`)}
        </Text>
        <Text variant="soft" style={{ marginTop: 8 }}>
          {n > 1
            ? tr(`${n} days in a row. A lamp kept lit is enough.`, `लगातार ${num(n)} दिन। जलता रखा दीपक पर्याप्त है।`)
            : tr("The first lamp is lit. Tomorrow, light it again.", "पहला दीपक जल गया। कल फिर जलाएँ।")}
        </Text>
        <View style={styles.week} accessibilityLabel={tr("This week", "यह सप्ताह")}>
          {letters.map((l, i) => (
            <View key={i} style={{ alignItems: "center", gap: 6 }}>
              <View style={[styles.weekDot, week[i] ? { backgroundColor: colors.brass } : { borderWidth: 1, borderColor: colors.line }]} />
              <Text variant="muted">{l}</Text>
            </View>
          ))}
        </View>
        {verse ? (
          <View style={[styles.carry, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <Text variant="label" color={colors.brassSoft}>
              {tr("To carry with you", "साथ ले जाने के लिए")}
            </Text>
            <Text variant="body" style={{ marginTop: 6 }}>
              {verseGloss(verse, L)}
            </Text>
          </View>
        ) : null}
        {milestone ? <MilestoneLine milestone={milestone} /> : null}
        {tomorrowDay ? (
          <Note icon="calendar">{tr(`Tomorrow: day ${tomorrowDay} of this journey.`, `कल: इस यात्रा का दिन ${num(tomorrowDay)}।`)}</Note>
        ) : null}
        {guestSaved && !isSignedIn ? (
          <Note icon="user">{tr("Kept on this phone. An account keeps it everywhere.", "इसी फ़ोन पर रखा गया। खाता इसे हर जगह रखता है।")}</Note>
        ) : null}
      </View>
    );
    foot = (
      <Button
        testID="sadhana-done"
        label={tr("Done", "पूर्ण")}
        onPress={() => (pathContext ? router.replace(`/paths/${pathContext.pathId}`) : router.replace("/(tabs)/home"))}
      />
    );
  }

  return (
    <Screen testID="screen-sadhana" padded={false} edges={["top", "left", "right"]} atmosphere={step === "sit" ? "strong" : "default"}>
      {header}
      <ScrollView
        contentContainerStyle={[styles.body, { paddingBottom: 170 + insets.bottom, flexGrow: step === "sit" ? 1 : undefined }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {body}
      </ScrollView>
      {foot ? <DockedBar>{foot}</DockedBar> : null}
      <ConfirmSheet
        visible={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        title={tr("Leave today’s practice?", "आज का अभ्यास छोड़ें?")}
        body={tr(
          "You can come back and finish today’s practice any time before midnight.",
          "आज का अभ्यास आधी रात से पहले कभी भी लौटकर पूरा कर सकते हैं।"
        )}
        primary={{ label: tr("Keep going", "जारी रखें"), onPress: () => setLeaveOpen(false) }}
        confirm={{ label: tr("Leave for now", "अभी छोड़ें"), onPress: leave }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingTop: 6, gap: 8 },
  dots: { flex: 1, flexDirection: "row", justifyContent: "center", gap: 6 },
  dot: { height: 6, borderRadius: 3 },
  body: { paddingHorizontal: 20, paddingTop: 16 },
  moodGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 24 },
  mood: {
    width: "31.4%",
    aspectRatio: 1,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  offer: { marginTop: 16, borderWidth: 1, borderRadius: 18, padding: 14, gap: 2 },
  sit: { flex: 1, alignItems: "center", justifyContent: "center", gap: 6, minHeight: 360 },
  clock: { fontFamily: "Fraunces_500Medium", fontSize: 64, lineHeight: 76 },
  input: { marginTop: 18, minHeight: 120, borderRadius: 16, borderWidth: 1, padding: 14, fontSize: 16, textAlignVertical: "top" },
  week: { flexDirection: "row", justifyContent: "space-between", marginTop: 24 },
  weekDot: { width: 28, height: 28, borderRadius: 14 },
  carry: { marginTop: 24, borderWidth: 1, borderRadius: 20, padding: 16 },
});
