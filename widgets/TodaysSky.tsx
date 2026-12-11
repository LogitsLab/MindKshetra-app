import { AccessoryWidgetBackground, Text, VStack, ZStack } from "@expo/ui/swift-ui";
import {
  containerBackground,
  font,
  foregroundStyle,
  frame,
  lineLimit,
  minimumScaleFactor,
  padding,
  widgetURL,
} from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

/**
 * Today's sky for the Lock Screen and Home Screen: the tithi now (or the
 * Ekadashi kept today), the Moon's nakshatra and Rahu kaal for the person's
 * Panchang city. Every string arrives ready in the reader's language from
 * src/widgets/syncTodaysSky.ts, as a timeline that changes at each tithi and
 * nakshatra end and at midnight. Layout-only: no hooks, no module-scope
 * constants. Tapping opens Panchang.
 */
export type TodaysSkyProps = {
  /** "Today’s sky" / "आज का आकाश" */
  label: string;
  /** "Krishna Trayodashi", or "Utpanna Ekadashi" on the day it is kept. */
  title: string;
  /** "Moon in Swati" */
  moon: string;
  /** "Rahu kaal 13:56–15:15" */
  rahu: string;
  /** "Sunrise 07:04 · Sunset 17:19" */
  sun: string;
  /** One line for the inline slot: "Trayodashi · Swati". */
  short: string;
  /** Circular slot: the tithi's number in its paksha, and the paksha. */
  dial: string;
  dialSub: string;
};

function TodaysSkyWidget(props: TodaysSkyProps, environment: WidgetEnvironment) {
  "widget";
  const family = environment.widgetFamily;
  const brass = "#C9A227";
  const text = "#EEF2F7";
  const muted = "#9AA8BC";
  const ground = "#07090f";
  const link = widgetURL("mindkshetra://panchang");
  const title = props.title || "Panchang";

  if (family === "accessoryCircular") {
    return (
      <ZStack modifiers={[link, containerBackground(ground, "widget")]}>
        <AccessoryWidgetBackground />
        <VStack spacing={0}>
          <Text modifiers={[font({ size: 20, weight: "semibold" }), minimumScaleFactor(0.6), lineLimit(1)]}>
            {props.dial || "·"}
          </Text>
          <Text modifiers={[font({ size: 11 }), minimumScaleFactor(0.7), lineLimit(1)]}>{props.dialSub}</Text>
        </VStack>
      </ZStack>
    );
  }

  if (family === "accessoryInline") {
    return (
      <Text modifiers={[link, containerBackground(ground, "widget"), font({ size: 12 }), lineLimit(1)]}>
        {props.short || title}
      </Text>
    );
  }

  if (family === "accessoryRectangular") {
    return (
      <VStack
        alignment="leading"
        spacing={1}
        modifiers={[link, containerBackground(ground, "widget"), frame({ maxWidth: 10000, alignment: "leading" })]}
      >
        <Text modifiers={[font({ size: 13, weight: "semibold" }), lineLimit(1), minimumScaleFactor(0.8)]}>{title}</Text>
        <Text modifiers={[font({ size: 12 }), lineLimit(1), minimumScaleFactor(0.8)]}>{props.moon}</Text>
        <Text modifiers={[font({ size: 12 }), lineLimit(1), minimumScaleFactor(0.8)]}>{props.rahu}</Text>
      </VStack>
    );
  }

  const medium = family === "systemMedium";
  return (
    <VStack
      alignment="leading"
      spacing={4}
      modifiers={[
        link,
        containerBackground(ground, "widget"),
        padding({ all: medium ? 4 : 2 }),
        frame({ maxWidth: 10000, maxHeight: 10000, alignment: "topLeading" }),
      ]}
    >
      <Text modifiers={[font({ size: 11, weight: "semibold" }), foregroundStyle(brass), lineLimit(1)]}>{props.label}</Text>
      <Text modifiers={[font({ size: medium ? 17 : 15, weight: "semibold" }), foregroundStyle(text), lineLimit(2), minimumScaleFactor(0.8)]}>
        {title}
      </Text>
      <Text modifiers={[font({ size: 13 }), foregroundStyle(text), lineLimit(1), minimumScaleFactor(0.8)]}>{props.moon}</Text>
      <Text modifiers={[font({ size: 11 }), foregroundStyle(muted), lineLimit(1), minimumScaleFactor(0.8)]}>{props.rahu}</Text>
      {medium ? (
        <Text modifiers={[font({ size: 11 }), foregroundStyle(muted), lineLimit(1), minimumScaleFactor(0.8)]}>{props.sun}</Text>
      ) : null}
    </VStack>
  );
}

export const TodaysSky = createWidget("TodaysSky", TodaysSkyWidget);
