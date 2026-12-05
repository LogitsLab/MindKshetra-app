import React from "react";
import { StyleSheet, View } from "react-native";
import { Sheet } from "@/components/Sheet";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { IconButton, Segmented, Toggle } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";
import { useTextScale, type TextScaleId } from "@/context/TextScaleContext";
import { useTheme } from "@/context/ThemeContext";
import { useReadingPrefs, type ScriptPref, type TranslationPref } from "@/hooks/useReadingPrefs";
import { useTr } from "@/hooks/useYou";

const SIZES: TextScaleId[] = ["sm", "md", "lg"];

/**
 * Reading settings (design v3, board ReadingSettings): script, translation,
 * text size, recitation on open, and keeping the screen awake.
 */
export function ReadingSettingsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const { lang } = useLanguage();
  const tr = useTr();
  const { prefs, update } = useReadingPrefs();
  const { scale, setScale } = useTextScale();
  const translation: TranslationPref = prefs.translation ?? (lang === "hi" ? "hi" : "en");
  const i = SIZES.indexOf(scale);

  return (
    <Sheet visible={visible} onClose={onClose} title={tr("Reading", "पठन")}>
      <Text variant="label" style={styles.label}>
        {tr("Script", "लिपि")}
      </Text>
      <Segmented<ScriptPref>
        value={prefs.script}
        onChange={(script) => update({ script })}
        options={[
          { value: "devanagari", label: tr("Devanagari", "देवनागरी") },
          { value: "both", label: tr("Devanagari + IAST", "देवनागरी + IAST") },
          { value: "iast", label: "IAST" },
        ]}
      />
      <Text variant="label" style={styles.label}>
        {tr("Translation", "अनुवाद")}
      </Text>
      <Segmented<TranslationPref>
        value={translation}
        onChange={(t) => update({ translation: t })}
        options={[
          { value: "en", label: "English" },
          { value: "hi", label: "हिंदी" },
          { value: "both", label: tr("Both", "दोनों") },
        ]}
      />
      <View style={[styles.row, { borderBottomColor: colors.hairline }]}>
        <Text variant="body" style={{ flex: 1 }}>
          {tr("Text size", "अक्षर आकार")}
        </Text>
        <IconButton
          icon="textSize"
          iconSize={16}
          label={tr("Smaller text", "छोटे अक्षर")}
          disabled={i <= 0}
          onPress={() => setScale(SIZES[Math.max(0, i - 1)])}
        />
        <IconButton
          icon="textSize"
          iconSize={22}
          label={tr("Larger text", "बड़े अक्षर")}
          disabled={i >= SIZES.length - 1}
          onPress={() => setScale(SIZES[Math.min(SIZES.length - 1, i + 1)])}
        />
      </View>
      <View style={[styles.row, { borderBottomColor: colors.hairline }]}>
        <Text variant="body" style={{ flex: 1 }}>
          {tr("Play recitation automatically", "पाठ अपने-आप चलाएँ")}
        </Text>
        <Toggle value={prefs.autoplay} onValueChange={(autoplay) => update({ autoplay })} label={tr("Autoplay", "स्वतः चलाएँ")} />
      </View>
      <View style={styles.row}>
        <Text variant="body" style={{ flex: 1 }}>
          {tr("Keep screen awake while reading", "पढ़ते समय स्क्रीन चालू रखें")}
        </Text>
        <Toggle value={prefs.keepAwake} onValueChange={(keepAwake) => update({ keepAwake })} label={tr("Keep awake", "चालू रखें")} />
      </View>
      <View style={{ marginTop: 16 }}>
        <Button label={tr("Done", "हो गया")} onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  label: { marginTop: 16, marginBottom: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 56, borderBottomWidth: 1, borderBottomColor: "transparent" },
});
