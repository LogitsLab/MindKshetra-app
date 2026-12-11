import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { Group, Note, SectionHeading } from "@/components/ui";
import { PLANET_ABBR, planetLabel } from "@/components/astrology/chartModel";
import { astrologyApi } from "@/api/endpoints";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useFocusRefresh } from "@/hooks/useFocusRefresh";
import { useTr } from "@/hooks/useYou";
import { rashiName } from "@/data/jyotishNames";
import { dayMonth } from "@/utils/dates";
import type { PlanetIngress } from "@/types";

/** "16 December", with the year when it is not this one. */
export function ingressDate(iso: string, lang: string): string {
  const d = new Date(iso);
  return dayMonth(d, lang, d.getFullYear() !== new Date().getFullYear());
}

/**
 * The sky's next sign changes, the same for everyone (GET
 * /api/astrology/ingresses). Loads once and is shared by the screen through
 * `useSignChanges`; an older server sends nothing and the section stays away.
 */
export function useSignChanges(): PlanetIngress[] | null {
  const [list, setList] = useState<PlanetIngress[] | null>(null);
  useFocusRefresh(
    "sky-ingresses",
    async (alive) => {
      const r = await astrologyApi.ingresses().catch(() => null);
      if (alive()) setList(r?.ingresses ?? []);
    },
    { ttlMs: 3 * 3600_000 }
  );
  return list;
}

export function SignChanges({ list, limit }: { list: PlanetIngress[] | null; limit?: number }) {
  const tr = useTr();
  const { lang } = useLanguage();
  const { colors } = useTheme();
  if (!list?.length) return null;
  const shown = limit ? list.slice(0, limit) : list;
  const nodes = shown.some((g) => g.planet === "rahu" || g.planet === "ketu");

  return (
    <>
      <SectionHeading title={tr("Coming up", "आगे के गोचर")} />
      <Group>
        {shown.map((g) => {
          const planet = planetLabel(g.planet, lang);
          const sign = rashiName(g.nextSign, lang);
          const backward = g.retrograde && g.planet !== "rahu" && g.planet !== "ketu";
          return (
            <View key={g.planet} style={styles.line} testID={`sign-change-${g.planet}`}>
              <View style={[styles.abbr, { backgroundColor: colors.brassTint }]}>
                <Text variant="label" color={colors.brassSoft}>
                  {PLANET_ABBR[g.planet] ?? g.planet.slice(0, 2)}
                </Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text variant="body">{tr(`${planet} into ${sign}`, `${planet} ${sign} में`)}</Text>
                {backward ? <Text variant="muted">{tr("Moving back, retrograde", "वक्री, पीछे की ओर")}</Text> : null}
              </View>
              <Text variant="muted">{ingressDate(g.at, lang)}</Text>
            </View>
          );
        })}
      </Group>
      {nodes ? (
        <Note style={{ marginTop: 10 }}>
          {tr(
            "Rahu and Ketu follow the true node, as charts here do; almanacs that use the mean node can differ by a few weeks.",
            "राहु और केतु स्पष्ट राहु (ट्रू नोड) से गिने गए हैं, जैसे यहाँ की कुंडलियों में; मध्यम राहु वाले पंचांग कुछ सप्ताह भिन्न हो सकते हैं।"
          )}
        </Note>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12, minHeight: 56 },
  abbr: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
});
