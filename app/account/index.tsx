import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Page } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { ConfirmSheet } from "@/components/Sheet";
import { Avatar, Field, Group, Note, Row, TextLink, Toast } from "@/components/ui";
import { userApi } from "@/api/endpoints";
import { clearAudioCache } from "@/audio/cache";
import { useAuth } from "@/context/AuthContext";
import { useOnboarding } from "@/context/OnboardingContext";
import { useTheme } from "@/context/ThemeContext";
import { useNum, useTr, useYou } from "@/hooks/useYou";
import { clearUserLocalState, getGuestPracticeDays, getJournalDrafts } from "@/storage/local";
import { exportMyData } from "@/utils/exportData";

/**
 * Account (design v3: Account, AccountActions — download, sign out, guest
 * sign-out, delete). Reached from Settings.
 */
type SheetKind = "signOut" | "guestSignOut" | "delete" | null;

export default function AccountScreen() {
  const router = useRouter();
  const tr = useTr();
  const num = useNum();
  const { colors } = useTheme();
  const { user, isSignedIn, isAnonymous, signOut } = useAuth();
  const { resetComplete } = useOnboarding();
  const { fullName, initial } = useYou();
  const member = isSignedIn && !isAnonymous;

  const [sheet, setSheet] = useState<SheetKind>(null);
  const [busy, setBusy] = useState<"export" | "signOut" | "delete" | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmText, setConfirmText] = useState("");
  const [guestHeld, setGuestHeld] = useState({ days: 0, reflections: 0 });

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    if (member) return;
    void Promise.all([getGuestPracticeDays(), getJournalDrafts()]).then(([days, drafts]) =>
      setGuestHeld({ days: days.length, reflections: drafts.length })
    );
  }, [member, sheet]);

  const provider = String((user?.app_metadata as { provider?: string } | undefined)?.provider ?? "email");
  const method =
    provider === "google"
      ? tr("Signs in with Google", "Google से साइन इन")
      : provider === "apple"
        ? tr("Signs in with Apple", "Apple से साइन इन")
        : tr("Signs in with an email link", "ईमेल लिंक से साइन इन");

  async function download() {
    setSheet(null);
    setBusy("export");
    try {
      await exportMyData();
      setToast(tr("Your data is ready to keep", "आपका डेटा सहेजने के लिए तैयार है"));
    } catch {
      setToast(tr("Couldn’t prepare the download. Try again.", "डाउनलोड तैयार नहीं हो सका। फिर कोशिश करें।"));
    } finally {
      setBusy(null);
    }
  }

  async function leave() {
    setBusy("signOut");
    try {
      await signOut();
      await clearUserLocalState();
      clearAudioCache();
      setSheet(null);
      await resetComplete();
      router.replace("/onboarding");
    } catch {
      setToast(tr("Couldn’t sign out. Try again.", "साइन आउट नहीं हो सका। फिर कोशिश करें।"));
    } finally {
      setBusy(null);
    }
  }

  async function removeAccount() {
    setBusy("delete");
    try {
      await userApi.deleteAccount();
      await signOut();
      await clearUserLocalState();
      clearAudioCache();
      setSheet(null);
      await resetComplete();
      router.replace("/onboarding");
    } catch {
      setToast(tr("Couldn’t delete the account. Try again.", "खाता नहीं हट सका। फिर कोशिश करें।"));
    } finally {
      setBusy(null);
    }
  }

  return (
    <Page testID="screen-account" title={tr("Account", "खाता")} fallback="/account/personalize">
      <View style={styles.head}>
        <Avatar initial={member ? initial : ""} size={72} label={tr("Account", "खाता")} />
        {member ? (
          <>
            <Text variant="title" style={styles.center}>
              {fullName || user?.email}
            </Text>
            {user?.email ? (
              <Text variant="soft" style={styles.center}>
                {user.email}
              </Text>
            ) : null}
            <Text variant="muted" style={styles.center}>
              {method}
            </Text>
          </>
        ) : (
          <>
            <Text variant="title" style={styles.center}>
              {isSignedIn ? tr("Guest on this phone", "इस फ़ोन पर अतिथि") : tr("Not signed in", "साइन इन नहीं")}
            </Text>
            <Text variant="muted" style={styles.center}>
              {tr("Nothing is backed up yet", "अभी कुछ भी बैकअप नहीं है")}
            </Text>
          </>
        )}
      </View>

      {member ? (
        <>
          <Group style={styles.group}>
            <Row
              icon="user"
              title={tr("Profile", "प्रोफ़ाइल")}
              subtitle={tr("Name, handle and mark", "नाम, हैंडल और चिह्न")}
              testID="account-profile"
              onPress={() => router.push("/account/profile")}
            />
            <Row
              icon="download"
              title={tr("Download my data", "मेरा डेटा डाउनलोड करें")}
              subtitle={tr("Journal, saved verses, charts and practice", "डायरी, सहेजे श्लोक, कुंडलियाँ और अभ्यास")}
              testID="account-export"
              onPress={() => void download()}
            />
            <Row
              icon="external"
              title={tr("Sign out", "साइन आउट")}
              subtitle={tr("Your data stays in your account", "आपका डेटा आपके खाते में रहता है")}
              chevron={false}
              testID="account-sign-out"
              onPress={() => setSheet("signOut")}
            />
            <Row
              icon="trash"
              danger
              title={tr("Delete account", "खाता हटाएँ")}
              chevron={false}
              testID="account-delete"
              onPress={() => {
                setConfirmText("");
                setSheet("delete");
              }}
            />
          </Group>
          <Note center>
            {tr(
              "Everything you write belongs to you. Take it with you any time.",
              "आप जो कुछ लिखते हैं, वह आपका है। उसे कभी भी साथ ले जाएँ।"
            )}
          </Note>
        </>
      ) : (
        <>
          <Group style={styles.group}>
            <Row
              icon="user"
              title={tr("Sign in or create an account", "साइन इन करें या खाता बनाएँ")}
              subtitle={tr("Keeps your practice on every device", "आपका अभ्यास हर डिवाइस पर रखता है")}
              testID="account-sign-in"
              onPress={() => router.push("/sign-in")}
            />
          </Group>
          {isSignedIn ? (
            <Button
              variant="text"
              testID="account-guest-sign-out"
              label={tr("Sign out of guest mode", "अतिथि मोड से साइन आउट")}
              style={styles.center}
              onPress={() => setSheet("guestSignOut")}
            />
          ) : null}
        </>
      )}

      {busy === "export" ? (
        <Text variant="muted" style={[styles.center, { marginTop: 16 }]}>
          {tr("Preparing your data…", "आपका डेटा तैयार हो रहा है…")}
        </Text>
      ) : null}
      {toast ? <Toast text={toast} style={{ marginTop: 16 }} /> : null}

      <ConfirmSheet
        visible={sheet === "signOut"}
        onClose={() => setSheet(null)}
        title={tr("Sign out?", "साइन आउट करें?")}
        body={tr(
          `Your practice is saved to ${user?.email ?? "your account"}. Sign in on any phone to pick it up again. Downloaded audio is removed from this phone.`,
          `आपका अभ्यास ${user?.email ?? "आपके खाते"} में सहेजा है। किसी भी फ़ोन पर साइन इन करके फिर से शुरू करें। डाउनलोड किया गया ऑडियो इस फ़ोन से हट जाएगा।`
        )}
        confirm={{
          label: tr("Sign out", "साइन आउट"),
          onPress: () => void leave(),
          loading: busy === "signOut",
        }}
        cancelLabel={tr("Stay signed in", "साइन इन रहें")}
      />

      <ConfirmSheet
        visible={sheet === "guestSignOut"}
        onClose={() => setSheet(null)}
        title={tr("Sign out of guest mode?", "अतिथि मोड से साइन आउट करें?")}
        body={tr(
          `Guest practice lives only on this phone. Signing out removes it: ${guestHeld.days} ${
            guestHeld.days === 1 ? "day" : "days"
          } of practice and ${guestHeld.reflections} ${guestHeld.reflections === 1 ? "reflection" : "reflections"}.`,
          `अतिथि का अभ्यास केवल इसी फ़ोन पर रहता है। साइन आउट करने से यह हट जाएगा: ${num(guestHeld.days)} दिन का अभ्यास और ${num(
            guestHeld.reflections
          )} चिंतन।`
        )}
        primary={{
          label: tr("Sign in to keep it", "इसे रखने के लिए साइन इन करें"),
          onPress: () => {
            setSheet(null);
            router.push("/sign-in");
          },
        }}
        confirm={{
          label: tr("Remove it and sign out", "हटाएँ और साइन आउट करें"),
          onPress: () => void leave(),
          loading: busy === "signOut",
        }}
      />

      <ConfirmSheet
        visible={sheet === "delete"}
        onClose={() => setSheet(null)}
        title={tr("Delete your account?", "अपना खाता हटाएँ?")}
        body={tr(
          "This removes your account, journal, saved verses, charts and practice record. It cannot be undone.",
          "इससे आपका खाता, डायरी, सहेजे श्लोक, कुंडलियाँ और अभ्यास-लेखा हट जाएँगे। यह वापस नहीं होगा।"
        )}
        confirm={{
          label: tr("Delete account", "खाता हटाएँ"),
          danger: true,
          onPress: () => void removeAccount(),
          loading: busy === "delete",
          disabled: confirmText.trim() !== "DELETE",
        }}
        cancelLabel={tr("Keep my account", "मेरा खाता रहने दें")}
      >
        <TextLink
          label={tr("Download my data first", "पहले मेरा डेटा डाउनलोड करें")}
          onPress={() => void download()}
        />
        <Field
          testID="account-delete-confirm"
          label={tr("Type DELETE to confirm", "पुष्टि के लिए DELETE लिखें")}
          value={confirmText}
          onChangeText={setConfirmText}
          placeholder="DELETE"
          autoCapitalize="characters"
          autoCorrect={false}
        />
      </ConfirmSheet>
    </Page>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: "center", gap: 4, marginTop: 12 },
  center: { textAlign: "center", alignSelf: "center" },
  group: { marginTop: 24 },
});
