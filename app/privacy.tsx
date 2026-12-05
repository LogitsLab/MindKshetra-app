import React from "react";
import { Linking, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Page, PageTitle } from "@/components/Page";
import { Text } from "@/components/Text";
import { Icon } from "@/components/Icon";
import { Group, Row, SectionHeading } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useTr } from "@/hooks/useYou";
import { PRIVACY_URL } from "@/lib/brandLinks";
import { usageCountsAllowed } from "@/storage/local";
import { exportMyData } from "@/utils/exportData";

/** Privacy, plainly (design v3: Privacy). What we keep, what we never do. */
export default function PrivacyScreen() {
  const router = useRouter();
  const tr = useTr();
  const { colors } = useTheme();
  const { isSignedIn, isAnonymous } = useAuth();
  const member = isSignedIn && !isAnonymous;

  const list = (items: string[], icon: "check" | "close") => (
    <View style={{ gap: 12 }}>
      {items.map((s) => (
        <View key={s} style={styles.item}>
          <Icon name={icon} size={18} color={icon === "check" ? colors.brassSoft : colors.textMuted} />
          <Text variant="body" style={{ flex: 1 }}>
            {s}
          </Text>
        </View>
      ))}
    </View>
  );

  return (
    <Page testID="screen-privacy" fallback="/account/personalize">
      <PageTitle>{tr("Privacy, plainly", "निजता, साफ़-साफ़")}</PageTitle>
      <SectionHeading title={tr("What we keep", "हम क्या रखते हैं")} />
      {list(
        [
          tr("Your email address, to sign you in.", "आपका ईमेल पता, साइन इन के लिए।"),
          tr(
            "Your journal, saved verses, charts and practice record. Only you can see them.",
            "आपकी डायरी, सहेजे श्लोक, कुंडलियाँ और अभ्यास-लेखा। इन्हें केवल आप देख सकते हैं।"
          ),
          tr(
            "Simple usage counts, first-party, with no IP address or device ID.",
            "सरल उपयोग गणना, केवल अपनी, बिना IP पते या डिवाइस ID के।"
          ),
        ],
        "check"
      )}
      <SectionHeading title={tr("What we never do", "हम क्या कभी नहीं करते")} />
      {list(
        [
          tr("Show ads or let advertisers track you.", "विज्ञापन दिखाना या विज्ञापनदाताओं को आपका पीछा करने देना।"),
          tr("Sell or share your data.", "आपका डेटा बेचना या साझा करना।"),
          tr("Send a notification you did not ask for.", "ऐसी सूचना भेजना जो आपने नहीं माँगी।"),
        ],
        "close"
      )}
      <SectionHeading title={tr("Your controls", "आपके नियंत्रण")} />
      <Group>
        {member ? (
          <Row
            icon="download"
            title={tr("Download my data", "मेरा डेटा डाउनलोड करें")}
            onPress={() => void exportMyData().catch(() => undefined)}
          />
        ) : null}
        <Row
          icon="pulse"
          title={tr("Usage counts", "उपयोग गणना")}
          value={usageCountsAllowed() ? tr("On", "चालू") : tr("Off", "बंद")}
          onPress={() => router.push("/account/personalize")}
        />
        {member ? (
          <Row icon="trash" danger title={tr("Delete account", "खाता हटाएँ")} onPress={() => router.push("/account")} />
        ) : null}
        <Row
          icon="external"
          external
          title={tr("Read the full privacy policy", "पूरी निजता नीति पढ़ें")}
          onPress={() => void Linking.openURL(PRIVACY_URL)}
        />
      </Group>
    </Page>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
});
