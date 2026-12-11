import React, { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { AppleSignInButton } from "@/components/AppleSignInButton";
import { Card, Field, Note, TextLink } from "@/components/ui";
import { fieldInputProps } from "@/components/KeyboardForm";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useNum, useTr } from "@/hooks/useYou";
import { supabase } from "@/auth/supabase";

/**
 * One sign-in panel for every place that asks for an account (design v3:
 * OnbSave, SignIn, SignInEmail, SignInStates, OnbGuestFailed).
 *
 * New or returning, the same buttons work: the first time they create the
 * account. Every failure lands in one of the board's named states.
 */

type Pending = "google" | "apple" | "password" | "link" | "resend" | null;
type View_ = "buttons" | "email" | "linkSent" | "unconfirmed";
type Problem = "expired" | "wrong" | "offline" | "quota" | { message: string } | null;

export type AuthPanelProps = {
  /** "save": Save your path (first run, guests). "signin": Welcome back. */
  intent: "save" | "signin";
  /** A member session now exists. */
  onSignedIn: () => void;
  /** Offers "or · Continue as guest". */
  onGuest?: () => void;
  guestBusy?: boolean;
  /** Guest sign-in failed: say so, and let them in anyway. */
  guestFailed?: boolean;
  /** While a link is on its way: go in now (the link finishes later). */
  onContinue?: () => void;
  /** Sign in only: "New here? … Start the introduction". */
  onIntro?: () => void;
  /** A link came back expired or already used. */
  initialProblem?: "expired" | null;
  /** Over a painting (first run): ivory text. */
  onMedia?: boolean;
  /** Replace the heading and its line (a sheet that asks for an account). */
  title?: string;
  body?: string;
  /** The quiet link under "or" when there is no guest path ("Just look this time"). */
  alternative?: { label: string; onPress: () => void };
};

function isOffline(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("network request failed") ||
    lower.includes("fetch failed") ||
    lower.includes("failed to fetch") ||
    lower.includes("could not reach") ||
    lower.includes("timed out") ||
    lower.includes("timeout")
  );
}

export function AuthPanel({
  intent,
  onSignedIn,
  onGuest,
  guestBusy,
  guestFailed,
  onContinue,
  onIntro,
  initialProblem = null,
  onMedia = false,
  title: titleOverride,
  body: bodyOverride,
  alternative,
}: AuthPanelProps) {
  const tr = useTr();
  const num = useNum();
  const { colors } = useTheme();
  const {
    configured,
    emailCooldownSec,
    signInWithApple,
    signInWithEmail,
    signInWithGoogle,
    signInWithPassword,
  } = useAuth();

  const [view, setView] = useState<View_>("buttons");
  const [problem, setProblem] = useState<Problem>(initialProblem);
  const [pending, setPending] = useState<Pending>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const ink = onMedia ? colors.onMedia : colors.text;
  const soft = onMedia ? colors.onMediaMuted : colors.textSoft;
  const busy = pending !== null || Boolean(guestBusy);

  const classify = (e: unknown): Problem => {
    const raw = (e as Error)?.message ?? "";
    if (raw === "EMAIL_QUOTA" || raw === "RATE_LIMITED") return "quota";
    if (/wrong email or password|invalid login credentials/i.test(raw)) return "wrong";
    if (isOffline(raw)) return "offline";
    return { message: raw || tr("Something went wrong. Try again.", "कुछ गड़बड़ हुई। फिर कोशिश करें।") };
  };

  async function social(kind: "google" | "apple") {
    if (busy) return;
    setPending(kind);
    setProblem(null);
    try {
      const ok = kind === "google" ? await signInWithGoogle() : await signInWithApple();
      if (ok) onSignedIn();
    } catch (e) {
      setProblem(classify(e));
    } finally {
      setPending(null);
    }
  }

  async function passwordSignIn() {
    if (busy) return;
    setPending("password");
    setProblem(null);
    try {
      await signInWithPassword(email.trim(), password);
      onSignedIn();
    } catch (e) {
      const raw = (e as Error)?.message ?? "";
      if (/confirm your email|email not confirmed/i.test(raw)) {
        setView("unconfirmed");
        void resendConfirmation(true);
      } else {
        setProblem(classify(e));
      }
    } finally {
      setPending(null);
    }
  }

  async function sendLink() {
    if (busy) return;
    if (!email.trim().includes("@")) {
      setView("email");
      setProblem({ message: tr("Enter your email first.", "पहले अपना ईमेल लिखें।") });
      return;
    }
    setPending("link");
    setProblem(null);
    try {
      await signInWithEmail(email.trim());
      setView("linkSent");
    } catch (e) {
      setProblem(classify(e));
    } finally {
      setPending(null);
    }
  }

  async function resendConfirmation(quiet = false) {
    if (!quiet && busy) return;
    if (!quiet) setPending("resend");
    try {
      await supabase.auth.resend({ type: "signup", email: email.trim() });
    } catch {
      /* the screen already says what to do next */
    } finally {
      if (!quiet) setPending(null);
    }
  }

  const problemText = (() => {
    if (!problem) return null;
    if (problem === "expired")
      return tr(
        "That sign-in link is invalid or has expired. Try Google, or request a new email link below.",
        "वह साइन-इन लिंक अमान्य है या समाप्त हो गया है। Google आज़माएँ, या नीचे नया ईमेल लिंक माँगें।"
      );
    if (problem === "wrong") return tr("Wrong email or password.", "ईमेल या पासवर्ड ग़लत है।");
    if (problem === "offline")
      return tr(
        "Couldn’t reach sign-in. Check your connection and try again.",
        "साइन-इन तक नहीं पहुँच सके। कनेक्शन देखें और फिर कोशिश करें।"
      );
    if (problem === "quota")
      return tr(
        "Too many sign-in emails just now. Wait a little, or use Google or a password.",
        "अभी बहुत सारे साइन-इन ईमेल गए हैं। थोड़ा रुकें, या Google या पासवर्ड से साइन इन करें।"
      );
    return problem.message;
  })();

  const cooldown =
    emailCooldownSec > 0
      ? `${Math.floor(emailCooldownSec / 60)}:${String(emailCooldownSec % 60).padStart(2, "0")}`
      : null;

  const title =
    titleOverride ??
    (intent === "signin" ? tr("Welcome back", "फिर से स्वागत है") : tr("Save your path", "अपना मार्ग सहेजें"));
  const body =
    bodyOverride ??
    (intent === "signin"
      ? tr(
          "Sign in to bring back your practice, saved verses, reflections and conversations with Madhav.",
          "अपना अभ्यास, सहेजे श्लोक, चिंतन और माधव से बातचीत वापस लाने के लिए साइन इन करें।"
        )
      : tr(
          "New or returning, the same buttons work: the first time, they create your account. Bookmarks, reflections and your chats with Madhav then follow you to every device.",
          "नए हों या लौटे हों, यही बटन काम करते हैं: पहली बार में ये आपका खाता बनाते हैं। फिर बुकमार्क, चिंतन और माधव से आपकी बातें हर डिवाइस पर साथ रहती हैं।"
        ));

  const guestLabel = guestFailed
    ? tr("Enter MindKshetra", "MindKshetra में प्रवेश करें")
    : problem === "offline"
      ? tr("Continue as guest · works offline", "अतिथि के रूप में जारी रखें · ऑफ़लाइन चलता है")
      : tr("Continue as guest", "अतिथि के रूप में जारी रखें");

  const emailFields = (
    <View style={styles.fields}>
      <Field
        testID="auth-email"
        label={tr("Email", "ईमेल")}
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        {...fieldInputProps}
      />
      <Field
        testID="auth-password"
        label={tr("Password", "पासवर्ड")}
        value={password}
        onChangeText={setPassword}
        placeholder={tr("Your password", "आपका पासवर्ड")}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="password"
        textContentType="password"
        onSubmitEditing={() => void passwordSignIn()}
        returnKeyType="go"
      />
    </View>
  );

  if (!configured) {
    return (
      <View>
        <Text variant="display" color={ink} accessibilityRole="header">
          {title}
        </Text>
        <Note>{tr("Sign-in isn’t available in this build.", "इस बिल्ड में साइन-इन उपलब्ध नहीं है।")}</Note>
        {onGuest ? (
          <Button style={styles.gap} label={guestLabel} onPress={onGuest} loading={guestBusy} />
        ) : null}
      </View>
    );
  }

  return (
    <View testID="auth-panel">
      <Text variant="display" color={ink} accessibilityRole="header">
        {title}
      </Text>
      <Text variant="soft" color={soft} style={styles.body}>
        {body}
      </Text>

      {view === "linkSent" ? (
        <>
          <Card style={styles.gap} lamp>
            <Text variant="title" color={colors.text}>
              {tr("Check your inbox", "अपना इनबॉक्स देखें")}
            </Text>
            <Text variant="soft" style={{ marginTop: 6 }}>
              {tr(
                `We sent a sign-in link to ${email.trim()}. Open it on this phone to finish. Links expire after about an hour.`,
                `हमने ${email.trim()} पर साइन-इन लिंक भेजा है। पूरा करने के लिए इसे इसी फ़ोन पर खोलें। लिंक लगभग एक घंटे में समाप्त हो जाता है।`
              )}
            </Text>
          </Card>
          <Note icon="mail" style={styles.noteGap}>
            {tr(
              "If it doesn’t arrive in a minute, check your spam folder.",
              "एक मिनट में न आए तो स्पैम फ़ोल्डर देखें।"
            )}
          </Note>
          {onContinue ? (
            <Button
              testID="auth-continue"
              style={styles.gap}
              label={tr("Enter MindKshetra", "MindKshetra में प्रवेश करें")}
              onPress={onContinue}
            />
          ) : null}
          <Button
            variant="text"
            testID="auth-resend-link"
            disabled={Boolean(cooldown) || busy}
            loading={pending === "link"}
            label={
              cooldown
                ? tr(`Wait ${num(cooldown)} to send another`, `दूसरा भेजने के लिए ${num(cooldown)} रुकें`)
                : tr("Send another link", "एक और लिंक भेजें")
            }
            onPress={() => void sendLink()}
          />
        </>
      ) : view === "unconfirmed" ? (
        <>
          <Note icon="mail" style={styles.noteGap}>
            {tr(
              `Confirm your email first, then sign in. A new confirmation link is on its way to ${email.trim()}.`,
              `पहले अपना ईमेल पुष्ट करें, फिर साइन इन करें। ${email.trim()} पर नया पुष्टि लिंक आ रहा है।`
            )}
          </Note>
          {emailFields}
          {problemText ? <ProblemLine text={problemText} /> : null}
          <Button
            testID="auth-confirmed"
            style={styles.gap}
            label={tr("I’ve confirmed it · Sign in", "पुष्टि कर दी · साइन इन करें")}
            loading={pending === "password"}
            disabled={busy && pending !== "password"}
            onPress={() => void passwordSignIn()}
          />
          <Button
            variant="text"
            label={tr("Send the confirmation again", "पुष्टि फिर से भेजें")}
            loading={pending === "resend"}
            disabled={busy}
            onPress={() => void resendConfirmation()}
          />
        </>
      ) : (
        <>
          {guestFailed ? (
            <ProblemLine
              text={tr(
                "Guest sign-in didn’t work: the network timed out. You can continue anyway; your practice stays on this phone.",
                "अतिथि साइन-इन नहीं हो सका: नेटवर्क का समय समाप्त हो गया। फिर भी आगे बढ़ सकते हैं; आपका अभ्यास इसी फ़ोन पर रहेगा।"
              )}
            />
          ) : null}
          {problemText && view === "buttons" ? <ProblemLine text={problemText} /> : null}

          <View style={styles.buttons}>
            <AppleSignInButton
              testID="auth-apple"
              variant={onMedia ? "white" : undefined}
              disabled={busy}
              onPress={() => void social("apple")}
            />
            <Button
              testID="auth-google"
              variant={view === "email" ? "secondary" : "primary"}
              label={tr("Continue with Google", "Google से जारी रखें")}
              loading={pending === "google"}
              disabled={busy && pending !== "google"}
              onPress={() => void social("google")}
            />
            {view === "buttons" ? (
              <Button
                testID="auth-use-email"
                variant="secondary"
                icon="mail"
                label={tr("Use email instead", "ईमेल से साइन इन करें")}
                disabled={busy}
                onPress={() => {
                  setProblem(problem === "expired" ? null : problem);
                  setView("email");
                }}
              />
            ) : null}
          </View>

          {view === "email" ? (
            <>
              {emailFields}
              {problemText ? <ProblemLine text={problemText} /> : null}
              <Button
                testID="auth-sign-in"
                style={styles.gap}
                label={tr("Sign in", "साइन इन करें")}
                loading={pending === "password"}
                disabled={busy && pending !== "password"}
                onPress={() => void passwordSignIn()}
              />
              <Button
                variant="text"
                testID="auth-send-link"
                loading={pending === "link"}
                disabled={busy && pending !== "link"}
                label={
                  problem === "wrong"
                    ? tr("Forgot it? Email me a sign-in link", "भूल गए? मुझे साइन-इन लिंक ईमेल करें")
                    : tr("Send a sign-in link instead", "इसके बजाय साइन-इन लिंक भेजें")
                }
                onPress={() => void sendLink()}
              />
            </>
          ) : null}
        </>
      )}

      {onGuest && view !== "linkSent" ? (
        <>
          <View style={styles.orRow}>
            <View style={[styles.orLine, { backgroundColor: onMedia ? colors.onMediaMuted : colors.line }]} />
            <Text variant="muted" color={soft}>
              {tr("or", "या")}
            </Text>
            <View style={[styles.orLine, { backgroundColor: onMedia ? colors.onMediaMuted : colors.line }]} />
          </View>
          {guestBusy ? (
            <ActivityIndicator color={colors.brass} style={{ minHeight: 44 }} />
          ) : (
            <TextLink
              testID="auth-guest"
              label={guestLabel}
              onPress={onGuest}
              color={onMedia ? colors.onMedia : undefined}
              style={styles.center}
            />
          )}
        </>
      ) : null}

      {alternative && view !== "linkSent" ? (
        <TextLink
          testID="auth-alternative"
          label={alternative.label}
          onPress={alternative.onPress}
          style={[styles.center, { marginTop: 12 }]}
        />
      ) : null}

      {onIntro && view === "buttons" ? (
        <View style={styles.intro}>
          <Text variant="body" color={ink}>
            {tr("New here?", "यहाँ नए हैं?")}
          </Text>
          <Text variant="soft" color={soft} style={{ marginTop: 4 }}>
            {tr(
              "These buttons also create an account. Or start with the short introduction.",
              "यही बटन खाता भी बनाते हैं। या छोटे परिचय से शुरू करें।"
            )}
          </Text>
          <TextLink
            testID="auth-intro"
            label={tr("Start the introduction", "परिचय शुरू करें")}
            onPress={onIntro}
            color={onMedia ? colors.onMedia : undefined}
          />
        </View>
      ) : null}

      <Note icon="lock" style={styles.privacy}>
        {tr(
          "We only use your email to sign you in — no spam, no public profile.",
          "हम आपका ईमेल केवल साइन इन के लिए उपयोग करते हैं — कोई स्पैम नहीं, कोई सार्वजनिक प्रोफ़ाइल नहीं।"
        )}
      </Note>
    </View>
  );
}

function ProblemLine({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="alert"
      style={[styles.problem, { backgroundColor: colors.dangerBg }]}
    >
      <Text variant="soft" color={colors.danger}>
        {text}
      </Text>
    </View>
  );
}

/** Signed in, with what the guest did merged in (design: SignInMerged). */
export function SignedInMerged({ merged, onDone }: { merged: boolean; onDone: () => void }) {
  const tr = useTr();
  const { colors } = useTheme();
  return (
    <View testID="auth-merged" style={styles.merged}>
      <View style={[styles.mergedMark, { backgroundColor: colors.brassTint, borderColor: colors.brassOutline }]}>
        <Text variant="title" color={colors.brassSoft}>
          ✓
        </Text>
      </View>
      <Text variant="display" style={{ textAlign: "center" }} accessibilityRole="header">
        {tr("You’re signed in", "आप साइन इन हैं")}
      </Text>
      <Text variant="soft" style={styles.mergedBody}>
        {merged
          ? tr(
              "We brought what you did on this phone into your account. Nothing was lost.",
              "इस फ़ोन पर किया अभ्यास आपके खाते में आ गया। कुछ नहीं खोया।"
            )
          : tr(
              "Your practice, saved verses and reflections now follow you to every device.",
              "आपका अभ्यास, सहेजे श्लोक और चिंतन अब हर डिवाइस पर आपके साथ रहेंगे।"
            )}
      </Text>
      <Button
        testID="auth-go-today"
        style={styles.gap}
        label={tr("Go to Today", "आज पर जाएँ")}
        onPress={onDone}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { marginTop: 10 },
  gap: { marginTop: 20 },
  noteGap: { marginTop: 14 },
  fields: { marginTop: 20, gap: 14 },
  buttons: { marginTop: 24, gap: 12 },
  orRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 20,
  },
  orLine: { flex: 1, height: StyleSheet.hairlineWidth },
  center: { alignSelf: "center" },
  intro: { marginTop: 28 },
  privacy: { marginTop: 24 },
  problem: {
    marginTop: 16,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  merged: { alignItems: "stretch", paddingTop: 48 },
  mergedMark: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 20,
  },
  mergedBody: { marginTop: 10, textAlign: "center" },
});
