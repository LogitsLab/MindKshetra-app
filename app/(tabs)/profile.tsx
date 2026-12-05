import React, { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Page, PageTitle } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Avatar, Card, Group, Note, Row, SectionHeading } from "@/components/ui";
import { astrologyApi, chatApi, sadhanaApi, userApi } from "@/api/endpoints";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useFocusRefresh } from "@/hooks/useFocusRefresh";
import { useNotifications } from "@/hooks/useNotifications";
import { useNum, useTr, useYou } from "@/hooks/useYou";
import { getGuestPracticeDays, getGuestStreakCurrent } from "@/storage/local";
import { dayMonth } from "@/utils/dates";

/**
 * You (design v3: You, YouGuest). The avatar at the top of every tab opens it.
 */
type Counts = { saved?: number; journal?: number; chats?: number; charts?: number };

function deviceTz(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

export default function YouScreen() {
  const router = useRouter();
  const tr = useTr();
  const num = useNum();
  const { lang } = useLanguage();
  const { colors } = useTheme();
  const { user, isSignedIn, isAnonymous } = useAuth();
  const { fullName, initial, isMember } = useYou();
  const notifications = useNotifications();
  const [streak, setStreak] = useState(0);
  const [doneToday, setDoneToday] = useState(false);
  const [guestDays, setGuestDays] = useState(0);
  const [counts, setCounts] = useState<Counts>({});

  useFocusRefresh(
    `you:${user?.id ?? "none"}`,
    async (alive) => {
      const [visit, summary, days, guestStreak] = await Promise.all([
        isSignedIn ? userApi.streak().catch(() => null) : Promise.resolve(null),
        isSignedIn ? sadhanaApi.summary(deviceTz()).catch(() => null) : Promise.resolve(null),
        getGuestPracticeDays(),
        getGuestStreakCurrent(),
      ]);
      if (!alive()) return;
      setStreak(Math.max(visit?.current ?? 0, isMember ? 0 : guestStreak));
      setDoneToday(Boolean(summary?.doneToday?.length));
      setGuestDays(days.length);
      if (!isMember) return;
      const [saved, journal, chats, charts] = await Promise.all([
        userApi.favorites().then((r) => r.slokas.length).catch(() => undefined),
        userApi.journal().then((r) => r.entries.length).catch(() => undefined),
        chatApi.sessions(50).then((r) => r.sessions.length).catch(() => undefined),
        astrologyApi.members().then((r) => r.members.length).catch(() => undefined),
      ]);
      if (alive()) setCounts({ saved, journal, chats, charts });
    },
    { ttlMs: 15_000, resetKey: `${isSignedIn}:${isAnonymous}` }
  );

  const count = (n?: number) => (typeof n === "number" ? num(n) : undefined);
  const notifValue = notifications.loaded
    ? notifications.onCount > 0
      ? tr(`${notifications.onCount} on`, `${num(notifications.onCount)} चालू`)
      : tr("Off", "बंद")
    : undefined;

  const preferences = (
    <>
      <SectionHeading title={tr("Preferences", "पसंद")} />
      <Group>
        <Row icon="settings" title={tr("Settings", "सेटिंग्स")} testID="you-settings" onPress={() => router.push("/account/personalize")} />
        <Row
          icon="bell"
          title={tr("Notifications", "सूचनाएँ")}
          value={notifValue}
          testID="you-notifications"
          onPress={() => router.push("/account/notifications")}
        />
        <Row icon="sun" title={tr("Wallpapers", "वॉलपेपर")} testID="you-wallpapers" onPress={() => router.push("/wallpapers")} />
      </Group>
      <SectionHeading title={tr("Support", "सहारा")} />
      <Group>
        <Row icon="heart" title={tr("Care and helplines", "देखभाल और हेल्पलाइन")} testID="you-care" onPress={() => router.push("/care")} />
        <Row
          icon="diya"
          title={tr("Dāna", "दान")}
          subtitle={tr("Keep MindKshetra free for everyone", "MindKshetra को सबके लिए निःशुल्क रखें")}
          testID="you-dana"
          onPress={() => router.push("/support")}
        />
        <Row
          icon="info"
          title={tr("Help and about", "सहायता और परिचय")}
          subtitle={tr("Questions people ask, write to us", "लोगों के प्रश्न, हमें लिखें")}
          testID="you-about"
          onPress={() => router.push({ pathname: "/support", params: { view: "about" } })}
        />
      </Group>
    </>
  );

  if (!isMember) {
    return (
      <Page testID="screen-you-guest" badge fallback="/(tabs)/home">
        <PageTitle>{tr("You", "आप")}</PageTitle>
        <Text variant="label" style={styles.eyebrowGap}>
          {tr("Practising as a guest", "अतिथि के रूप में अभ्यास")}
        </Text>
        <Card lamp style={styles.cardGap}>
          <Text variant="title">{tr("Your progress lives on this phone", "आपकी प्रगति इसी फ़ोन पर है")}</Text>
          <Text variant="soft" style={{ marginTop: 6 }}>
            {tr(
              "A free account keeps your practice, journal and charts safe, and on every device. Nothing you have done so far is lost.",
              "एक निःशुल्क खाता आपका अभ्यास, डायरी और कुंडलियाँ सुरक्षित रखता है, हर डिवाइस पर। अब तक का कुछ भी नहीं खोएगा।"
            )}
          </Text>
          <Button
            testID="you-save-progress"
            style={{ marginTop: 18 }}
            label={tr("Save your progress", "अपनी प्रगति सहेजें")}
            onPress={() => router.push("/sign-in")}
          />
          <Button
            variant="text"
            label={tr("I already have an account", "मेरा खाता पहले से है")}
            onPress={() => router.push("/sign-in")}
          />
        </Card>
        <SectionHeading title={tr("Your library", "आपका संग्रह")} />
        <Group>
          <Row
            icon="bookmark"
            title={tr("Saved verses", "सहेजे श्लोक")}
            value={tr("Needs an account", "खाता चाहिए")}
            onPress={() => router.push("/sign-in")}
          />
          <Row
            icon="pencil"
            title={tr("Journal", "डायरी")}
            value={tr("Needs an account", "खाता चाहिए")}
            onPress={() => router.push("/journal")}
          />
          <Row
            icon="calendar"
            title={tr("Your practice record", "आपका अभ्यास-लेखा")}
            subtitle={tr(
              `${guestDays} ${guestDays === 1 ? "day" : "days"}, kept on this phone`,
              `${num(guestDays)} दिन, इसी फ़ोन पर`
            )}
            testID="you-progress"
            onPress={() => router.push("/account/progress")}
          />
        </Group>
        {preferences}
      </Page>
    );
  }

  const since = user?.created_at ? dayMonth(user.created_at, lang) : "";

  return (
    <Page testID="screen-you" badge fallback="/(tabs)/home">
      <PageTitle>{tr("You", "आप")}</PageTitle>
      <Pressable
        testID="you-profile"
        accessibilityRole="button"
        onPress={() => router.push("/account/profile")}
        style={({ pressed }) => [
          styles.person,
          { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.85 : 1 },
        ]}
      >
        <Avatar initial={initial} size={56} label={fullName || tr("Profile", "प्रोफ़ाइल")} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="title" numberOfLines={1}>
            {fullName || user?.email || tr("Your profile", "आपकी प्रोफ़ाइल")}
          </Text>
          {since ? (
            <Text variant="muted">{tr(`Practising since ${since}`, `${since} से अभ्यास`)}</Text>
          ) : null}
        </View>
      </Pressable>

      <Pressable
        testID="you-streak"
        accessibilityRole="button"
        onPress={() => router.push("/account/progress")}
        style={({ pressed }) => [
          styles.streak,
          { backgroundColor: colors.raised, borderColor: colors.brassOutline, opacity: pressed ? 0.85 : 1 },
        ]}
      >
        <View style={[styles.streakNum, { backgroundColor: colors.brassTint }]}>
          <Text variant="title" color={colors.brassSoft}>
            {num(streak)}
          </Text>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="body">
            {tr(`${streak} ${streak === 1 ? "day" : "days"} in a row`, `लगातार ${num(streak)} दिन`)}
          </Text>
          <Text variant="muted">
            {doneToday
              ? tr("Today’s practice is done.", "आज का अभ्यास हो गया।")
              : tr("Today’s practice is still open.", "आज का अभ्यास अभी बाकी है।")}{" "}
            <Text variant="muted" color={colors.brassSoft}>
              {tr("Your practice record", "आपका अभ्यास-लेखा")}
            </Text>
          </Text>
        </View>
      </Pressable>

      <SectionHeading title={tr("Your library", "आपका संग्रह")} />
      <Group>
        <Row icon="bookmark" title={tr("Saved verses", "सहेजे श्लोक")} value={count(counts.saved)} testID="you-saved" onPress={() => router.push("/favorites")} />
        <Row icon="pencil" title={tr("Journal", "डायरी")} value={count(counts.journal)} testID="you-journal" onPress={() => router.push("/journal")} />
        <Row
          icon="quote"
          title={tr("Conversations with Madhav", "माधव से बातचीत")}
          value={count(counts.chats)}
          testID="you-conversations"
          onPress={() => router.push("/madhav-history")}
        />
        <Row icon="chart" title={tr("Saved charts", "सहेजी कुंडलियाँ")} value={count(counts.charts)} testID="you-charts" onPress={() => router.push("/astrology/members")} />
      </Group>
      {preferences}
      <Note center style={{ marginTop: 24 }}>
        {tr("Free, without ads or paywalls, and always will be.", "निःशुल्क, बिना विज्ञापन या पेवॉल के, और सदा रहेगा।")}
      </Note>
    </Page>
  );
}

const styles = StyleSheet.create({
  eyebrowGap: { marginTop: 18 },
  cardGap: { marginTop: 10 },
  person: {
    marginTop: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
  },
  streak: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
  },
  streakNum: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
});
