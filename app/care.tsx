import React from "react";
import { Linking, StyleSheet, View } from "react-native";
import { siteUrl } from "@/api/client";
import { Page, PageTitle } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Card, Group, IconButton, SectionHeading, TextLink } from "@/components/ui";
import { useTheme } from "@/context/ThemeContext";
import { useTr } from "@/hooks/useYou";

/**
 * Care and helplines (design v3: Care). Human help first, plainly. The flute
 * never plays here, and nothing on this screen asks for anything.
 */
const CARE_WEB = siteUrl("/care");

const call = (number: string) => void Linking.openURL(`tel:${number}`).catch(() => undefined);

export default function CareScreen() {
  const tr = useTr();
  const { colors } = useTheme();

  const helpline = (name: string, line: string, number: string, label: string, testID: string) => (
    <View style={styles.row} testID={testID}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="body">{name}</Text>
        <Text variant="muted">{line}</Text>
      </View>
      <IconButton icon="phone" label={label} onPress={() => call(number)} />
    </View>
  );

  return (
    <Page testID="screen-care" fallback="/profile">
      <PageTitle>{tr("Care", "देखभाल")}</PageTitle>

      <SectionHeading title={tr("Human help, right now", "मानवीय सहायता, अभी")} />
      <Text variant="soft">
        {tr(
          "Madhav is a companion for reflection, not a therapist. These are people trained to help.",
          "माधव चिंतन का साथी है, चिकित्सक नहीं। ये प्रशिक्षित लोग हैं जो मदद कर सकते हैं।"
        )}
      </Text>

      <View style={[styles.urgent, { backgroundColor: colors.dangerBg }]}>
        <Text variant="body" color={colors.danger}>
          {tr("If danger is immediate", "यदि ख़तरा तत्काल है")}
        </Text>
        <Text variant="soft" style={{ marginTop: 4 }}>
          {tr(
            "Call 112, India’s emergency number, or go to the nearest hospital.",
            "112 पर कॉल करें, भारत का आपातकालीन नंबर, या सबसे पास के अस्पताल जाएँ।"
          )}
        </Text>
        <Button
          testID="care-call-112"
          variant="secondary"
          icon="phone"
          style={{ marginTop: 14 }}
          label={tr("Call 112", "112 पर कॉल करें")}
          onPress={() => call("112")}
        />
      </View>

      <SectionHeading title={tr("Helplines in India", "भारत में हेल्पलाइन")} />
      <Card lamp>
        <Text variant="title">{tr("Tele-MANAS", "टेली-मानस")}</Text>
        <Text variant="soft" style={{ marginTop: 4 }}>
          {tr("Government mental-health support · 24×7 · free", "सरकारी मानसिक स्वास्थ्य सहायता · २४×७ · निःशुल्क")}
        </Text>
        <Button
          testID="care-call-telemanas"
          icon="phone"
          style={{ marginTop: 16 }}
          label={tr("Call 14416", "14416 पर कॉल करें")}
          onPress={() => call("14416")}
        />
      </Card>
      <Group style={{ marginTop: 12 }}>
        {helpline(
          tr("iCALL", "आईकॉल"),
          tr("9152987821 · counselling · Mon–Sat, 10:00–20:00", "9152987821 · परामर्श · सोम–शनि, १०:००–२०:००"),
          "9152987821",
          tr("Call iCALL", "आईकॉल को कॉल करें"),
          "care-icall"
        )}
        {helpline(
          tr("Vandrevala Foundation", "वंद्रेवाला फ़ाउंडेशन"),
          tr("9999666555 · crisis support · 24×7 · call or WhatsApp", "9999666555 · संकट सहायता · २४×७ · कॉल या व्हाट्सऐप"),
          "9999666555",
          tr("Call Vandrevala Foundation", "वंद्रेवाला फ़ाउंडेशन को कॉल करें"),
          "care-vandrevala"
        )}
      </Group>
      <TextLink
        testID="care-more"
        style={{ marginTop: 12 }}
        label={tr("Open more care resources", "और सहायता संसाधन खोलें")}
        onPress={() => void Linking.openURL(CARE_WEB)}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  urgent: { marginTop: 20, borderRadius: 20, padding: 18 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 72,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
});
