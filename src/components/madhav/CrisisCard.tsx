import React from "react";
import { Linking, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { useTheme } from "@/context/ThemeContext";
import { useTr } from "@/hooks/useYou";

const call = (n: string) => void Linking.openURL(`tel:${n}`).catch(() => undefined);

/**
 * Helplines first (design v3: MadhavCrisis). Shown as soon as the person's
 * words carry distress, before anything Madhav says, and kept in place.
 */
export function CrisisCard({ onBreathe, onSafe }: { onBreathe: () => void; onSafe: () => void }) {
  const tr = useTr();
  const { colors } = useTheme();
  const line = (name: string, meta: string, number: string, label: string, testID: string) => (
    <View style={[styles.line, { borderTopColor: colors.hairline }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="head">{name}</Text>
        <Text variant="muted">{meta}</Text>
      </View>
      <Button testID={testID} variant="secondary" icon="phone" label={number} accessibilityLabel={label} onPress={() => call(number)} />
    </View>
  );
  return (
    <View testID="madhav-crisis" style={[styles.card, { backgroundColor: colors.field, borderColor: colors.brassOutline }]}>
      <Text variant="head">{tr("Talk to someone now. Free and confidential.", "अभी किसी से बात करें। निःशुल्क और गोपनीय।")}</Text>
      {line(
        tr("Tele-MANAS", "टेली-मानस"),
        tr("Government of India · 24×7 · many languages", "भारत सरकार · २४×७ · कई भाषाएँ"),
        "14416",
        tr("Call Tele-MANAS", "टेली-मानस को कॉल करें"),
        "crisis-telemanas"
      )}
      {line(tr("iCALL", "आईकॉल"), tr("TISS · Mon–Sat, 10:00–20:00", "TISS · सोम–शनि, १०:००–२०:००"), "9152987821", tr("Call iCALL", "आईकॉल को कॉल करें"), "crisis-icall")}
      {line(
        tr("Vandrevala Foundation", "वंद्रेवाला फ़ाउंडेशन"),
        tr("24×7 · call or WhatsApp", "२४×७ · कॉल या व्हाट्सऐप"),
        "9999666555",
        tr("Call Vandrevala Foundation", "वंद्रेवाला फ़ाउंडेशन को कॉल करें"),
        "crisis-vandrevala"
      )}
      <Button testID="crisis-112" variant="text" style={{ alignSelf: "flex-start", marginTop: 4 }} label={tr("In immediate danger? Call 112.", "तत्काल ख़तरे में? 112 पर कॉल करें।")} onPress={() => call("112")} />
      <Text variant="soft" style={{ marginTop: 8 }}>
        {tr(
          "If you can, stay with me for a moment. Would it help to breathe slowly together while you call?",
          "हो सके तो एक पल मेरे साथ रहें। कॉल करते समय क्या साथ में धीरे-धीरे साँस लेना मदद करेगा?"
        )}
      </Text>
      <View accessibilityLabel={tr("Replies", "उत्तर")} style={styles.replies}>
        <Button testID="crisis-breathe" variant="secondary" label={tr("Breathe with me", "मेरे साथ साँस लें")} onPress={onBreathe} />
        <Button testID="crisis-safe" variant="secondary" label={tr("I’m safe right now", "मैं अभी सुरक्षित हूँ")} onPress={onSafe} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1.5, padding: 16, marginTop: 8 },
  line: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 12, marginTop: 12, borderTopWidth: 1 },
  replies: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 12 },
});
