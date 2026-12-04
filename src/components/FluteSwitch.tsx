import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Linking, Pressable, StyleSheet, View } from "react-native";
import { FLUTE_COPY, FLUTE_CREDIT_URL, FLUTE_LEVELS, type FluteLevel } from "@/audio/flute";
import { Text } from "@/components/Text";
import { Group, SectionHeading, Segmented, Toggle } from "@/components/ui";
import { useFlute } from "@/context/FluteContext";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";

/** Over a painting (Today's hero): the bars are a warmer brass. */
const ON_MEDIA_BARS = "#e9cd6a";

// The three bars of the design's 24-unit icon: x, top y, height.
const BARS: [number, number, number][] = [
  [4.5, 6, 13],
  [10.5, 3, 16],
  [16.5, 8, 11],
];

function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

/** Three brass bars; they breathe while the flute plays. */
export function FluteBars({ playing, color, size = 22 }: { playing: boolean; color: string; size?: number }) {
  const reduce = useReduceMotion();
  const t = useRef(new Animated.Value(0)).current;
  const animate = playing && !reduce;

  useEffect(() => {
    if (!animate) {
      t.stopAnimation();
      t.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.timing(t, { toValue: 1, duration: 1800, easing: Easing.linear, useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, [animate, t]);

  const s = size / 24;
  // Each bar rises and falls between 42% and 100% height, a third apart.
  const steps = Array.from({ length: 13 }, (_, i) => i / 12);
  const scaleFor = (phase: number) =>
    t.interpolate({
      inputRange: steps,
      outputRange: steps.map((x) => 0.71 - 0.29 * Math.cos(2 * Math.PI * (x + phase))),
    });

  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {BARS.map(([x, y, h], i) => (
        <Animated.View
          key={x}
          style={{
            position: "absolute",
            left: x * s,
            top: y * s,
            width: 3 * s,
            height: h * s,
            borderRadius: 1.5 * s,
            backgroundColor: color,
            transformOrigin: "bottom",
            transform: animate ? [{ scaleY: scaleFor(i / 3) }] : [],
          }}
        />
      ))}
    </View>
  );
}

/**
 * The flute's switch, beside You on every tab (design: Sound › A, App).
 * One tap plays or pauses; the volume lives in Settings › Sound.
 */
export function FluteSwitch({ onMedia = false }: { onMedia?: boolean }) {
  const { colors } = useTheme();
  const { lang } = useLanguage();
  const c = FLUTE_COPY[lang === "hi" ? "hi" : "en"];
  const { on, playing, toggle } = useFlute();

  return (
    <Pressable
      testID="flute-switch"
      accessibilityRole="switch"
      accessibilityLabel={c.name}
      accessibilityHint={on ? c.pause : c.play}
      accessibilityState={{ checked: on }}
      onPress={toggle}
      hitSlop={4}
      style={({ pressed }) => [
        styles.switch,
        onMedia
          ? { backgroundColor: "rgba(7,9,15,0.34)", borderColor: "rgba(246,243,236,0.28)" }
          : { backgroundColor: colors.field, borderColor: on ? colors.brassOutline : colors.line },
        pressed && { opacity: 0.85 },
      ]}
    >
      <FluteBars
        playing={playing}
        color={onMedia ? (on ? ON_MEDIA_BARS : colors.onMediaMuted) : on ? colors.brassSoft : colors.textMuted}
      />
    </Pressable>
  );
}

/** Settings › Sound (design: Sound › A, App and web: Settings). */
export function FluteSettings() {
  const { colors } = useTheme();
  const { lang } = useLanguage();
  const c = FLUTE_COPY[lang === "hi" ? "hi" : "en"];
  const { playing, prefs, setEnabled, setLevel } = useFlute();

  return (
    <>
      <SectionHeading title={c.sound} />
      <Group>
        <View style={styles.row}>
          <View style={[styles.icon, { backgroundColor: colors.brassTint }]}>
            <FluteBars playing={playing} color={colors.brassSoft} size={20} />
          </View>
          <View style={styles.rowText}>
            <Text variant="body">{c.name}</Text>
            <Text variant="muted">{c.onOpenShort}</Text>
          </View>
          <Toggle value={prefs.autoplay} onValueChange={setEnabled} label={c.name} />
        </View>
      </Group>
      <Text variant="label" style={{ marginTop: 18 }}>
        {c.volume}
      </Text>
      <Segmented
        style={{ marginTop: 8 }}
        options={FLUTE_LEVELS.map((l: FluteLevel) => ({ value: l, label: c[l] }))}
        value={prefs.level}
        onChange={(v) => setLevel(v as FluteLevel)}
      />
      <Text variant="muted" style={{ marginTop: 10 }} testID="account-flute">
        {c.rule}
      </Text>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${c.creditBy} ${c.artist}`}
        onPress={() => void Linking.openURL(FLUTE_CREDIT_URL)}
        style={styles.credit}
        testID="account-flute-credit"
      >
        <Text variant="muted">
          {c.creditBy} <Text color={colors.brassSoft}>{c.artist}</Text>
        </Text>
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  credit: {
    minHeight: 44,
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  switch: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 64,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  rowText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
});
