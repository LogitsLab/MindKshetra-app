/**
 * Design v3 component kit (claude/design-v3-handoff.md §3).
 * Cards, chips, segmented control, rows and groups, fields, toggles,
 * banners, toasts, avatar, section heading, painting thumb.
 */
import React, { type ReactNode } from "react";
import {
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
import { Painting, type Focus } from "@/components/Painting";
import { useTheme } from "@/context/ThemeContext";
import { mediaOverlay, radii, spacing } from "@/theme/tokens";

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
          <Painting source={thumb} />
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
  label,
  testID,
}: {
  initial: string;
  onPress?: () => void;
  /** Over a painting: veiled disc with ivory ring. */
  onMedia?: boolean;
  size?: number;
  label?: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label ?? "You"}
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
      {initial.trim() ? (
        <Text
          style={{
            fontFamily: "Fraunces_600SemiBold",
            fontSize: size * 0.41,
            lineHeight: size * 0.5,
            color: onMedia ? colors.onMedia : colors.text,
          }}
        >
          {initial.trim().slice(0, 1).toUpperCase()}
        </Text>
      ) : (
        <Icon name="user" size={Math.round(size * 0.45)} color={onMedia ? colors.onMedia : colors.textSoft} />
      )}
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

/* ------------------------------------------------------------ IconButton */

/** A 44px round control: raised fill, one stroke icon. */
export function IconButton({
  icon,
  label,
  onPress,
  onLongPress,
  onMedia,
  plain,
  selected,
  disabled,
  size = 44,
  iconSize = 20,
  color,
  testID,
}: {
  icon: IconName;
  label: string;
  onPress?: () => void;
  onLongPress?: () => void;
  /** Over a painting: the veiled disc. */
  onMedia?: boolean;
  /** No fill, for icon rows inside cards. */
  plain?: boolean;
  selected?: boolean;
  disabled?: boolean;
  size?: number;
  iconSize?: number;
  color?: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={selected != null ? { selected, disabled } : { disabled }}
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      hitSlop={size < 44 ? (44 - size) / 2 : undefined}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: plain
            ? pressed
              ? colors.surfaceHover
              : "transparent"
            : onMedia
              ? "rgba(7,9,15,0.34)"
              : pressed
                ? colors.surfaceHover
                : colors.raised,
          borderWidth: onMedia ? 1 : 0,
          borderColor: "rgba(246,243,236,0.28)",
          opacity: disabled ? 0.4 : 1,
        },
      ]}
    >
      <Icon
        name={icon}
        size={iconSize}
        color={color ?? (selected ? colors.brassSoft : onMedia ? colors.onMedia : colors.text)}
      />
    </Pressable>
  );
}

/* ------------------------------------------------------------ ChoiceCard */

/**
 * A radio or checkbox choice as a card: field fill, radius 18. Selected:
 * brass outline, brass tint and a check.
 */
export function ChoiceCard({
  title,
  meta,
  subtitle,
  selected,
  onPress,
  icon,
  role = "radio",
  testID,
  children,
}: {
  title: string;
  /** Brass detail beside the title (a rhythm, a time). */
  meta?: string;
  subtitle?: string;
  selected?: boolean;
  onPress: () => void;
  icon?: IconName;
  role?: "radio" | "checkbox";
  testID?: string;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole={role}
      accessibilityState={role === "radio" ? { selected: Boolean(selected) } : { checked: Boolean(selected) }}
      accessibilityLabel={[title, meta, subtitle].filter(Boolean).join(", ")}
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [
        styles.choice,
        {
          borderColor: selected ? colors.brass : "transparent",
          backgroundColor: selected ? colors.brassTint : pressed ? colors.surfaceHover : colors.field,
        },
      ]}
    >
      {icon ? (
        <View style={[styles.iconTile, { backgroundColor: colors.tealTint }]}>
          <Icon name={icon} size={20} color={colors.tealGlow} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.choiceHead}>
          <Text variant="head" style={{ flexShrink: 1 }}>
            {title}
          </Text>
          {meta ? (
            <Text variant="label" color={colors.brassSoft}>
              {meta}
            </Text>
          ) : null}
        </View>
        {subtitle ? <Text variant="muted">{subtitle}</Text> : null}
        {children}
      </View>
      {selected ? <Icon name="check" size={20} color={colors.brassSoft} /> : null}
    </Pressable>
  );
}

/* ------------------------------------------------------------------ Tile */

/** A tool tile: teal icon tile, then a title and a line. Two or three a row. */
export function Tile({
  icon,
  title,
  subtitle,
  onPress,
  compact,
  testID,
}: {
  icon: IconName;
  title: string;
  subtitle?: string;
  onPress: () => void;
  /** The three-up quick links (96 high). */
  compact?: boolean;
  testID?: string;
}) {
  const { colors, mode } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        {
          minHeight: compact ? 96 : 120,
          padding: compact ? 14 : 16,
          justifyContent: compact ? "space-between" : "flex-start",
          backgroundColor: pressed ? colors.surfaceHover : colors.field,
          borderColor: colors.cardEdge,
        },
        mode === "light" && styles.lightLift,
      ]}
    >
      <View style={[styles.tileIcon, { backgroundColor: colors.tealTint, width: compact ? 36 : 44, height: compact ? 36 : 44, borderRadius: compact ? 18 : 22 }]}>
        <Icon name={icon} size={compact ? 18 : 20} color={colors.tealGlow} />
      </View>
      <View>
        <Text variant={compact ? "label" : "head"} color={colors.text} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="muted" style={{ marginTop: 2 }} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Lays tiles out two (or three) to a row with 10px gaps. */
export function TileGrid({ children, columns = 2 }: { children: ReactNode; columns?: 2 | 3 }) {
  const items = React.Children.toArray(children).filter(Boolean);
  const rows: ReactNode[][] = [];
  for (let i = 0; i < items.length; i += columns) rows.push(items.slice(i, i + columns));
  return (
    <View style={{ gap: 10 }}>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: "row", gap: 10 }}>
          {row.map((item, i) => (
            <View key={i} style={{ flex: 1 }}>
              {item}
            </View>
          ))}
          {row.length < columns
            ? Array.from({ length: columns - row.length }).map((_, i) => <View key={`pad-${i}`} style={{ flex: 1 }} />)
            : null}
        </View>
      ))}
    </View>
  );
}

/* ----------------------------------------------------------- ProgressBar */

/** A 3px progress line: line-coloured track, brass fill. */
export function ProgressBar({
  value,
  onMedia,
  style,
  label,
}: {
  /** 0 to 1. */
  value: number;
  onMedia?: boolean;
  style?: StyleProp<ViewStyle>;
  label?: string;
}) {
  const { colors } = useTheme();
  const pct = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  return (
    <View
      accessible={Boolean(label)}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={[
        styles.bar,
        { backgroundColor: onMedia ? "rgba(246,243,236,0.24)" : colors.line },
        style,
      ]}
    >
      <View style={[styles.barFill, { width: `${pct * 100}%`, backgroundColor: onMedia ? colors.brass : colors.brassBar }]} />
    </View>
  );
}

/* ----------------------------------------------------------- PaintingCard */

/**
 * A card made of one of the app's paintings, as the design draws it: the
 * painting covers the whole card under a veil that deepens towards the foot,
 * and the words sit on the painting at the bottom. Paintings stay dark in both
 * themes, so the words use the on-painting colours (`onMedia`,
 * `onMediaMuted`, `onPaintingBrass`) in light mode too.
 *
 * `height` is the design's height; the card grows if its words need more
 * (Hindi, larger text). `focus` is the design's `object-position`. Without
 * children it is a picture alone (onboarding's Kurukshetra).
 */
export function PaintingCard({
  image,
  height = 260,
  focus,
  radius = 24,
  veil = "words",
  padding = 20,
  stretch,
  children,
  onPress,
  style,
  accessibilityLabel,
  testID,
}: {
  image: ImageSourcePropType;
  height?: number;
  focus?: Focus;
  radius?: number;
  /** words: darker at the foot, where the words sit. picture: no words. */
  veil?: "words" | "picture";
  padding?: number;
  /** Fill the parent's height, so cards side by side end level (TileGrid). */
  stretch?: boolean;
  children?: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  testID?: string;
}) {
  const v = veil === "picture" ? mediaOverlay.pictureVeil : mediaOverlay.cardVeil;
  const body = (
    <View
      testID={onPress ? undefined : testID}
      style={[styles.paintingCard, { minHeight: height, borderRadius: radius }, stretch && styles.stretch, style]}
    >
      <Painting source={image} focus={focus} />
      <LinearGradient pointerEvents="none" colors={v.colors} locations={v.locations} style={StyleSheet.absoluteFill} />
      {children ? <View style={{ padding }}>{children}</View> : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={stretch ? styles.stretch : undefined}
    >
      {({ pressed }) => <View style={[{ opacity: pressed ? 0.92 : 1 }, stretch && styles.stretch]}>{body}</View>}
    </Pressable>
  );
}

/* --------------------------------------------------------------- VerseRow */

/**
 * A verse in a list: its reference, the first Sanskrit line and a plain gloss.
 * `trailing` holds a read mark or a chevron.
 */
export function VerseRow({
  reference,
  sanskrit,
  gloss,
  onPress,
  trailing,
  refAbove,
  testID,
}: {
  reference: string;
  sanskrit?: string;
  gloss?: string;
  onPress?: () => void;
  trailing?: ReactNode;
  /** "Gita 2.14" on its own line above (saved and feeling lists). */
  refAbove?: boolean;
  testID?: string;
}) {
  const { colors } = useTheme();
  const body = (
    <View style={[styles.verseRow, refAbove && { alignItems: "flex-start" }]}>
      {!refAbove ? (
        <Text variant="label" color={colors.textMuted} style={{ width: 42 }}>
          {reference}
        </Text>
      ) : null}
      <View style={{ flex: 1, gap: 2 }}>
        {refAbove ? (
          <Text variant="label" color={colors.brassSoft}>
            {reference}
          </Text>
        ) : null}
        {sanskrit ? (
          <Text
            numberOfLines={1}
            style={{ fontFamily: "NotoSerifDevanagari_500Medium", fontSize: 17, lineHeight: 30, color: colors.text }}
          >
            {sanskrit}
          </Text>
        ) : null}
        {gloss ? (
          <Text variant="muted" numberOfLines={2}>
            {gloss}
          </Text>
        ) : null}
      </View>
      {trailing}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={[reference, gloss].filter(Boolean).join(". ")}
      onPress={onPress}
      style={({ pressed }) => ({ backgroundColor: pressed ? colors.surfaceHover : "transparent" })}
    >
      {body}
    </Pressable>
  );
}

/* -------------------------------------------------------------- VerseCard */

/** A verse as its own card: "Gita 17.15", the first Sanskrit line, a gloss. */
export function VerseCard({
  reference,
  sanskrit,
  gloss,
  onPress,
  trailing,
  style,
  testID,
}: {
  reference: string;
  sanskrit?: string;
  gloss?: string;
  onPress?: () => void;
  trailing?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { colors, mode } = useTheme();
  return (
    <Pressable
      testID={testID}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      accessibilityLabel={[reference, gloss].filter(Boolean).join(". ")}
      onPress={onPress}
      style={({ pressed }) => [
        styles.verseCard,
        { backgroundColor: pressed ? colors.surfaceHover : colors.field, borderColor: colors.cardEdge },
        mode === "light" && styles.lightLift,
        style,
      ]}
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <Text variant="label" color={colors.brassSoft}>
          {reference}
        </Text>
        {trailing}
      </View>
      {sanskrit ? (
        <Text style={{ marginTop: 8, fontFamily: "NotoSerifDevanagari_500Medium", fontSize: 17, lineHeight: 30, color: colors.text }}>
          {sanskrit}
        </Text>
      ) : null}
      {gloss ? (
        <Text variant="soft" style={{ marginTop: 4 }} numberOfLines={3}>
          {gloss}
        </Text>
      ) : null}
    </Pressable>
  );
}

/* ------------------------------------------------------------ ErrorState */

/** "Couldn't load this": something went quiet; trying again is usually enough. */
export function ErrorState({
  title,
  body,
  retryLabel,
  onRetry,
  icon = "refresh",
}: {
  title: string;
  body: string;
  retryLabel?: string;
  onRetry?: () => void;
  icon?: IconName;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.empty} accessibilityLiveRegion="polite">
      <View style={[styles.emptyIcon, { backgroundColor: colors.tealTint, width: 72, height: 72, borderRadius: 36, borderWidth: 1, borderColor: colors.hairline }]}>
        <Icon name={icon} size={30} color={colors.tealGlow} strokeWidth={1.4} />
      </View>
      <Text variant="section" style={{ textAlign: "center" }} accessibilityRole="header">
        {title}
      </Text>
      <Text variant="soft" style={{ textAlign: "center", maxWidth: 300 }}>
        {body}
      </Text>
      {onRetry && retryLabel ? (
        <View style={{ alignSelf: "stretch", marginTop: 14 }}>
          <RetryButton label={retryLabel} onPress={onRetry} />
        </View>
      ) : null}
    </View>
  );
}

function RetryButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.secondaryBtn,
        { backgroundColor: pressed ? colors.surfaceHover : colors.field, borderColor: colors.line },
      ]}
    >
      <Text style={{ fontFamily: "Sora_600SemiBold", fontSize: 16, lineHeight: 24, color: colors.text }}>{label}</Text>
    </Pressable>
  );
}

/* -------------------------------------------------------------- Skeleton */

/** Quiet placeholder lines while something loads (no shimmer). */
export function Skeleton({ lines = 3, style }: { lines?: number; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View style={[{ gap: 10 }, style]} accessibilityLabel="Loading" accessibilityRole="progressbar">
      {Array.from({ length: lines }).map((_, i) => (
        <View
          key={i}
          style={{ height: 16, borderRadius: 8, backgroundColor: colors.raised, width: `${96 - (i % 3) * 18}%` }}
        />
      ))}
    </View>
  );
}

/* ------------------------------------------------------------------ Note */

/** A small muted line, often with a lock or info mark (privacy, sources). */
export function Note({
  children,
  icon,
  style,
  center,
}: {
  children: ReactNode;
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
  center?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={[{ flexDirection: "row", gap: 10, marginTop: 16, justifyContent: center ? "center" : "flex-start" }, style]}>
      {icon ? <Icon name={icon} size={18} color={colors.textMuted} /> : null}
      <Text variant="muted" style={[{ flexShrink: 1 }, center && { textAlign: "center" }]}>
        {children}
      </Text>
    </View>
  );
}

/* -------------------------------------------------------------- TextLink */

/** A brassSoft text link, at least 44 high, with an optional chevron. */
export function TextLink({
  label,
  onPress,
  chevron = true,
  style,
  color,
  testID,
}: {
  label: string;
  onPress: () => void;
  chevron?: boolean;
  style?: StyleProp<ViewStyle>;
  color?: string;
  testID?: string;
}) {
  const { colors } = useTheme();
  const c = color ?? colors.brassSoft;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="link"
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.textLink, { opacity: pressed ? 0.7 : 1 }, style]}
    >
      <Text variant="link" color={c}>
        {label}
      </Text>
      {chevron ? <Icon name="chevronRight" size={16} color={c} /> : null}
    </Pressable>
  );
}

/* ----------------------------------------------------------- Lamp inset */

/** The quiet inset inside a lamp card ("One small action today"). */
export function Inset({ label, children, style }: { label?: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <View style={[{ backgroundColor: colors.tealTint, borderRadius: 16, padding: 14, marginTop: 16 }, style]}>
      {label ? (
        <Text variant="label" color={colors.tealGlow}>
          {label}
        </Text>
      ) : null}
      <Text variant="body" style={{ marginTop: label ? 4 : 0 }}>
        {children}
      </Text>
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
  paintingCard: {
    overflow: "hidden",
    justifyContent: "flex-end",
    backgroundColor: mediaOverlay.ground,
  },
  // Grow only: flex 1 would also shrink to the design height (basis 0) and
  // clip words that need more room.
  stretch: { flexGrow: 1 },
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
  choice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: 1,
    minHeight: 56,
  },
  choiceHead: { flexDirection: "row", alignItems: "baseline", gap: 8, flexWrap: "wrap" },
  tile: {
    borderRadius: 20,
    borderWidth: 1,
    gap: 14,
  },
  tileIcon: { alignItems: "center", justifyContent: "center" },
  bar: { height: 3, borderRadius: 2, overflow: "hidden" },
  barFill: { height: 3, borderRadius: 2 },
  verseRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 64,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  verseCard: { paddingVertical: 16, paddingHorizontal: 18, borderRadius: 20, borderWidth: 1 },
  secondaryBtn: {
    minHeight: 52,
    borderRadius: 26,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  textLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    alignSelf: "flex-start",
  },
});
