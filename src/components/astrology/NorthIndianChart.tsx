import React, { useState } from "react";
import { View } from "react-native";
import Svg, { Path, Polygon, Rect, Text as SvgText } from "react-native-svg";
import { Text } from "@/components/Text";
import { useTheme } from "@/context/ThemeContext";
import { spacing } from "@/theme/tokens";
import { glyphFor, type DeskPlanet } from "@/components/astrology/chartModel";

/**
 * The North Indian chart (design v3: Chart). Houses are fixed — the first is
 * the top diamond, then counter-clockwise — and each carries the number of
 * its sign, the ascendant's sign in the first. Geometry in a 100-unit square.
 */

// Where each house writes its sign number: near the house's inner corner.
const SIGN_AT: Record<number, { x: number; y: number }> = {
  1: { x: 50, y: 43 },
  2: { x: 25, y: 19.5 },
  3: { x: 18.5, y: 25 },
  4: { x: 42, y: 50 },
  5: { x: 18.5, y: 75 },
  6: { x: 25, y: 81 },
  7: { x: 50, y: 57.5 },
  8: { x: 75, y: 81 },
  9: { x: 81.5, y: 75 },
  10: { x: 58, y: 50 },
  11: { x: 81.5, y: 25 },
  12: { x: 75, y: 19.5 },
};

// Where each house's planets gather, and whether they line up across or down.
const PLANETS_AT: Record<number, { x: number; y: number; across: boolean; grow: 1 | -1 }> = {
  1: { x: 50, y: 21, across: true, grow: 1 },
  2: { x: 25, y: 8, across: true, grow: 1 },
  3: { x: 8, y: 25, across: false, grow: 1 },
  4: { x: 21, y: 50, across: false, grow: 1 },
  5: { x: 8, y: 75, across: false, grow: 1 },
  6: { x: 25, y: 92, across: true, grow: -1 },
  7: { x: 50, y: 79, across: true, grow: -1 },
  8: { x: 75, y: 92, across: true, grow: -1 },
  9: { x: 92, y: 75, across: false, grow: 1 },
  10: { x: 79, y: 50, across: false, grow: 1 },
  11: { x: 92, y: 25, across: false, grow: 1 },
  12: { x: 75, y: 8, across: true, grow: 1 },
};

const SIZE = 320;

type Props = {
  planets: DeskPlanet[];
  ascendant: DeskPlanet | null;
  tobUnknown?: boolean;
  emptyLabel: string;
  legend?: string;
  onPlanetPress?: (id: string) => void;
};

type Glyph = { id: string; glyph: string };

/** Positions for n glyphs around a house's anchor, in rows (across) or columns. */
function place(house: number, n: number, fs: number): Array<{ x: number; y: number }> {
  const a = PLANETS_AT[house];
  const stepX = fs * 1.75;
  const stepY = fs * 1.2;
  if (a.across) {
    const perRow = house === 1 || house === 7 ? 3 : 2;
    return Array.from({ length: n }, (_, i) => {
      const row = Math.floor(i / perRow);
      const inRow = Math.min(perRow, n - row * perRow);
      const col = i % perRow;
      return { x: a.x + (col - (inRow - 1) / 2) * stepX, y: a.y + a.grow * row * stepY };
    });
  }
  const perCol = 4;
  const cols = Math.ceil(n / perCol);
  return Array.from({ length: n }, (_, i) => {
    const col = Math.floor(i / perCol);
    const inCol = Math.min(perCol, n - col * perCol);
    const row = i % perCol;
    return { x: a.x + (col - (cols - 1) / 2) * stepX, y: a.y + (row - (inCol - 1) / 2) * stepY };
  });
}

export function NorthIndianChart({ planets, ascendant, tobUnknown, emptyLabel, legend, onPlanetPress }: Props) {
  const { colors } = useTheme();
  // Labels are drawn in viewBox units; size them from the drawn square so
  // nothing reads smaller than 13px, whatever the phone's width.
  const [side, setSide] = useState(SIZE);
  const unit = 100 / Math.max(200, side);
  const signFs = 13 * unit;
  const planetFs = 14 * unit;

  if (tobUnknown && !ascendant) {
    return (
      <View
        style={{
          aspectRatio: 1,
          maxWidth: SIZE,
          borderWidth: 1,
          borderColor: colors.line,
          alignItems: "center",
          justifyContent: "center",
          padding: spacing.md,
        }}
      >
        <Text variant="muted" style={{ textAlign: "center" }}>
          {emptyLabel}
        </Text>
      </View>
    );
  }

  const ascSign = ascendant?.signIndex ?? null;
  // Whole-sign houses from the ascendant, so the numbers and planets agree.
  const houseOf = (p: DeskPlanet) => (ascSign != null ? ((p.signIndex - ascSign + 12) % 12) + 1 : (p.house ?? null));
  const byHouse: Record<number, Glyph[]> = {};
  for (let h = 1; h <= 12; h++) byHouse[h] = [];
  if (ascendant) byHouse[1].push({ id: "ascendant", glyph: "As" });
  for (const p of planets) {
    const h = houseOf(p);
    if (h) byHouse[h].push({ id: p.id, glyph: glyphFor(p.id, p.retrograde) });
  }

  return (
    <View onLayout={(e) => setSide(Math.min(e.nativeEvent.layout.width, SIZE))}>
      <Svg width="100%" height={SIZE} viewBox="-0.6 -0.6 101.2 101.2">
        <Polygon points="50,0 75,25 50,50 25,25" fill={colors.brassTint} />
        <Rect x="0" y="0" width="100" height="100" fill="none" stroke={colors.line} strokeWidth="0.5" />
        <Path d="M0 0L100 100M100 0L0 100M50 0L100 50L50 100L0 50Z" fill="none" stroke={colors.line} strokeWidth="0.4" />
        {ascSign != null
          ? Object.entries(SIGN_AT).map(([house, c]) => (
              <SvgText key={`s-${house}`} x={c.x} y={c.y + signFs * 0.35} textAnchor="middle" fontSize={signFs} fill={colors.textMuted}>
                {String(((ascSign + Number(house) - 1) % 12) + 1)}
              </SvgText>
            ))
          : null}
        {Object.entries(byHouse).map(([house, items]) =>
          place(Number(house), items.length, planetFs).map((pos, i) => {
            const item = items[i];
            return (
              <SvgText
                key={`${house}-${item.id}-${i}`}
                x={pos.x}
                y={pos.y + planetFs * 0.35}
                textAnchor="middle"
                fontSize={planetFs}
                fontWeight="600"
                fill={item.id === "ascendant" ? colors.brassSoft : colors.text}
                onPress={onPlanetPress && item.id !== "ascendant" ? () => onPlanetPress(item.id) : undefined}
              >
                {item.glyph}
              </SvgText>
            );
          })
        )}
      </Svg>
      {legend ? (
        <Text variant="muted" style={{ marginTop: spacing.xs }}>
          {legend}
        </Text>
      ) : null}
    </View>
  );
}
