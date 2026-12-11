import React, { type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { Text } from "@/components/Text";
import { Icon, type IconName } from "@/components/Icon";
import { useTheme } from "@/context/ThemeContext";
import { brassGradient, brassGradientStops, radii, spacing } from "@/theme/tokens";

/**
 * Design v3 buttons.
 * - primary: the brass gradient, 56 high. The one next step on a screen; never two.
 * - secondary (alias ghost): field fill, 1px line, 52 high.
 * - tint: raised fill, 52 high.
 * - danger: dangerBg + danger text, 52 high.
 * - text: brassSoft label, at least 44 high.
 */
type Variant = "primary" | "secondary" | "ghost" | "tint" | "danger" | "text";

type Props = PressableProps & {
  label: string;
  variant?: Variant;
  loading?: boolean;
  leading?: ReactNode;
  /** Shorthand for a leading design-system icon. */
  icon?: IconName;
  /** Trailing chevron for text buttons that navigate. */
  chevron?: boolean;
  /** On a painting: a text button's label in on-painting brass, in both themes. */
  onMedia?: boolean;
};

export function Button({
  label,
  variant = "primary",
  loading,
  disabled,
  onPress,
  leading,
  icon,
  chevron,
  onMedia,
  style,
  ...rest
}: Props) {
  const { colors, mode } = useTheme();
  const v = variant === "ghost" ? "secondary" : variant;
  const isPrimary = v === "primary";
  const labelColor = isPrimary
    ? colors.onBrass
    : v === "danger"
      ? colors.danger
      : v === "text"
        ? onMedia
          ? colors.onPaintingBrass
          : colors.brassSoft
        : colors.text;

  const height = isPrimary ? 56 : v === "text" ? 44 : 52;
  const lead =
    leading ??
    (icon ? <Icon name={icon} size={18} color={labelColor} /> : null);

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={(e) => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress?.(e);
      }}
      style={(state) => [
        styles.base,
        {
          minHeight: height,
          borderRadius: v === "text" ? 0 : height / 2,
          paddingHorizontal: v === "text" ? 0 : spacing.lg,
          backgroundColor:
            v === "secondary"
              ? colors.field
              : v === "tint"
                ? colors.raised
                : v === "danger"
                  ? colors.dangerBg
                  : "transparent",
          borderWidth: v === "secondary" || v === "danger" ? 1 : 0,
          borderColor: v === "danger" ? colors.dangerLine : colors.line,
          alignSelf: v === "text" ? "flex-start" : undefined,
          // Unavailable reads as unavailable at rest, not only mid-tap.
          opacity: disabled ? 0.4 : state.pressed ? 0.82 : 1,
        },
        isPrimary && {
          shadowColor: mode === "dark" ? "#c9a227" : "#8a6410",
          shadowOpacity: mode === "dark" ? 0.18 : 0.22,
          shadowRadius: mode === "dark" ? 11 : 8,
          shadowOffset: { width: 0, height: mode === "dark" ? 8 : 6 },
          elevation: 4,
        },
        // Merge caller styles — never let `style` replace the brass fill.
        typeof style === "function" ? style(state) : style,
      ]}
      accessibilityState={{ disabled: Boolean(disabled || loading), busy: Boolean(loading) }}
      {...rest}
    >
      {isPrimary ? (
        <LinearGradient
          pointerEvents="none"
          colors={brassGradient as unknown as [string, string, string]}
          locations={brassGradientStops as unknown as [number, number, number]}
          style={[StyleSheet.absoluteFill, { borderRadius: height / 2 }]}
        />
      ) : null}
      {isPrimary ? (
        <View
          pointerEvents="none"
          style={[styles.innerHighlight, { borderRadius: height / 2 }]}
        />
      ) : null}
      {loading ? (
        <ActivityIndicator color={labelColor} />
      ) : (
        <View style={styles.labelRow}>
          {lead}
          <Text
            numberOfLines={2}
            style={{
              fontFamily: "Sora_600SemiBold",
              fontSize: v === "text" ? 14 : 16,
              lineHeight: v === "text" ? 20 : 24,
              color: labelColor,
              textAlign: "center",
            }}
          >
            {label}
          </Text>
          {chevron ? <Icon name="chevronRight" size={16} color={labelColor} /> : null}
        </View>
      )}
    </Pressable>
  );
}

export function Hairline({ style }: { style?: object }) {
  const { colors } = useTheme();
  return (
    <View
      style={[{ height: 1, backgroundColor: colors.hairline }, style]}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },
  innerHighlight: {
    ...StyleSheet.absoluteFill,
    borderTopWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
});
