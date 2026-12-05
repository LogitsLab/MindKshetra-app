import React, { useEffect, useState } from "react";
import { View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Text } from "@/components/Text";
import { Segmented } from "@/components/ui";
import { CircularChart } from "@/components/astrology/CircularChart";
import { NorthIndianChart } from "@/components/astrology/NorthIndianChart";
import { SouthIndianChart } from "@/components/astrology/SouthIndianChart";
import { PlanetSheet } from "@/components/astrology/PlanetSheet";
import { planetLabel, type ChartStyle, type DeskChart, type DeskPlanet } from "@/components/astrology/chartModel";
import { planetStrength } from "@/components/astrology/houseStrength";
import { houseSignification } from "@/data/houseSignifications";
import { rashiName } from "@/data/jyotishNames";
import { useLanguage } from "@/context/LanguageContext";
import { useTr } from "@/hooks/useYou";

/**
 * A chart drawn in the reader's style (North, South or a wheel), with the
 * planet sheet on tap. The style is remembered on this phone.
 */
const STYLE_KEY = "mindkshetra-astro-chart-style";
let remembered: ChartStyle | null = null;

export function useChartStyle(): [ChartStyle, (s: ChartStyle) => void] {
  const [style, setStyle] = useState<ChartStyle>(remembered ?? "north");
  useEffect(() => {
    if (remembered) return;
    void AsyncStorage.getItem(STYLE_KEY).then((v) => {
      if (v === "north" || v === "south" || v === "circular") {
        remembered = v;
        setStyle(v);
      }
    });
  }, []);
  return [
    style,
    (s) => {
      remembered = s;
      setStyle(s);
      void AsyncStorage.setItem(STYLE_KEY, s);
    },
  ];
}

export function ChartStylePicker({ style, onChange }: { style: ChartStyle; onChange: (s: ChartStyle) => void }) {
  const tr = useTr();
  return (
    <Segmented
      options={[
        { value: "north", label: tr("North", "उत्तर") },
        { value: "south", label: tr("South", "दक्षिण") },
        { value: "circular", label: tr("Wheel", "चक्र") },
      ]}
      value={style}
      onChange={(v) => onChange(v as ChartStyle)}
    />
  );
}

export function ChartFace({
  desk,
  planets,
  ascendant,
  style,
  gateNoTime = false,
  legend,
}: {
  desk: DeskChart;
  planets?: DeskPlanet[];
  ascendant?: DeskPlanet | null;
  style: ChartStyle;
  /** A noon cast keeps its approximate ascendant; only a missing one gates. */
  gateNoTime?: boolean;
  legend?: string;
}) {
  const tr = useTr();
  const { lang } = useLanguage();
  const [selected, setSelected] = useState<string | null>(null);
  const ps = planets ?? desk.planets;
  const asc = ascendant === undefined ? desk.ascendant : ascendant;
  const common = {
    planets: ps,
    ascendant: asc,
    tobUnknown: gateNoTime,
    emptyLabel: tr("Add the birth time to draw the houses.", "भाव बनाने के लिए जन्म समय जोड़ें।"),
    onPlanetPress: setSelected,
    legend,
  };
  const natal = selected && selected !== "ascendant" ? desk.planets.find((p) => p.id === selected) ?? null : null;
  const shown = selected === "ascendant" ? asc : ps.find((p) => p.id === selected) ?? null;
  const strength = natal
    ? planetStrength(natal, { dignity: desk.dignities[natal.id], aspects: desk.aspects, planets: desk.planets })
    : null;
  const sig = natal?.house != null ? houseSignification(natal.house) : undefined;
  return (
    <View>
      {style === "south" ? (
        <SouthIndianChart {...common} />
      ) : style === "circular" ? (
        <CircularChart {...common} cusps={desk.placidusCusps} mode="rashi" />
      ) : (
        <NorthIndianChart {...common} />
      )}
      <Text variant="muted" style={{ marginTop: 8, textAlign: "center" }}>
        {style === "north"
          ? tr("As marks the ascendant. Numbers are signs, Mesha 1 to Meena 12.", "As लग्न है। अंक राशियाँ हैं, मेष १ से मीन १२।")
          : tr("Tap a planet for its sign, house and strength.", "राशि, भाव और बल के लिए ग्रह पर टैप करें।")}
      </Text>
      <PlanetSheet
        planet={shown ?? null}
        onClose={() => setSelected(null)}
        labelPlanet={(id) => planetLabel(id, lang)}
        labelSign={(s) => rashiName(s, lang)}
        strength={strength}
        houseTitle={sig ? (lang === "hi" ? sig.title.hi : sig.title.en) : null}
        houseMeaning={sig ? (lang === "hi" ? sig.meaning.hi : sig.meaning.en) : null}
      />
    </View>
  );
}
