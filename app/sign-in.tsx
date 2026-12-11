import React, { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Page } from "@/components/Page";
import { AuthPanel, SignedInMerged } from "@/components/auth/AuthPanel";
import { useAuth } from "@/context/AuthContext";
import { useTr } from "@/hooks/useYou";

/**
 * Sign in (design v3: SignIn, SignInEmail, SignInStates, SignInMerged).
 * Reached from You, saved verses, the journal and the end of an email link.
 */
export default function SignInScreen() {
  const router = useRouter();
  const tr = useTr();
  const params = useLocalSearchParams<{ auth_error?: string; done?: string }>();
  const { isSignedIn, isAnonymous, lastMergeRestored, clearLastMergeRestored } = useAuth();
  const member = isSignedIn && !isAnonymous;
  const [done, setDone] = useState(params.done === "1");

  const authError = Array.isArray(params.auth_error) ? params.auth_error[0] : params.auth_error;

  const goToday = () => {
    clearLastMergeRestored();
    router.replace("/(tabs)/home");
  };

  return (
    <Page
      testID="screen-sign-in"
      leading="close"
      fallback="/(tabs)/home"
      keyboard
      title={done || member ? undefined : tr("Sign in", "साइन इन")}
    >
      {done || member ? (
        <SignedInMerged merged={lastMergeRestored} onDone={goToday} />
      ) : (
        <AuthPanel
          intent={isAnonymous ? "save" : "signin"}
          initialProblem={authError ? "expired" : null}
          onSignedIn={() => setDone(true)}
          onContinue={() => router.replace("/(tabs)/home")}
          onIntro={!isSignedIn ? () => router.replace("/onboarding") : undefined}
        />
      )}
    </Page>
  );
}
