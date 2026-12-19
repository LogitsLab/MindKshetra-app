import React, { useCallback, useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { getGuruSeen } from "@/storage/local";
import { images } from "@/theme/assets";
import { GuruStory } from "@/components/GuruStory";

/**
 * The Om Swami button, top right of every tab root, and the story it opens.
 *
 * 42 x 42 — the same size as the account avatar beside it, so the row stays
 * even. A rounded rectangle rather than a circle on purpose: the account
 * control next to it is round, and two circles read as two avatars, as if
 * this one opened your profile.
 *
 * No brass ring. Brass means "your next step" everywhere else in the app, and
 * on Today the hero painting sits directly below this button — a brass edge
 * here would put two lit faces in the same two hundred pixels. The dot
 * carries the invitation instead, once, and then the button goes quiet.
 *
 * This took the slot FluteSwitch occupied. The flute keeps its full control
 * in Settings › Personalize (FluteSettings), which is why this slot was the
 * cheapest to take.
 */
export function GuruButton({ onMedia = false }: { onMedia?: boolean }) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [unseen, setUnseen] = useState(false);

  // Re-read on focus, not just on mount. One of these is mounted on every tab
  // root, so a story finished on Today has to clear the dot on Gita and
  // Practice too — screens that were already mounted when it was watched.
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void getGuruSeen().then((seen) => {
        if (alive) setUnseen(!seen);
      });
      return () => {
        alive = false;
      };
    }, [])
  );

  // Only a story watched to the end clears the dot. Leaving early writes
  // nothing, so the invitation still stands and the dot has to come back.
  const close = useCallback(() => {
    setOpen(false);
    void getGuruSeen().then((seen) => setUnseen(!seen));
  }, []);

  return (
    <>
      <Pressable
        testID="guru-button"
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        // The dot is decorative, so the unseen state has to live in the label
        // or a screen reader never learns the story is new.
        accessibilityLabel={
          unseen ? `${t("guruButtonLabel")} (${t("guruUnseen")})` : t("guruButtonLabel")
        }
        hitSlop={8}
        style={({ pressed }) => [
          styles.btn,
          {
            borderColor: onMedia ? "rgba(246,243,236,0.34)" : colors.line,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <Image source={images.guruAvatar} style={styles.face} accessibilityIgnoresInvertColors />
        {unseen ? (
          <View
            testID="guru-unseen-dot"
            style={[styles.dot, { backgroundColor: colors.brass, borderColor: colors.void }]}
          />
        ) : null}
      </Pressable>
      <GuruStory visible={open} onClose={close} />
    </>
  );
}

const styles = StyleSheet.create({
  btn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth * 2,
    overflow: "visible",
    backgroundColor: "#140f0a",
  },
  face: { width: "100%", height: "100%", borderRadius: 11 },
  dot: {
    position: "absolute",
    right: -2,
    top: -2,
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 2,
  },
});
