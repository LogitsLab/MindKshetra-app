import React from "react";
import { Pressable, View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { Text } from "@/components/Text";
import { useTheme } from "@/context/ThemeContext";
import { useTr } from "@/hooks/useYou";

/**
 * Practice has two halves and they are two screens, not two views of one.
 * The website does the same, and for the same reason: back, deep links and
 * each screen's own scroll position come free instead of being rebuilt as
 * state.
 *
 * Deliberately a switch rather than two cards. Two stacked ChoiceCards plus a
 * Segmented beneath them pushed the button that starts the next sit to the
 * very bottom of an 844-high screen. This is one row.
 *
 * The active half takes brass text and a hairline, never a fill: the one
 * solid-brass element on these screens stays on the next step.
 */
export function PracticeSwitch() {
  const { colors } = useTheme();
  const tr = useTr();
  const router = useRouter();
  const pathname = usePathname();

  const onJapa = pathname.startsWith("/japa");

  const halves: { key: string; label: string; href: string; on: boolean }[] = [
    { key: "med", label: tr("Meditation", "ध्यान"), href: "/practise", on: !onJapa },
    { key: "japa", label: tr("Japa", "जप"), href: "/japa", on: onJapa },
  ];

  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: "row",
        borderBottomWidth: 1,
        borderBottomColor: colors.line,
        marginTop: 14,
        marginBottom: 18,
      }}
    >
      {halves.map((h) => (
        <Pressable
          key={h.key}
          accessibilityRole="tab"
          accessibilityState={{ selected: h.on }}
          testID={`practice-switch-${h.key}`}
          onPress={() => {
            if (!h.on) router.push(h.href as never);
          }}
          style={{
            flex: 1,
            minHeight: 44,
            alignItems: "center",
            justifyContent: "center",
            paddingBottom: 10,
            marginBottom: -1,
            borderBottomWidth: 2,
            borderBottomColor: h.on ? colors.brass : "transparent",
          }}
        >
          <Text
            variant="body"
            color={h.on ? colors.brassSoft : colors.textMuted}
            style={{ fontWeight: h.on ? "600" : "400" }}
          >
            {h.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
