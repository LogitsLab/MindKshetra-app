import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Screen } from "@/components/Screen";
import { KeyboardFormScroll, fieldInputProps, multilineInputProps } from "@/components/KeyboardForm";
import { Text } from "@/components/Text";
import { Button, Hairline } from "@/components/Button";
import { AppleSignInButton } from "@/components/AppleSignInButton";
import { Panel } from "@/components/Panel";
import { BrandMark } from "@/components/BrandMark";
import { BRAND_CREDIT, BRAND_NAME, BrandNavLabel } from "@/components/BrandWordmark";
import { PracticeMarks } from "@/components/PracticeMarks";
import { Group, Row, SectionHeading, Segmented } from "@/components/ui";
import { FluteSettings } from "@/components/FluteSwitch";
import { usePanchangCity } from "@/hooks/usePanchangCity";
import {
  chatApi,
  notificationPrefsApi,
  profileApi,
  userApi,
  votdApi,
} from "@/api/endpoints";
import {
  getPushPermission,
  pushSupported,
  pushUnavailableReason,
  registerPush,
  requestPushPermission,
  unregisterPush,
  type PushPermission,
} from "@/notifications/push";
import { clearChatSessionId, clearUserLocalState, getStoredPushToken } from "@/storage/local";
import { useAuth } from "@/context/AuthContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { useLanguage } from "@/context/LanguageContext";
import { useTextScale, type TextScaleId } from "@/context/TextScaleContext";
import { useTheme } from "@/context/ThemeContext";
import { brandLinkRows } from "@/lib/brandLinks";
import { radii, spacing } from "@/theme/tokens";
import { getAppVersionLabel } from "@/utils/appVersion";

export default function AccountScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ auth_error?: string }>();
  const { colors, preference, setPreference } = useTheme();
  const { lang, setLang, t } = useLanguage();
  const { city: panchangCity } = usePanchangCity();
  const panchangCityName = lang === "hi" ? panchangCity.nameHi ?? panchangCity.name : panchangCity.name;
  const { scale, setScale } = useTextScale();
  const {
    user,
    loading,
    configured,
    isAnonymous,
    isSignedIn,
    signInAnonymously,
    signInWithEmail,
    signInWithGoogle,
    signInWithApple,
    signInWithPassword,
    signOut,
    emailCooldownSec,
    lastMergeRestored,
    clearLastMergeRestored,
  } = useAuth();
  const { resetComplete } = useOnboarding();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [linkSent, setLinkSent] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [streak, setStreak] = useState(0);
  const [growth, setGrowth] = useState<{
    sessions: number;
    versesCompleted: number;
    durationMinutes: number;
    mantras: number;
    seekerLabel: string | null;
    seekerLevel: number | null;
  } | null>(null);
  const [deleteStage, setDeleteStage] = useState<
    "idle" | "confirming" | "deleting"
  >("idle");

  const [votdConfigured, setVotdConfigured] = useState(false);
  const [votdTestingMode, setVotdTestingMode] = useState(false);
  const [votdEnabled, setVotdEnabled] = useState(true);
  const [prefsBusy, setPrefsBusy] = useState(false);
  const [prefsHydrationError, setPrefsHydrationError] = useState(false);

  // Push notifications: device state (permission + registered token) plus
  // the server's notification-preferences row for signed-in members.
  const pushAvailable = pushSupported();
  const pushBlockReason = pushUnavailableReason();
  const pushUnavailableCopy =
    pushBlockReason === "simulator"
      ? t("notifUnavailableSimulator")
      : pushBlockReason === "expo-go"
        ? t("notifUnavailableExpoGo")
        : pushBlockReason === "credentials"
          ? t("notifUnavailableCredentials")
          : t("notifUnavailable");
  const [pushPermission, setPushPermission] =
    useState<PushPermission>("undetermined");
  const [pushRegistered, setPushRegistered] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(true);
  const [notifDailyVerse, setNotifDailyVerse] = useState(false);
  const [notifStreakReminder, setNotifStreakReminder] = useState(false);
  const [notifFestivalReminders, setNotifFestivalReminders] = useState(false);
  const [sendHourLocal, setSendHourLocal] = useState(8);
  const [pushBusy, setPushBusy] = useState(false);
  const [votdEmailStatus, setVotdEmailStatus] = useState<
    "idle" | "sending" | "sent"
  >("idle");
  const [handle, setHandle] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [profileBusy, setProfileBusy] = useState(false);

  useEffect(() => {
    if (!isSignedIn || isAnonymous) {
      setHandle("");
      setDisplayName("");
      setBio("");
      return;
    }
    let alive = true;
    setPrefsHydrationError(false);
    void profileApi
      .get()
      .then((data) => {
        if (!alive || !data.profile) return;
        setHandle(data.profile.handle ?? "");
        setDisplayName(data.profile.display_name ?? "");
        setBio(data.profile.bio ?? "");
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [isSignedIn, isAnonymous]);

  useEffect(() => {
    const authError = Array.isArray(params.auth_error)
      ? params.auth_error[0]
      : params.auth_error;
    if (!authError) return;
    // Google AuthSession can succeed while a stale callback still lands with
    // auth_error — don't scare a signed-in account holder.
    if (isSignedIn && !isAnonymous) return;
    if (authError === "otp_expired") setMessage(t("authLinkExpired"));
    else setMessage(t("authLinkFailed"));
    setEmailOpen(true);
  }, [params.auth_error, t, isSignedIn, isAnonymous]);
  useEffect(() => {
    if (!isSignedIn) {
      setStreak(0);
      setGrowth(null);
      return;
    }
    userApi
      .streak()
      .then((s) => setStreak(s.current ?? 0))
      .catch(() => undefined);
    if (isAnonymous) {
      setGrowth(null);
      return;
    }
    userApi
      .progressSummary("monthly")
      .then((data) => {
        setGrowth({
          sessions: data.sessions ?? 0,
          versesCompleted: data.versesCompleted ?? 0,
          durationMinutes: data.durationMinutes ?? 0,
          mantras: data.mantras ?? 0,
          seekerLabel: data.seeker
            ? lang === "hi"
              ? data.seeker.labelHi
              : data.seeker.labelEn
            : null,
          seekerLevel: data.seeker?.level ?? null,
        });
      })
      .catch(() => setGrowth(null));
  }, [isSignedIn, isAnonymous, lang]);

  useEffect(() => {
    if (!isSignedIn || isAnonymous) {
      setVotdConfigured(false);
      setVotdTestingMode(false);
      setVotdEnabled(true);
      return;
    }
    let alive = true;
    Promise.all([
      votdApi.status().catch(() => null),
      userApi.preferences().catch(() => null),
    ]).then(([status, prefs]) => {
      if (!alive) return;
      if (!status || !prefs) setPrefsHydrationError(true);
      if (status) {
        setVotdConfigured(Boolean(status.configured));
        setVotdTestingMode(Boolean(status.testingMode));
        setVotdEnabled(Boolean(status.enabled));
      }
      if (typeof prefs?.votdEmailEnabled === "boolean") {
        setVotdEnabled(prefs.votdEmailEnabled);
      }
    });
    return () => {
      alive = false;
    };
  }, [isSignedIn, isAnonymous]);

  // Device-level push state — read for everyone, guests included, since
  // token registration works anonymously.
  useEffect(() => {
    let alive = true;
    void Promise.all([getPushPermission(), getStoredPushToken()]).then(
      ([permission, token]) => {
        if (!alive) return;
        setPushPermission(permission);
        setPushRegistered(Boolean(token) && permission === "granted");
      }
    );
    return () => {
      alive = false;
    };
  }, []);

  // Server notification preferences — members only; the server creates
  // defaults on first read.
  useEffect(() => {
    if (!isSignedIn || isAnonymous) {
      setPushEnabled(true);
      setNotifDailyVerse(false);
      setNotifStreakReminder(false);
      setNotifFestivalReminders(false);
      setSendHourLocal(8);
      return;
    }
    let alive = true;
    notificationPrefsApi
      .get()
      .then((prefs) => {
        if (!alive) return;
        setPushEnabled(prefs.pushEnabled);
        setNotifDailyVerse(prefs.dailyVerse);
        setNotifStreakReminder(prefs.streakReminder);
        setNotifFestivalReminders(Boolean(prefs.festivalReminders));
        setSendHourLocal(prefs.sendHourLocal);
      })
      .catch(() => {
        if (alive) setPrefsHydrationError(true);
      });
    return () => {
      alive = false;
    };
  }, [isSignedIn, isAnonymous]);

  async function run(action: () => Promise<boolean | void>, ok?: string) {
    setBusy(true);
    setMessage(null);
    try {
      await action();
      if (ok) setMessage(ok);
    } catch (e) {
      const raw = (e as Error).message || "";
      if (
        raw === "EMAIL_QUOTA" ||
        raw === "RATE_LIMITED" ||
        /rate|too many|wait a minute/i.test(raw)
      ) {
        setMessage(t("authEmailQuota"));
      } else {
        setMessage(raw);
      }
    } finally {
      setBusy(false);
    }
  }

  async function onToggleVotdEmails() {
    const next = !votdEnabled;
    setPrefsBusy(true);
    setMessage(null);
    try {
      const data = await userApi.updatePreferences({ votdEmailEnabled: next });
      setVotdEnabled(Boolean(data.votdEmailEnabled));
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setPrefsBusy(false);
    }
  }

  const isMember = isSignedIn && !isAnonymous;
  const pushMasterOn = pushRegistered && (!isMember || pushEnabled);

  async function patchNotifPrefs(
    body: Partial<{
      pushEnabled: boolean;
      dailyVerse: boolean;
      streakReminder: boolean;
      festivalReminders: boolean;
      sendHourLocal: number;
    }>
  ) {
    setPrefsBusy(true);
    setMessage(null);
    try {
      const data = await notificationPrefsApi.update(body);
      setPushEnabled(data.pushEnabled);
      setNotifDailyVerse(data.dailyVerse);
      setNotifStreakReminder(data.streakReminder);
      setNotifFestivalReminders(Boolean(data.festivalReminders));
      setSendHourLocal(data.sendHourLocal);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setPrefsBusy(false);
    }
  }

  /**
   * Master toggle. Off: the device token is disabled on the server and, for
   * members, pushEnabled goes false. On: OS permission (asking only if it
   * was never asked or was re-enabled), token registration, pushEnabled true.
   */
  async function onTogglePushMaster() {
    if (pushBusy) return;
    setPushBusy(true);
    setMessage(null);
    const previousPushEnabled = pushEnabled;
    try {
      if (pushMasterOn) {
        await unregisterPush();
        setPushRegistered(false);
        if (isMember) {
          try {
            const data = await notificationPrefsApi.update({
              pushEnabled: false,
            });
            setPushEnabled(data.pushEnabled);
          } catch {
            const restoredToken = await registerPush();
            setPushRegistered(Boolean(restoredToken));
            setPushEnabled(previousPushEnabled);
            setMessage(t("preferencesPatchFailed"));
          }
        }
        return;
      }

      let permission = await getPushPermission();
      if (permission !== "granted") {
        permission = (await requestPushPermission()) ? "granted" : "denied";
      }
      setPushPermission(permission);
      if (permission !== "granted") {
        setMessage(t("notifMasterDenied"));
        return;
      }

      const token = await registerPush();
      if (!token) {
        setMessage(t("notifUnavailable"));
        return;
      }
      setPushRegistered(true);
      if (isMember) {
        try {
          const data = await notificationPrefsApi.update({
            pushEnabled: true,
          });
          setPushEnabled(data.pushEnabled);
        } catch {
          await unregisterPush();
          setPushRegistered(false);
          setPushEnabled(previousPushEnabled);
          setMessage(t("preferencesPatchFailed"));
        }
      }
    } finally {
      setPushBusy(false);
    }
  }

  async function onEmailVotd() {
    if (!votdConfigured) {
      setMessage(t("emailVotdUnavailable"));
      return;
    }
    if (!votdEnabled) {
      setMessage(t("emailVotdDisabled"));
      return;
    }
    setVotdEmailStatus("sending");
    setMessage(null);
    try {
      await votdApi.send();
      setVotdEmailStatus("sent");
    } catch (e) {
      setMessage((e as Error).message);
      setVotdEmailStatus("idle");
    }
  }

  async function onSaveProfile() {
    setProfileBusy(true);
    setMessage(null);
    try {
      await profileApi.save({
        handle: handle.trim().toLowerCase(),
        displayName: displayName.trim(),
        bio: bio.trim(),
      });
      setMessage(t("profileSaved"));
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setProfileBusy(false);
    }
  }

  if (loading) {
    return (
      <Screen>
        <ActivityIndicator
          color={colors.brass}
          style={{ marginTop: spacing.xl }}
        />
      </Screen>
    );
  }

  const showAuth = !isSignedIn || isAnonymous;

  return (
    <Screen testID="screen-profile">
      <KeyboardFormScroll
        contentContainerStyle={{
          paddingBottom: spacing.tabBar + 100,
          paddingTop: spacing.md,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.accountHeader}>
          <View style={styles.accountBrand}>
            <BrandMark size={24} />
            <BrandNavLabel showCredit />
          </View>
          <Text variant="eyebrow" color={colors.brassSoft}>
            {lang === "hi" ? "प्रोफ़ाइल" : "Profile"}
          </Text>
        </View>
        <View style={styles.profileHero}>
          <View style={[styles.avatar, { borderColor: colors.line, backgroundColor: colors.field }]}>
            <Text variant="display" color={colors.brassSoft}>
              {(displayName || user?.email || "S").trim().charAt(0).toUpperCase()}
            </Text>
          </View>
          <Text variant="display" color={colors.brassSoft} style={styles.profileName}>
            {isSignedIn && !isAnonymous
              ? displayName || t("welcomeBack")
              : t("signInTitle")}
          </Text>
          <Text variant="soft" style={styles.profileSubtitle}>
            {isAnonymous
              ? t("upgradeAccountBlurb")
              : isSignedIn
                ? user?.email ?? t("libraryBlurb")
                : t("accountSignInBlurb")}
          </Text>
          {isSignedIn && !isAnonymous ? (
            <View style={[styles.seekerChip, { borderColor: colors.line, backgroundColor: colors.surface }]}>
              <Text variant="eyebrow" color={colors.brassSoft}>
                {lang === "hi" ? "निजी साधक" : "PRIVATE SEEKER"}
              </Text>
            </View>
          ) : null}
        </View>

        {lastMergeRestored ? (
          <Panel style={{ marginTop: spacing.lg }}>
            <Text variant="title" color={colors.brassSoft}>
              {t("mergeRestoredTitle")}
            </Text>
            <Text variant="soft" style={{ marginTop: spacing.sm }}>
              {t("mergeRestoredBlurb")}
            </Text>
            <View style={{ marginTop: spacing.md }}>
              <Button
                label={lang === "hi" ? "ठीक है" : "Dismiss"}
                variant="ghost"
                onPress={clearLastMergeRestored}
              />
            </View>
          </Panel>
        ) : null}

        {isSignedIn && !isAnonymous ? (
          <View style={{ marginTop: spacing.lg, gap: spacing.sm }}>
            <Pressable
              onPress={() => router.push("/account/progress")}
              style={({ pressed }) => [
                styles.journeyBand,
                {
                  borderColor: colors.line,
                  backgroundColor: "rgba(201,162,39,0.07)",
                  opacity: pressed ? 0.92 : 1,
                  marginTop: 0,
                },
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text variant="eyebrow" color={colors.brassSoft}>
                  {lang === "hi" ? "प्रगति और वृद्धि" : "Progress & growth"}
                </Text>
                <Text variant="title" style={{ marginTop: spacing.xs, fontSize: 20 }}>
                  {growth?.seekerLabel
                    ? growth.seekerLevel != null
                      ? `${growth.seekerLabel} · L${growth.seekerLevel}`
                      : growth.seekerLabel
                    : lang === "hi"
                      ? "आपकी यात्रा"
                      : "Your journey"}
                </Text>
                <Text variant="muted" style={{ marginTop: 4 }}>
                  {streak > 0
                    ? `${streak} ${t("streakDays")}`
                    : lang === "hi"
                      ? "निजी पहचान — कोई लीडरबोर्ड नहीं"
                      : "Private recognition — no leaderboards"}
                </Text>
              </View>
              <Text color={colors.brassSoft} style={{ fontSize: 22 }}>
                →
              </Text>
            </Pressable>

            <View style={[styles.accountStats, { borderColor: colors.line }]}>
              <Pressable
                style={styles.accountStat}
                onPress={() => router.push("/account/progress")}
              >
                <Text
                  variant="display"
                  color={colors.brassSoft}
                  style={styles.accountStatValue}
                >
                  {streak}
                </Text>
                <Text variant="eyebrow">{t("streakDays")}</Text>
              </Pressable>
              <Pressable
                style={[
                  styles.accountStat,
                  styles.accountStatBorder,
                  { borderColor: colors.hairline },
                ]}
                onPress={() => router.push("/account/progress")}
              >
                <Text
                  variant="display"
                  color={colors.brassSoft}
                  style={styles.accountStatValue}
                >
                  {growth?.sessions ?? "—"}
                </Text>
                <Text variant="eyebrow">
                  {lang === "hi" ? "सत्र" : "SESSIONS"}
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.accountStat,
                  styles.accountStatBorder,
                  { borderColor: colors.hairline },
                ]}
                onPress={() => router.push("/account/progress")}
              >
                <Text
                  variant="display"
                  color={colors.brassSoft}
                  style={styles.accountStatValue}
                >
                  {growth?.versesCompleted ?? "—"}
                </Text>
                <Text variant="eyebrow">
                  {lang === "hi" ? "श्लोक" : "VERSES"}
                </Text>
              </Pressable>
              <Pressable
                style={[
                  styles.accountStat,
                  styles.accountStatBorder,
                  { borderColor: colors.hairline },
                ]}
                onPress={() => router.push("/account/achievements")}
              >
                <Text
                  variant="display"
                  color={colors.brassSoft}
                  style={styles.accountStatValue}
                >
                  ◇
                </Text>
                <Text variant="eyebrow">
                  {lang === "hi" ? "उपलब्धियाँ" : "BADGES"}
                </Text>
              </Pressable>
            </View>

            {growth ? (
              <View
                style={[
                  styles.growthDetail,
                  { borderColor: colors.line, backgroundColor: colors.surface },
                ]}
              >
                <Text variant="eyebrow" color={colors.brassSoft}>
                  {lang === "hi" ? "इस महीने" : "This month"}
                </Text>
                <Text variant="muted" style={{ marginTop: spacing.xs }}>
                  {lang === "hi"
                    ? `${growth.durationMinutes} मिनट · ${growth.mantras} मंत्र`
                    : `${growth.durationMinutes} min · ${growth.mantras} mantras`}
                </Text>
                <View style={styles.growthLinks}>
                  <Pressable onPress={() => router.push("/account/progress")}>
                    <Text variant="muted" color={colors.brassSoft}>
                      {lang === "hi" ? "पूरी प्रगति →" : "Full progress →"}
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => router.push("/account/achievements")}>
                    <Text variant="muted" color={colors.brassSoft}>
                      {lang === "hi" ? "उपलब्धियाँ →" : "Achievements →"}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        {!configured ? (
          <Text
            variant="muted"
            style={{ marginTop: spacing.md, color: colors.danger }}
          >
            {t("authNotConfigured")}
          </Text>
        ) : null}

        {isSignedIn && !isAnonymous ? (
          <Panel
            style={{
              marginTop: spacing.lg,
              backgroundColor: "rgba(201,162,39,0.14)",
              borderColor: "rgba(201,162,39,0.4)",
            }}
          >
            <Text variant="eyebrow" color={colors.brassSoft}>
              {t("profileSectionTitle")}
            </Text>
            <Text variant="muted" style={{ marginTop: spacing.xs }}>
              {t("profileSectionBody")}
            </Text>
            <Text variant="muted" style={{ marginTop: spacing.md }}>
              {t("profileHandle")}
            </Text>
            <TextInput
              value={handle}
              onChangeText={setHandle}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="your_name"
              placeholderTextColor={colors.textMuted}
              {...fieldInputProps}
              style={[
                styles.input,
                {
                  borderColor: colors.line,
                  color: colors.text,
                  marginTop: spacing.xs,
                },
              ]}
            />
            <Text variant="muted" style={{ marginTop: spacing.md }}>
              {t("profileDisplayName")}
            </Text>
            <TextInput
              value={displayName}
              onChangeText={setDisplayName}
              placeholderTextColor={colors.textMuted}
              {...fieldInputProps}
              style={[
                styles.input,
                {
                  borderColor: colors.line,
                  color: colors.text,
                  marginTop: spacing.xs,
                },
              ]}
            />
            <Text variant="muted" style={{ marginTop: spacing.md }}>
              {t("profileBio")}
            </Text>
            <TextInput
              value={bio}
              onChangeText={setBio}
              multiline
              placeholderTextColor={colors.textMuted}
              {...multilineInputProps}
              style={[
                styles.input,
                {
                  borderColor: colors.line,
                  color: colors.text,
                  marginTop: spacing.xs,
                  minHeight: 72,
                },
              ]}
            />
            <View style={{ marginTop: spacing.md }}>
              <Button
                label={profileBusy ? t("medSaving") : t("profileSave")}
                onPress={() => void onSaveProfile()}
                disabled={profileBusy || handle.trim().length < 3}
              />
            </View>
          </Panel>
        ) : null}

        <Hairline style={{ marginVertical: spacing.lg }} />

        {showAuth ? (
          <View testID="screen-auth" style={{ gap: spacing.sm }}>
            <AppleSignInButton
              testID="auth-apple"
              disabled={busy}
              onPress={() => void run(signInWithApple)}
            />

            <Button
              testID="auth-google"
              label={t("signInGoogle")}
              variant="primary"
              loading={busy}
              onPress={() => void run(signInWithGoogle)}
            />

            {!user ? (
              <Button
                testID="auth-guest"
                label={t("guest")}
                variant="ghost"
                loading={busy}
                onPress={() => void run(signInAnonymously)}
              />
            ) : null}

            <Text
              variant="muted"
              style={{ textAlign: "center", marginVertical: spacing.sm }}
            >
              {t("orDivider")}
            </Text>

            {linkSent ? (
              <Panel>
                <Text variant="soft" color={colors.brassSoft}>
                  {t("magicLinkSent")}
                </Text>
                <Text variant="muted" style={{ marginTop: spacing.sm }}>
                  {t("magicLinkHint")}
                </Text>
                {email ? (
                  <Text variant="muted" style={{ marginTop: spacing.xs }}>
                    {email}
                  </Text>
                ) : null}
                <Pressable
                  onPress={() => {
                    setLinkSent(false);
                    setEmail("");
                    setMessage(null);
                    setEmailOpen(true);
                  }}
                  style={{ marginTop: spacing.md }}
                >
                  <Text variant="muted" color={colors.brassSoft}>
                    {t("useDifferentEmail")}
                  </Text>
                </Pressable>
              </Panel>
            ) : emailOpen ? (
              <>
                <Text variant="eyebrow">{t("emailLabel")}</Text>
                <TextInput
                  testID="auth-email-input"
                  value={email}
                  onChangeText={setEmail}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoFocus
                  keyboardType="email-address"
                  textContentType="emailAddress"
                  placeholder={t("emailPlaceholder")}
                  placeholderTextColor={colors.textMuted}
                  {...fieldInputProps}
                  style={[
                    styles.input,
                    {
                      color: colors.text,
                      borderColor: colors.line,
                      backgroundColor: colors.inputBg,
                    },
                  ]}
                />
                <Text variant="eyebrow" style={{ marginTop: spacing.xs }}>
                  {t("passwordLabel")}
                </Text>
                <TextInput
                  testID="auth-password-input"
                  value={password}
                  onChangeText={setPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  secureTextEntry
                  textContentType="password"
                  placeholder={t("passwordPlaceholder")}
                  placeholderTextColor={colors.textMuted}
                  {...fieldInputProps}
                  style={[
                    styles.input,
                    {
                      color: colors.text,
                      borderColor: colors.line,
                      backgroundColor: colors.inputBg,
                    },
                  ]}
                />
                <Button
                  testID="auth-password-submit"
                  label={t("signInPassword")}
                  variant="primary"
                  loading={busy}
                  disabled={!email.trim() || !password}
                  onPress={() =>
                    void run(() =>
                      signInWithPassword(email.trim(), password)
                    )
                  }
                />
                <Button
                  label={
                    busy
                      ? t("sendingLink")
                      : emailCooldownSec > 0
                        ? t("authCooldown").replace(
                            "{seconds}",
                            emailCooldownSec >= 60
                              ? `${Math.ceil(emailCooldownSec / 60)}m`
                              : String(emailCooldownSec)
                          )
                        : t("signInEmail")
                  }
                  testID="auth-email-submit"
                  variant="ghost"
                  loading={busy}
                  disabled={!email.trim() || emailCooldownSec > 0}
                  onPress={() =>
                    void run(async () => {
                      await signInWithEmail(email.trim());
                      setLinkSent(true);
                    }, t("magicLinkSent"))
                  }
                />
                {emailCooldownSec > 0 && !linkSent ? (
                  <Text variant="muted" style={{ marginTop: spacing.xs }}>
                    {emailCooldownSec >= 120
                      ? t("authEmailQuota")
                      : t("authRateLimited")}
                  </Text>
                ) : null}
                <Pressable
                  onPress={() => setEmailOpen(false)}
                  style={{ paddingVertical: spacing.xs }}
                >
                  <Text
                    variant="muted"
                    style={{ textAlign: "center", fontSize: 12 }}
                  >
                    {t("hideEmailSignIn")}
                  </Text>
                </Pressable>
              </>
            ) : (
              <Button
                testID="auth-email-open"
                label={t("useEmailInstead")}
                variant="ghost"
                onPress={() => setEmailOpen(true)}
              />
            )}

            <Text variant="muted" style={{ marginTop: spacing.xs }}>
              {t("authPrivacyNote")}
            </Text>
          </View>
        ) : (
          <View>
            <Text variant="eyebrow" color={colors.brassSoft} style={styles.sectionLabel}>
              {lang === "hi" ? "आपकी यात्रा" : "YOUR JOURNEY"}
            </Text>
            <AccountRow
              label={lang === "hi" ? "व्यक्तिगत करें" : "Personalize"}
              onPress={() => router.push("/account/personalize")}
            />
            <AccountRow
              label={lang === "hi" ? "उपलब्धियाँ" : "Achievements"}
              onPress={() => router.push("/account/achievements")}
            />
            <AccountRow
              label={lang === "hi" ? "प्रगति और स्ट्रिक" : "Progress & streak"}
              onPress={() => router.push("/account/progress")}
            />
            <AccountRow
              label={lang === "hi" ? "जर्नल और चिंतन" : "Journal & reflections"}
              onPress={() => router.push("/journal")}
            />
            <AccountRow
              label={lang === "hi" ? "चिंतन संग्रह" : "Reflection archive"}
              onPress={() => router.push("/account/reflections")}
            />
            <AccountRow label={t("favorites")} onPress={() => router.push("/favorites")} />
            <View style={styles.utilityActions}>
            <Button
              label={t("exportData")}
              variant="ghost"
              loading={busy}
              onPress={() =>
                void run(async () => {
                  const data = await userApi.exportData();
                  await Share.share({
                    message: JSON.stringify(data, null, 2),
                    title: "MindKshetra export",
                  });
                })
              }
            />
            <Button
              testID="account-sign-out"
              label={t("signOut")}
              variant="danger"
              loading={busy}
              onPress={() => void run(signOut)}
            />
            </View>

            {deleteStage === "idle" ? (
              <Pressable
                onPress={() => setDeleteStage("confirming")}
                style={{ paddingVertical: spacing.xs }}
              >
                <Text
                  variant="muted"
                  style={{ textAlign: "center", fontSize: 12 }}
                >
                  {t("deleteAccount")}
                </Text>
              </Pressable>
            ) : (
              <Panel
                style={{
                  borderColor: colors.danger,
                  borderWidth: StyleSheet.hairlineWidth * 2,
                }}
              >
                <Text variant="soft">{t("deleteAccountBlurb")}</Text>
                <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
                  <Button
                    label={t("deleteAccountConfirm")}
                    variant="danger"
                    loading={deleteStage === "deleting"}
                    onPress={() =>
                      void (async () => {
                        setDeleteStage("deleting");
                        try {
                          await userApi.deleteAccount();
                          await signOut();
                          await clearUserLocalState();
                          router.replace("/");
                        } catch {
                          setMessage(t("deleteAccountFailed"));
                          setDeleteStage("idle");
                        }
                      })()
                    }
                  />
                  <Button
                    label={t("deleteAccountCancel")}
                    variant="ghost"
                    disabled={deleteStage === "deleting"}
                    onPress={() => setDeleteStage("idle")}
                  />
                </View>
              </Panel>
            )}
          </View>
        )}

        {message ? (
          <Text
            variant="soft"
            style={{
              marginTop: spacing.md,
              color:
                message === t("authLinkExpired") ||
                message === t("authLinkFailed")
                  ? colors.danger
                  : colors.brassSoft,
            }}
          >
            {message}
          </Text>
        ) : null}

        {/* Verse email — signed-in members only (matches web) */}
        {isSignedIn && !isAnonymous ? (
          <>
            <Hairline style={{ marginVertical: spacing.lg }} />
            <Text variant="eyebrow">{t("preferencesTitle")}</Text>
            <Text variant="soft" style={{ marginTop: spacing.xs }}>
              {t("preferencesBlurb")}
            </Text>
            {prefsHydrationError ? (
              <Text
                accessibilityRole="alert"
                variant="soft"
                color={colors.danger}
                style={{ marginTop: spacing.sm }}
              >
                {t("preferencesHydrationFailed")}
              </Text>
            ) : null}
            <Panel style={{ marginTop: spacing.md }}>
              <View style={styles.votdRow}>
                <View style={{ flex: 1, paddingRight: spacing.md }}>
                  <Text variant="body">{t("votdEmailToggle")}</Text>
                  <Text variant="muted" style={{ marginTop: spacing.xs }}>
                    {t("votdEmailToggleBlurb")}
                  </Text>
                  {!votdConfigured ? (
                    <Text
                      variant="muted"
                      style={{ marginTop: spacing.xs, opacity: 0.8 }}
                    >
                      {t("votdEmailNotReady")}
                    </Text>
                  ) : votdTestingMode ? (
                    <Text
                      variant="muted"
                      style={{ marginTop: spacing.xs, opacity: 0.8 }}
                    >
                      {t("votdEmailTestingMode")}
                    </Text>
                  ) : null}
                </View>
                <Pressable
                  accessibilityRole="switch"
                  accessibilityState={{ checked: votdEnabled }}
                  disabled={prefsBusy}
                  onPress={() => void onToggleVotdEmails()}
                  style={[
                    styles.switch,
                    {
                      borderColor: votdEnabled ? colors.brass : colors.line,
                      backgroundColor: votdEnabled
                        ? "rgba(201,162,39,0.25)"
                        : colors.surface,
                      opacity: prefsBusy ? 0.5 : 1,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.switchKnob,
                      {
                        backgroundColor: colors.brassSoft,
                        alignSelf: votdEnabled ? "flex-end" : "flex-start",
                        opacity: votdEnabled ? 1 : 0.5,
                      },
                    ]}
                  />
                </Pressable>
              </View>
              {votdConfigured && votdEnabled ? (
                <Pressable
                  onPress={() => void onEmailVotd()}
                  disabled={votdEmailStatus === "sending"}
                  style={{ marginTop: spacing.md }}
                >
                  <Text variant="muted" color={colors.brassSoft}>
                    {votdEmailStatus === "sending"
                      ? t("emailVotdSending")
                      : votdEmailStatus === "sent"
                        ? t("emailVotdSent")
                        : t("emailVotd")}
                  </Text>
                </Pressable>
              ) : null}
            </Panel>
          </>
        ) : null}

        <Hairline style={{ marginVertical: spacing.lg }} />

        {/* Notifications — the master switch is device-level and works for
            guests too (tokens upsert anonymously); category choices and the
            delivery hour live on the account. */}
        <Text variant="eyebrow">{t("notifTitle")}</Text>
        <Text variant="soft" style={{ marginTop: spacing.xs }}>
          {t("notifBlurb")}
        </Text>
        <Panel style={{ marginTop: spacing.md }}>
          <View style={styles.votdRow}>
            <View style={{ flex: 1, paddingRight: spacing.md }}>
              <Text variant="body">{t("notifMaster")}</Text>
              <Text variant="muted" style={{ marginTop: spacing.xs }}>
                {t("notifMasterBlurb")}
              </Text>
              {!pushAvailable ? (
                <Text
                  variant="muted"
                  style={{ marginTop: spacing.xs, opacity: 0.8 }}
                >
                  {pushUnavailableCopy}
                </Text>
              ) : pushPermission === "denied" && !pushMasterOn ? (
                <Text
                  variant="muted"
                  style={{ marginTop: spacing.xs, opacity: 0.8 }}
                >
                  {t("notifMasterDenied")}
                </Text>
              ) : null}
            </View>
            <ToggleSwitch
              checked={pushMasterOn}
              disabled={pushBusy || !pushAvailable}
              onPress={() => void onTogglePushMaster()}
            />
          </View>

          <Hairline style={{ marginVertical: spacing.md }} />

          {isMember ? (
            <>
              <View style={styles.votdRow}>
                <View style={{ flex: 1, paddingRight: spacing.md }}>
                  <Text variant="body">{t("notifDailyVerse")}</Text>
                  <Text variant="muted" style={{ marginTop: spacing.xs }}>
                    {t("notifDailyVerseBlurb")}
                  </Text>
                </View>
                <ToggleSwitch
                  checked={notifDailyVerse}
                  disabled={prefsBusy}
                  onPress={() =>
                    void patchNotifPrefs({ dailyVerse: !notifDailyVerse })
                  }
                />
              </View>

              {notifDailyVerse ? (
                <View style={{ marginTop: spacing.md }}>
                  <Text variant="muted">{t("notifDailyVerseHour")}</Text>
                  <Text
                    variant="muted"
                    style={{ marginTop: spacing.xs, opacity: 0.8 }}
                  >
                    {t("notifDailyVerseHourBlurb")}
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.hourRow}
                  >
                    {Array.from({ length: 18 }, (_, i) => i + 4).map((hour) => {
                      const active = sendHourLocal === hour;
                      return (
                        <Pressable
                          key={hour}
                          disabled={prefsBusy}
                          onPress={() =>
                            void patchNotifPrefs({ sendHourLocal: hour })
                          }
                          style={[
                            styles.hourChip,
                            {
                              borderColor: active ? colors.brass : colors.line,
                              backgroundColor: active
                                ? "rgba(201,162,39,0.18)"
                                : colors.surface,
                              opacity: prefsBusy ? 0.5 : 1,
                            },
                          ]}
                        >
                          <Text
                            variant="muted"
                            style={{
                              color: active
                                ? colors.brassSoft
                                : colors.textMuted,
                            }}
                          >
                            {hour}:00
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              ) : null}

              <Hairline style={{ marginVertical: spacing.md }} />

              <View style={styles.votdRow}>
                <View style={{ flex: 1, paddingRight: spacing.md }}>
                  <Text variant="body">{t("notifStreakReminder")}</Text>
                  <Text variant="muted" style={{ marginTop: spacing.xs }}>
                    {t("notifStreakReminderBlurb")}
                  </Text>
                </View>
                <ToggleSwitch
                  checked={notifStreakReminder}
                  disabled={prefsBusy}
                  onPress={() =>
                    void patchNotifPrefs({
                      streakReminder: !notifStreakReminder,
                    })
                  }
                />
              </View>

              <Hairline style={{ marginVertical: spacing.md }} />

              <View style={styles.votdRow}>
                <View style={{ flex: 1, paddingRight: spacing.md }}>
                  <Text variant="body">{t("notifFestivalReminders")}</Text>
                  <Text variant="muted" style={{ marginTop: spacing.xs }}>
                    {t("notifFestivalRemindersHint")}
                  </Text>
                </View>
                <ToggleSwitch
                  checked={notifFestivalReminders}
                  disabled={prefsBusy}
                  onPress={() =>
                    void patchNotifPrefs({
                      festivalReminders: !notifFestivalReminders,
                    })
                  }
                />
              </View>
            </>
          ) : (
            <Text variant="muted">{t("notifGuestRow")}</Text>
          )}
        </Panel>

        <PracticeMarks />

        <Hairline style={{ marginVertical: spacing.lg }} />

        {/* Design v3 settings: Language, Appearance, Sound, Reading, Practice, Privacy. */}
        <SectionHeading title={lang === "hi" ? "भाषा" : "Language"} />
        <Segmented
          options={[
            { value: "en", label: "English" },
            { value: "hi", label: "हिंदी" },
          ]}
          value={lang}
          onChange={(v) => setLang(v as "en" | "hi")}
        />
        <Text variant="muted" style={{ marginTop: 10 }}>
          {lang === "hi"
            ? "सब कुछ दोनों भाषाओं में, साथ-साथ लिखा गया है। कुछ भी मशीन से अनुवादित नहीं है।"
            : "Everything is written in both languages, side by side. Nothing is machine-translated."}
        </Text>

        <SectionHeading title={lang === "hi" ? "रूप-रंग" : "Appearance"} />
        <Segmented
          options={[
            { value: "system", label: lang === "hi" ? "सिस्टम" : "System" },
            { value: "light", label: lang === "hi" ? "हल्का" : "Light" },
            { value: "dark", label: lang === "hi" ? "गहरा" : "Dark" },
          ]}
          value={preference}
          onChange={(v) => setPreference(v as "system" | "light" | "dark")}
        />
        <Text variant="muted" style={{ marginTop: 10 }} testID="account-theme">
          {lang === "hi"
            ? "सिस्टम आपके फ़ोन के अनुसार चलता है: फ़ोन ऐसा करे तो दिन में हल्का और रात में गहरा।"
            : "System follows your phone, light by day and dark by night if your phone does."}
        </Text>

        <FluteSettings />

        <SectionHeading title={lang === "hi" ? "पढ़ना" : "Reading"} />
        <Text variant="label">{t("textSizeLabel")}</Text>
        <Segmented
          style={{ marginTop: 8 }}
          options={(
            [
              ["sm", t("textSizeSmall")],
              ["md", t("textSizeMedium")],
              ["lg", t("textSizeLarge")],
            ] as [TextScaleId, string][]
          ).map(([value, label]) => ({ value, label }))}
          value={scale}
          onChange={(v) => setScale(v as TextScaleId)}
        />
        <Text variant="muted" style={{ marginTop: 10 }}>
          {t("textSizeBlurb")}
        </Text>

        <SectionHeading title={lang === "hi" ? "अभ्यास" : "Practice"} />
        <Group>
          <Row
            icon="pin"
            testID="account-panchang-city"
            title={lang === "hi" ? "पंचांग शहर" : "Panchang city"}
            value={panchangCityName}
            onPress={() => router.push("/panchang-city")}
          />
          <Row
            icon="pulse"
            title={lang === "hi" ? "गति" : "Motion"}
            subtitle={
              lang === "hi"
                ? "कम गति हर एनिमेशन बंद कर देती है"
                : "Reduced motion turns every animation off"
            }
            value={lang === "hi" ? "फ़ोन के अनुसार" : "As your phone"}
          />
        </Group>

        <SectionHeading title={lang === "hi" ? "निजता और डेटा" : "Privacy and data"} />
        <Group>
          <Row
            icon="shield"
            testID="account-privacy"
            title={lang === "hi" ? "निजता, सीधे शब्दों में" : "Privacy, plainly"}
            onPress={() => router.push("/privacy")}
          />
          {isSignedIn ? (
            <Row
              icon="trash"
              danger
              testID="account-delete-chats"
              title={lang === "hi" ? "सारी बातचीत मिटाएँ" : "Delete all conversations"}
              subtitle={
                lang === "hi"
                  ? "माधव के साथ आपकी हर बातचीत, स्थायी रूप से"
                  : "Every conversation with Madhav, permanently"
              }
              onPress={() =>
                Alert.alert(
                  lang === "hi" ? "सारी बातचीत मिटाएँ?" : "Delete all conversations?",
                  lang === "hi"
                    ? "इन्हें वापस नहीं लाया जा सकता।"
                    : "They can’t be brought back.",
                  [
                    { text: lang === "hi" ? "रहने दें" : "Keep them", style: "cancel" },
                    {
                      text: lang === "hi" ? "सब मिटाएँ" : "Delete all",
                      style: "destructive",
                      onPress: () => {
                        void chatApi
                          .removeAll()
                          .then(async () => {
                            await clearChatSessionId();
                            setMessage(lang === "hi" ? "सारी बातचीत मिटा दी गई।" : "All conversations deleted.");
                          })
                          .catch(() => setMessage(lang === "hi" ? "नहीं मिटा पाए। फिर कोशिश करें।" : "Couldn’t delete. Try again."));
                      },
                    },
                  ]
                )
              }
            />
          ) : null}
        </Group>

        <Panel style={{ marginTop: spacing.xl }}>
          <Text variant="title" style={{ fontSize: 18 }}>
            {lang === "hi" ? "हमसे जुड़ें" : "Follow us"}
          </Text>
          <View style={{ marginTop: spacing.sm, gap: spacing.sm }}>
            {brandLinkRows().map((row) => (
              <Pressable
                key={row.id}
                accessibilityRole="link"
                onPress={() => void Linking.openURL(row.href)}
              >
                <Text color={colors.brassSoft}>{row.label}</Text>
              </Pressable>
            ))}
          </View>
        </Panel>


        <Text
          variant="muted"
          style={{
            marginTop: spacing.md,
            textAlign: "center",
            fontSize: 12,
            lineHeight: 18,
            opacity: 0.75,
          }}
        >
          {BRAND_NAME}
          {"\n"}
          {BRAND_CREDIT}
          {"\n"}
          {getAppVersionLabel()}
        </Text>

        {__DEV__ ? (
          <Pressable
            onPress={() => {
              void resetComplete().then(() => router.replace("/onboarding"));
            }}
            style={{ marginTop: spacing.md }}
          >
            <Text variant="muted" style={{ textAlign: "center", opacity: 0.7 }}>
              Replay onboarding (dev)
            </Text>
          </Pressable>
        ) : null}
      </KeyboardFormScroll>
    </Screen>
  );
}

function ToggleSwitch({
  checked,
  disabled,
  onPress,
}: {
  checked: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const { t } = useLanguage();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked }}
      accessibilityLabel={checked ? t("notifOn") : t("notifOff")}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.switch,
        {
          borderColor: checked ? colors.brass : colors.line,
          backgroundColor: checked
            ? "rgba(201,162,39,0.25)"
            : colors.surface,
          opacity: disabled ? 0.5 : 1,
        },
      ]}
    >
      <View
        style={[
          styles.switchKnob,
          {
            backgroundColor: colors.brassSoft,
            alignSelf: checked ? "flex-end" : "flex-start",
            opacity: checked ? 1 : 0.5,
          },
        ]}
      />
    </Pressable>
  );
}

function AccountRow({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={[styles.accountRow, { borderColor: colors.hairline }]}
    >
      <Text variant="body">{label}</Text>
      <Text color={colors.brassSoft}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  accountHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  accountBrand: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    flexShrink: 1,
  },
  profileHero: {
    alignItems: "center",
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
  },
  avatar: {
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  profileName: { marginTop: spacing.md, textAlign: "center" },
  profileSubtitle: { marginTop: spacing.xs, textAlign: "center" },
  seekerChip: {
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: radii.xl,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginTop: spacing.md,
  },
  journeyBand: {
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  accountStats: {
    flexDirection: "row",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: spacing.lg,
  },
  accountStat: {
    flex: 1,
    alignItems: "center",
    paddingVertical: spacing.md,
  },
  accountStatBorder: { borderLeftWidth: StyleSheet.hairlineWidth },
  accountStatValue: { fontSize: 20, lineHeight: 26 },
  growthDetail: {
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: radii.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  growthLinks: {
    marginTop: spacing.md,
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  sectionLabel: { marginBottom: spacing.sm },
  accountRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  utilityActions: { gap: spacing.sm, marginTop: spacing.lg },
  input: {
    minHeight: 48,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    fontFamily: "Sora_400Regular",
  },
  row: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  votdRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  hourRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: spacing.sm,
    paddingRight: spacing.md,
  },
  hourChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  switch: {
    width: 56,
    height: 32,
    borderRadius: radii.sm,
    borderWidth: StyleSheet.hairlineWidth * 2,
    paddingHorizontal: 4,
    paddingVertical: 4,
    justifyContent: "center",
  },
  switchKnob: {
    width: 20,
    height: 20,
    borderRadius: 4,
  },
});
