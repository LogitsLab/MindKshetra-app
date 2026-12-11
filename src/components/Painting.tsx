import React, { useMemo, useState } from "react";
import {
  Image,
  StyleSheet,
  View,
  type ImageSourcePropType,
  type ImageStyle,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";

/**
 * Where a painting's focal point sits in its frame, as the canvas writes it in
 * CSS `object-position`: [0.3, 0.6] is "30% 60%", [0.5, 0.5] the centre.
 */
export type Focus = readonly [x: number, y: number];

export const CENTRE: Focus = [0.5, 0.5];

type Size = { width: number; height: number };

/**
 * The frame a picture of `image`'s proportions takes to cover `box`, placed as
 * CSS `object-fit: cover; object-position: x% y%` places it.
 */
export function coverRect(box: Size, image: Size, focus: Focus = CENTRE) {
  const scale = Math.max(box.width / image.width, box.height / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  return {
    width,
    height,
    left: (box.width - width) * focus[0],
    top: (box.height - height) * focus[1],
  };
}

/**
 * The Image style for a painting in `box`. It always sets width and height:
 * React Native gives a bundled picture its file's size whenever the style
 * leaves them out, and an absolute fill sets neither.
 */
export function paintingStyle(box: Size | null, image: Size | null, focus: Focus = CENTRE): ImageStyle {
  if (box && image && box.width > 0 && box.height > 0 && image.width > 0 && image.height > 0) {
    return { position: "absolute", ...coverRect(box, image, focus) };
  }
  // Until the frame is measured, or for a picture of unknown size: fill the
  // frame, centred (resizeMode cover).
  return { position: "absolute", top: 0, left: 0, width: "100%", height: "100%" };
}

function fileSize(source: ImageSourcePropType): Size | null {
  if (typeof Image.resolveAssetSource !== "function") return null;
  const resolved = Image.resolveAssetSource(source as Parameters<typeof Image.resolveAssetSource>[0]);
  return resolved && resolved.width > 0 && resolved.height > 0
    ? { width: resolved.width, height: resolved.height }
    : null;
}

/**
 * One of the app's paintings, covering its parent from edge to edge with the
 * focal point the design gives it.
 *
 * Paintings were drawn with `style={StyleSheet.absoluteFill}` alone. On iOS
 * and Android that left them at their file's size (1200 points wide and more)
 * from the frame's top-left corner, so every hero showed a magnified corner
 * of its painting. The web export sizes pictures differently, which is why
 * the screenshots checked there looked right.
 */
export function Painting({
  source,
  focus = CENTRE,
  style,
}: {
  source: ImageSourcePropType;
  focus?: Focus;
  style?: StyleProp<ViewStyle>;
}) {
  const image = useMemo(() => fileSize(source), [source]);
  const [box, setBox] = useState<Size | null>(null);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setBox((b) => (b && b.width === width && b.height === height ? b : { width, height }));
  };
  // A picture whose size we know waits for the frame's size, so it appears
  // at its focal point instead of centred and then moving. Until then the
  // frame shows its ground, as it does while any picture loads.
  const waiting = image != null && box == null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip, style]} onLayout={onLayout}>
      {waiting ? null : (
        <Image
          source={source}
          style={paintingStyle(box, image, focus)}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: "hidden" },
});
