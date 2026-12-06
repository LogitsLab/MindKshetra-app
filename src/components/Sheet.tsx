/**
 * Design v3 sheets (handoff §3): radius 28 at the top, a 40×5 handle, the
 * scrim behind. The Ask Madhav badge sits under the scrim (sheets render in
 * a modal above it). A tap on the scrim, the close button or Android back
 * closes the sheet.
 */
import React, { useEffect, useState, type ReactNode } from "react";
import {
  AccessibilityInfo,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { IconButton } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { radii, spacing } from "@/theme/tokens";

function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

type SheetProps = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  /** Shown before the close button (a verse reference, a count). */
  meta?: string;
  children: ReactNode;
  /** Hide the × (confirmations close through their own buttons). */
  hideClose?: boolean;
  testID?: string;
};

export function Sheet({ visible, onClose, title, meta, children, hideClose, testID }: SheetProps) {
  const { colors, mode } = useTheme();
  const { lang } = useLanguage();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduce = useReduceMotion();
  const hi = lang === "hi";
  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduce ? "none" : "fade"}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.root}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={hi ? "बंद करें" : "Close"}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]}
          onPress={onClose}
        />
        <View
          testID={testID}
          accessibilityViewIsModal
          style={[
            styles.card,
            {
              backgroundColor: colors.sheet,
              paddingBottom: Math.max(insets.bottom, 16) + 20,
              maxHeight: height * 0.9,
              shadowColor: "#000",
              shadowOpacity: mode === "dark" ? 0.45 : 0.18,
              borderTopColor: colors.hairline,
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.line }]} />
          {title || !hideClose ? (
            <View style={styles.head}>
              <Text variant="section" accessibilityRole="header" style={{ flex: 1 }}>
                {title ?? ""}
              </Text>
              {meta ? <Text variant="muted">{meta}</Text> : null}
              {!hideClose ? (
                <IconButton icon="close" label={hi ? "बंद करें" : "Close"} onPress={onClose} />
              ) : null}
            </View>
          ) : null}
          <ScrollView bounces={false} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

type ConfirmProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  body?: string;
  /** The way forward the screen recommends (brass), if there is one. */
  primary?: { label: string; onPress: () => void; loading?: boolean };
  /** The act being confirmed, drawn as a secondary (or danger) button. */
  confirm?: { label: string; onPress: () => void; danger?: boolean; loading?: boolean; disabled?: boolean };
  /** "Keep it", "Cancel": closes the sheet. */
  cancelLabel?: string;
  children?: ReactNode;
};

/** A confirmation: a question, what it means, then the choices. */
export function ConfirmSheet({ visible, onClose, title, body, primary, confirm, cancelLabel, children }: ConfirmProps) {
  return (
    <Sheet visible={visible} onClose={onClose} title={title} hideClose>
      {body ? (
        <Text variant="soft" style={{ marginBottom: 8 }}>
          {body}
        </Text>
      ) : null}
      {children}
      <View style={{ gap: 10, marginTop: 16 }}>
        {primary ? <Button label={primary.label} onPress={primary.onPress} loading={primary.loading} /> : null}
        {confirm ? (
          <Button
            label={confirm.label}
            variant={confirm.danger ? "danger" : "secondary"}
            onPress={confirm.onPress}
            loading={confirm.loading}
            disabled={confirm.disabled}
          />
        ) : null}
        {cancelLabel ? <Button label={cancelLabel} variant="secondary" onPress={onClose} /> : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  card: {
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    paddingHorizontal: spacing.page,
    paddingTop: 10,
    borderTopWidth: 1,
    shadowRadius: 40,
    shadowOffset: { width: 0, height: -12 },
    elevation: 16,
  },
  handle: { width: 40, height: 5, borderRadius: 3, alignSelf: "center", marginBottom: 18 },
  head: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
});
