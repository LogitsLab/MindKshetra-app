/**
 * Design v3 component kit (claude/design-v3-handoff.md §3).
 * Cards, chips, segmented control, rows and groups, fields, toggles,
 * banners, toasts, avatar, section heading, painting thumb.
 */
import React, { type ReactNode } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { Text } from "@/components/Text";
import { Icon, type IconName } from "@/components/Icon";
import { useTheme } from "@/context/ThemeContext";
import { radii, spacing } from "@/theme/tokens";

/* ------------------------------------------------------------------ Card */

type CardProps = {
  children: ReactNode;
  /** The lamp card: brass glow + outline. One per screen at most. */
  lamp?: boolean;
  padded?: boolean | number;
  style?: StyleProp<ViewStyle>;
};

export function Card({ children, lamp, padded = true, style }: CardProps) {
  const { colors, mode } = useTheme();
  const pad = padded === true ? 20 : padded === false ? 0 : padded;
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.field,
          borderColor: lamp ? colors.brassOutline : colors.cardEdge,
          padding: pad,
        },
        mode === "light" && styles.lightLift,
        style,
      ]}
    >
      {lamp ? (
        <LinearGradient
          pointerEvents="none"
          colors={[
            mode === "dark" ? "rgba(201,162,39,0.14)" : "rgba(201,162,39,0.16)",
            "rgba(201,162,39,0)",
          ]}
          start={{ x: 0.15, y: 0 }}
          end={{ x: 0.55, y: 0.7 }}
          style={[StyleSheet.absoluteFill, { borderRadius: radii.card }]}
        />
      ) : null}
      {children}
    </View>
  );
}

/* ----------------------------------------------------------------- Group */

/** Rows grouped on a field card with hairline separators. */
export function Group({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors, mode } = useTheme();
  const items = React.Children.toArray(children).filter(Boolean);
  return (
    <View
      style={[
        styles.group,
        { backgroundColor: colors.field, borderColor: colors.cardEdge },
        mode === "light" && styles.lightLift,
        style,
      ]}
    >
      {items.map((child, i) => (
        <View key={i}>
          {i > 0 ? <View style={{ height: 1, backgroundColor: colors.hairline }} /> : null}
          {child}
        </View>
      ))}
    </View>
  );
}

/* ------------------------------------------------------------------- Row */

type RowProps = {
  title: string;
  subtitle?: string;
  icon?: IconName;
  /** A painting thumbnail in place of the teal icon tile. */
  thumb?: ImageSourcePropType;
  value?: string;
  onPress?: () => void;
  trailing?: ReactNode;
  chevron?: boolean;
  danger?: boolean;
  external?: boolean;
  testID?: string;
  accessibilityLabel?: string;
};

/** A row at least 56 high, 16 padding, leading teal icon tile or painting. */
export function Row({
  title,
  subtitle,
  icon,
  thumb,
  value,
  onPress,
  trailing,
  chevron = Boolean(onPress),
  danger,
  external,
  testID,
  accessibilityLabel,
}: RowProps) {
  const { colors } = useTheme();
  const body = (
    <View style={styles.row}>
      {thumb ? (
        <View style={[styles.thumb, { backgroundColor: colors.track, borderColor: colors.cardEdge }]}>
          <Image source={thumb} style={StyleSheet.absoluteFill} resizeMode="cover" />
        </View>
      ) : icon ? (
        <View style={[styles.iconTile, { backgroundColor: danger ? colors.dangerBg : colors.tealTint }]}>
          <Icon name={icon} size={20} color={danger ? colors.danger : colors.tealGlow} />
        </View>
      ) : null}
      <View style={styles.rowText}>
        <Text variant="body" color={danger ? colors.danger : colors.text} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="muted" numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="muted" style={{ fontSize: 14 }}>
          {value}
        </Text>
      ) : null}
      {trailing}
      {external ? (
        <Icon name="external" size={18} color={colors.textMuted} />
      ) : chevron ? (
        <Icon name="chevronRight" size={18} color={colors.textMuted} />
      ) : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      testID={testID}
      accessibilityRole={external ? "link" : "button"}
      accessibilityLabel={accessibilityLabel ?? title}
      onPress={onPress}
      style={({ pressed }) => ({ backgroundColor: pressed ? colors.surfaceHover : "transparent" })}
    >
      {body}
    </Pressable>
  );
}

/* ------------------------------------------------------------------ Chip */

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  size?: "medium" | "small";
  /** Mood colour dot (8px). */
  dot?: string;
  icon?: IconName;
  /** Shows a 44px × target that calls onRemove. */
  onRemove?: () => void;
  testID?: string;
};

/**
 * Chips look 40 (medium) or 34 (small) high, but the tap area is always 44:
 * the chip sits centred inside it. Selected: brass outline + tint + check.
 */
export function Chip({ label, selected, onPress, size = "medium", dot, icon, onRemove, testID }: ChipProps) {
  const { colors } = useTheme();
  const h = size === "medium" ? 40 : 34;
  return (
    <View style={styles.chipRow}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityState={{ selected: Boolean(selected) }}
        accessibilityLabel={label}
        onPress={() => {
          void Haptics.selectionAsync();
          onPress?.();
        }}
        hitSlop={{ top: (44 - h) / 2, bottom: (44 - h) / 2 }}
        style={styles.chipTap}
      >
        {({ pressed }) => (
          <View
            style={[
              styles.chip,
              {
                height: h,
                borderRadius: h / 2,
                paddingHorizontal: size === "medium" ? 16 : 12,
                borderColor: selected ? colors.brass : colors.line,
                backgroundColor: selected ? colors.brassTint : pressed ? colors.surfaceHover : colors.field,
              },
            ]}
          >
            {selected ? <Icon name="check" size={16} color={colors.brassSoft} /> : null}
            {!selected && dot ? <View style={[styles.dot, { backgroundColor: dot }]} /> : null}
            {!selected && icon ? <Icon name={icon} size={16} color={colors.textSoft} /> : null}
            <Text
              style={{
                fontFamily: "Sora_600SemiBold",
                fontSize: 14,
                lineHeight: 20,
                color: selected ? colors.brassSoft : colors.text,
              }}
            >
              {label}
            </Text>
          </View>
        )}
      </Pressable>
      {onRemove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove ${label}`}
          onPress={onRemove}
          style={styles.chipRemove}
        >
          <Icon name="close" size={16} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Wrapping row of chips. */
export function ChipWrap({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.chipWrap, style]}>{children}</View>;
}

/* ------------------------------------------------------------- Segmented */

type SegmentedProps<T extends string> = {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  style?: StyleProp<ViewStyle>;
};

/** For switching views, not for choices that change data. */
export function Segmented<T extends string>({ options, value, onChange, style }: SegmentedProps<T>) {
  const { colors, mode } = useTheme();
  return (
    <View accessibilityRole="tablist" style={[styles.segTrack, { backgroundColor: colors.track }, style]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[
              styles.seg,
              on && {
                backgroundColor: colors.segmentOn,
                shadowColor: mode === "dark" ? "#000" : "#4a3818",
                shadowOpacity: mode === "dark" ? 0.45 : 0.18,
                shadowRadius: 3,
                shadowOffset: { width: 0, height: 1 },
                elevation: 1,
              },
            ]}
          >
            <Text
              numberOfLines={1}
              style={{
                fontFamily: "Sora_600SemiBold",
                fontSize: 14,
                lineHeight: 20,
                color: on ? colors.text : colors.textMuted,
              }}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ----------------------------------------------------------------- Field */

type FieldProps = TextInputProps & {
  label?: string;
  error?: string | null;
  hint?: string;
  icon?: IconName;
  trailing?: ReactNode;
};

/** 52 high, radius 16; the input fills the whole field so the field is the target. */
export const Field = React.forwardRef<TextInput, FieldProps>(function Field(
  { label, error, hint, icon, trailing, style, multiline, ...rest },
  ref
) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      {label ? <Text variant="label">{label}</Text> : null}
      <View
        style={[
          styles.field,
          {
            minHeight: multiline ? 120 : 52,
            alignItems: multiline ? "flex-start" : "center",
            backgroundColor: colors.inputBg,
            borderColor: error ? colors.danger : colors.line,
          },
        ]}
      >
        {icon ? <Icon name={icon} size={18} color={colors.textMuted} /> : null}
        <TextInput
          ref={ref}
          placeholderTextColor={colors.textMuted}
          multiline={multiline}
          style={[
            styles.input,
            {
              color: colors.text,
              minHeight: multiline ? 104 : 50,
              paddingVertical: multiline ? 14 : 0,
              textAlignVertical: multiline ? "top" : "center",
            },
            style,
          ]}
          {...rest}
        />
        {trailing}
      </View>
      {error ? (
        <View style={styles.errorRow} accessibilityLiveRegion="polite">
          <Icon name="alert" size={16} color={colors.danger} />
          <Text variant="muted" color={colors.danger}>
            {error}
          </Text>
        </View>
      ) : hint ? (
        <Text variant="muted">{hint}</Text>
      ) : null}
    </View>
  );
});

/* ---------------------------------------------------------------- Toggle */

export function Toggle({
  value,
  onValueChange,
  label,
  disabled,
}: {
  value: boolean;
  onValueChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => {
        void Haptics.selectionAsync();
        onValueChange(!value);
      }}
      hitSlop={8}
      style={[
        styles.toggle,
        { backgroundColor: value ? colors.brass : colors.mist, opacity: disabled ? 0.4 : 1 },
      ]}
    >
      <View
        style={[
          styles.knob,
          value
            ? { right: 4, backgroundColor: colors.onBrass }
            : { left: 4, backgroundColor: colors.textMuted },
        ]}
      />
    </Pressable>
  );
}

/* ---------------------------------------------------------------- Banner */

export function Banner({
  text,
  icon = "info",
  danger,
  action,
  onAction,
  style,
}: {
  text: string;
  icon?: IconName;
  danger?: boolean;
  action?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole={danger ? "alert" : undefined}
      style={[styles.banner, { backgroundColor: danger ? colors.dangerBg : colors.raised }, style]}
    >
      <Icon name={danger ? "alert" : icon} size={18} color={danger ? colors.danger : colors.tealGlow} />
      <Text variant="soft" color={danger ? colors.danger : colors.textSoft} style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>
        {text}
      </Text>
      {action && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={10} style={{ minHeight: 44, justifyContent: "center" }}>
          <Text variant="link">{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Small floating confirmation. Position it yourself (above the badge). */
export function Toast({ text, style }: { text: string; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.toast, { backgroundColor: colors.glass, borderColor: colors.line }, style]}
    >
      <Icon name="check" size={16} color={colors.tealGlow} />
      <Text style={{ fontFamily: "Sora_600SemiBold", fontSize: 14, lineHeight: 20 }}>{text}</Text>
    </View>
  );
}

/* --------------------------------------------------------------- Heading */

export function SectionHeading({
  title,
  action,
  onAction,
  style,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.sectionHead, style]}>
      <Text variant="section" accessibilityRole="header" style={{ flex: 1 }}>
        {title}
      </Text>
      {action && onAction ? (
        <Pressable accessibilityRole="link" onPress={onAction} hitSlop={8} style={styles.sectionAction}>
          <Text variant="link">{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/* ---------------------------------------------------------------- Avatar */

export function Avatar({
  initial,
  onPress,
  onMedia,
  size = 44,
}: {
  initial: string;
  onPress?: () => void;
  /** Over a painting: veiled disc with ivory ring. */
  onMedia?: boolean;
  size?: number;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="You"
      onPress={onPress}
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: onMedia ? "rgba(7,9,15,0.34)" : colors.field,
          borderColor: onMedia ? "rgba(246,243,236,0.28)" : colors.line,
        },
      ]}
    >
      <Text
        style={{
          fontFamily: "Fraunces_600SemiBold",
          fontSize: size * 0.41,
          lineHeight: size * 0.5,
          color: onMedia ? colors.onMedia : colors.text,
        }}
      >
        {initial.slice(0, 1).toUpperCase()}
      </Text>
    </Pressable>
  );
}

/* --------------------------------------------------------- Empty state */

export function EmptyState({
  icon,
  title,
  body,
  children,
}: {
  icon: IconName;
  title: string;
  body: string;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.tealTint }]}>
        <Icon name={icon} size={24} color={colors.tealGlow} />
      </View>
      <Text variant="section" style={{ textAlign: "center" }}>
        {title}
      </Text>
      <Text variant="soft" style={{ textAlign: "center" }}>
        {body}
      </Text>
      {children ? <View style={{ alignSelf: "stretch", marginTop: 8 }}>{children}</View> : null}
    </View>
  );
}

/* --------------------------------------------------------------- Styles */

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.card,
    borderWidth: 1,
    overflow: "hidden",
  },
  lightLift: {
    shadowColor: "#4a3818",
    shadowOpacity: 0.06,
    shadowRadius: 11,
    shadowOffset: { width: 0, height: 8 },
    elevation: 1,
  },
  group: {
    borderRadius: radii.xl,
    borderWidth: 1,
    overflow: "hidden",
  },
  row: {
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  rowText: { flex: 1, gap: 2 },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
  },
  chipRow: { flexDirection: "row", alignItems: "center" },
  chipTap: { minHeight: 44, justifyContent: "center" },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
  },
  chipRemove: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: -8,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 8,
    rowGap: 2,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  segTrack: {
    flexDirection: "row",
    padding: 4,
    gap: 4,
    borderRadius: 16,
  },
  seg: {
    flex: 1,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  field: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    borderRadius: radii.field,
    borderWidth: 1,
  },
  input: {
    flex: 1,
    fontFamily: "Sora_400Regular",
    fontSize: 16,
  },
  errorRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  toggle: {
    width: 52,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
  },
  knob: {
    position: "absolute",
    top: 4,
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radii.lg,
  },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "center",
    gap: 8,
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    borderWidth: 1,
  },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: spacing.xl,
    marginBottom: 14,
  },
  sectionAction: { minHeight: 44, justifyContent: "center", paddingHorizontal: 4, marginRight: -4 },
  avatar: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  empty: {
    alignItems: "center",
    gap: 10,
    paddingVertical: 32,
    paddingHorizontal: 12,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
});
