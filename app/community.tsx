import React, { useEffect, useState } from "react";
import { Linking } from "react-native";
import { useRouter } from "expo-router";
import { getApiUrl } from "@/api/client";
import { eventsApi } from "@/api/endpoints";
import { Page, PageTitle } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Group, Note, PaintingCard, Row, SectionHeading } from "@/components/ui";
import { useTheme } from "@/context/ThemeContext";
import { useTr } from "@/hooks/useYou";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, WHATSAPP_CHANNEL_FALLBACK } from "@/lib/brandLinks";
import { liveSitOpen } from "@/lib/kill-switch-public";
import { images } from "@/theme/assets";

/**
 * Sit together (design v3: Sangha, SanghaStates). A weekly live sit under one
 * sky: join a channel, sit, mark that you came. Only attendance is recorded,
 * and nothing about anyone is shown. Not a social feed.
 */
function httpsOrNull(value: unknown): string | null {
  return typeof value === "string" && value.startsWith("https://") ? value : null;
}

export default function SitTogetherScreen() {
  const router = useRouter();
  const tr = useTr();
  const { colors } = useTheme();
  const [links, setLinks] = useState<{ whatsapp: string | null; instagram: string | null }>({ whatsapp: null, instagram: null });
  const [attended, setAttended] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(`${getApiUrl()}/api/community-links`)
      .then((res) => (res.ok ? (res.json() as Promise<Record<string, unknown>>) : Promise.reject(new Error(String(res.status)))))
      .then((data) => {
        if (!cancelled) setLinks({ whatsapp: httpsOrNull(data.whatsapp), instagram: httpsOrNull(data.instagram) });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!liveSitOpen()) {
    return (
      <Page testID="screen-community" title={tr("Sit together", "साथ बैठें")} fallback="/(tabs)/practise">
        <Text variant="display" accessibilityRole="header" style={{ marginTop: 16 }}>
          {tr("Sitting together opens soon", "साथ बैठना जल्द खुलेगा")}
        </Text>
        <Text variant="soft" style={{ marginTop: 10 }}>
          {tr(
            "Weekly live sits begin once enough of us practise daily. Your own practice doesn’t change.",
            "साप्ताहिक सामूहिक बैठकें तब शुरू होंगी जब हम में से पर्याप्त लोग रोज़ अभ्यास करेंगे। आपका अपना अभ्यास वैसा ही रहेगा।"
          )}
        </Text>
        <Button
          style={{ marginTop: 24 }}
          icon="timer"
          label={tr("Sit on your own · timer", "स्वयं बैठें · टाइमर")}
          onPress={() => router.push("/meditation/silent")}
        />
      </Page>
    );
  }

  async function markAttended() {
    setBusy(true);
    setFailed(false);
    const result = await eventsApi.send("sangha_attended", { source: "mobile_sangha" }, { essential: true });
    if (result.ok) setAttended(true);
    else setFailed(true);
    setBusy(false);
  }

  return (
    <Page
      testID="screen-community"
      fallback="/(tabs)/practise"
      footer={
        <Button
          testID="sangha-attended"
          label={
            attended
              ? tr("Marked. Thank you for sitting.", "दर्ज हो गया। साथ बैठने के लिए धन्यवाद।")
              : failed
                ? tr("Try again", "फिर कोशिश करें")
                : tr("I attended this week", "मैंने इस सप्ताह भाग लिया")
          }
          loading={busy}
          disabled={attended}
          onPress={() => void markAttended()}
        />
      }
    >
      <PageTitle>{tr("Sit together", "साथ बैठें")}</PageTitle>
      <PaintingCard image={images.pathCommunity} height={260} focus={[0.5, 0.6]} style={{ marginTop: 20 }}>
        <Text variant="label" color={colors.onPaintingBrass}>
          {tr("This week’s live sit", "इस सप्ताह की सामूहिक बैठक")}
        </Text>
        <Text variant="title" color={colors.onMedia} style={{ marginTop: 4 }}>
          {tr("Sunday · 19:00 IST", "रविवार · १९:०० IST")}
        </Text>
        <Text variant="soft" color={colors.onMediaMuted} style={{ marginTop: 6 }}>
          {tr("Twenty minutes: one verse, then silence together.", "बीस मिनट: एक श्लोक, फिर साथ में मौन।")}
        </Text>
      </PaintingCard>
      <SectionHeading title={tr("Join a channel", "किसी चैनल से जुड़ें")} />
      <Group>
        <Row
          icon="people"
          title={tr("WhatsApp channel", "व्हाट्सऐप चैनल")}
          subtitle={tr("Reminders and the live link", "याद और लाइव लिंक")}
          external
          testID="sangha-whatsapp"
          onPress={() => void Linking.openURL(links.whatsapp ?? WHATSAPP_CHANNEL_FALLBACK)}
        />
        <Row
          icon="star"
          title="Instagram"
          subtitle={INSTAGRAM_HANDLE}
          external
          onPress={() => void Linking.openURL(links.instagram ?? INSTAGRAM_URL)}
        />
      </Group>
      <Note icon="shield">
        {tr(
          "We only record that you came. Nothing about you is shown to anyone.",
          "हम केवल आपकी उपस्थिति दर्ज करते हैं। आपके बारे में कुछ भी किसी को नहीं दिखता।"
        )}
      </Note>
      {failed ? (
        <Text variant="soft" color={colors.danger} accessibilityRole="alert" style={{ marginTop: 12 }}>
          {tr(
            "Couldn’t record that you came. Check your connection and try again.",
            "आपकी उपस्थिति दर्ज नहीं हो सकी। कनेक्शन देखें और फिर कोशिश करें।"
          )}
        </Text>
      ) : null}
    </Page>
  );
}
