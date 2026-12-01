import React, { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Text } from "@/components/Text";
import { Icon } from "@/components/Icon";
import { Banner, Group, Row } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { radii, spacing } from "@/theme/tokens";
import type { DictKey } from "@/i18n/dictionary";
import {
  claimsOf,
  factKnown,
  timeCertaintyOf,
  type AppClaim,
  type Evidence,
} from "@/components/astrology/timeCertainty";

export { claimsOf, factKnown, timeCertaintyOf };
export type { AppClaim };

/**
 * Birth-time limits ("What this chart can show") and multi-method agreements
 * ("What the chart agrees on" + the Why sheet), read from the chart payload the
 * website API returns (engine 2.3+: chart.timeCertainty, chart.claims).
 * Nothing is computed or guessed here; older payloads simply render nothing.
 */

const SIGN_HI: Record<string, string> = {
  aries: "मेष", taurus: "वृषभ", gemini: "मिथुन", cancer: "कर्क", leo: "सिंह", virgo: "कन्या",
  libra: "तुला", scorpio: "वृश्चिक", sagittarius: "धनु", capricorn: "मकर", aquarius: "कुंभ", pisces: "मीन",
};
const NAK_HI: Record<string, string> = {
  Ashwini: "अश्विनी", Bharani: "भरणी", Krittika: "कृत्तिका", Rohini: "रोहिणी", Mrigashira: "मृगशिरा",
  Ardra: "आर्द्रा", Punarvasu: "पुनर्वसु", Pushya: "पुष्य", Ashlesha: "आश्लेषा", Magha: "मघा",
  "Purva Phalguni": "पूर्वा फाल्गुनी", "Uttara Phalguni": "उत्तरा फाल्गुनी", Hasta: "हस्त", Chitra: "चित्रा",
  Swati: "स्वाती", Vishakha: "विशाखा", Anuradha: "अनुराधा", Jyeshtha: "ज्येष्ठा", Mula: "मूल",
  "Purva Ashadha": "पूर्वाषाढ़ा", "Uttara Ashadha": "उत्तराषाढ़ा", Shravana: "श्रवण", Dhanishta: "धनिष्ठा",
  Shatabhisha: "शतभिषा", "Purva Bhadrapada": "पूर्वा भाद्रपद", "Uttara Bhadrapada": "उत्तरा भाद्रपद", Revati: "रेवती",
};

function fill(text: string, vars: Record<string, string | number>): string {
  return Object.entries(vars).reduce((out, [k, v]) => out.split(`{${k}}`).join(String(v)), text);
}

export function TimeCertaintyPanel({ chart }: { chart: Record<string, unknown> }) {
  const { t, lang } = useLanguage();
  const tc = timeCertaintyOf(chart);
  if (!tc?.facts) return null;
  const facts = tc.facts;
  const fixed = (k: string) => facts[k]?.status === "fixed";

  if (tc.precision === "exact") {
    const lines = [
      facts["kp.cusp.7"]?.borderline ? t("astroTcBorderlineKp") : null,
      facts["d9.lagna"]?.borderline ? t("astroTcBorderlineD9") : null,
    ].filter((x): x is string => Boolean(x));
    if (!lines.length) return null;
    return <Banner text={lines.join(" ")} />;
  }

  const moonSign = String((chart.overview as { moonSign?: string } | undefined)?.moonSign ?? "");
  const nak = facts["moon.nakshatra"];
  const move = nak?.status === "varies" && nak.transitions?.length === 1 ? nak.transitions[0] : null;
  const months =
    typeof tc.dashaDateSpreadDays === "number" ? Math.max(1, Math.round(tc.dashaDateSpreadDays / 30.44)) : null;

  const known: string[] = [t("astroTcKnownSigns")];
  if (fixed("moon.sign") && moonSign) {
    const label = lang === "hi" ? SIGN_HI[moonSign] ?? moonSign : moonSign.charAt(0).toUpperCase() + moonSign.slice(1);
    known.push(fill(t("astroTcKnownMoon"), { sign: label }));
  }
  if (fixed("dasha.lords") && fixed("dasha.dates")) known.push(t("astroTcKnownDasha"));

  const locked: string[] = [];
  if (!fixed("lagna")) locked.push(t("astroTcLockLagna"));
  if (!fixed("d9.lagna")) locked.push(t("astroTcLockD9"));
  locked.push(t("astroTcLockKp"));
  if (!fixed("moon.sign")) locked.push(t("astroTcLockMoon"));
  if (!fixed("dasha.lords")) locked.push(t("astroTcLockDasha"));
  else if (!fixed("dasha.dates") && months != null) locked.push(fill(t("astroTcDashaRange"), { months }));

  const nakLabel = (n?: string) => (n ? (lang === "hi" ? NAK_HI[n] ?? n : n) : "");

  return (
    <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
      <Text variant="section">{t("astroTcTitle")}</Text>
      {tc.precision === "approx" && tc.window?.startLocal ? (
        <Text variant="muted">
          {fill(t("astroTcWindow"), { start: tc.window.startLocal, end: tc.window.endLocal ?? "" })}
        </Text>
      ) : null}
      <Group>
        {known.map((line) => (
          <Row key={line} title={line} icon="check" />
        ))}
        {locked.map((line) => (
          <Row key={line} title={line} icon="lock" />
        ))}
      </Group>
      {move ? (
        <Text variant="soft">
          {fill(t("astroTcMoonMove"), {
            a: nakLabel(move.from),
            b: nakLabel(move.to),
            time: move.atLocal ?? "",
          })}
        </Text>
      ) : null}
    </View>
  );
}

export function AgreementsList({ claims, domain }: { claims: AppClaim[]; domain?: string }) {
  const { t, lang } = useLanguage();
  const { colors } = useTheme();
  const [open, setOpen] = useState<AppClaim | null>(null);
  const all = claims.filter((c) => domain == null || c.domain === domain);
  if (!all.length) return null;
  const shown = all.filter((c) => c.label !== "hidden").slice(0, 3);
  const lockedOnly = shown.length === 0 ? all.find((c) => c.locked.length > 0) ?? null : null;

  return (
    <View style={{ gap: spacing.sm }}>
      <Text variant="head">{t("astroAgreeTitle")}</Text>
      <Group>
        {shown.length === 0 ? (
          <Row
            title={t("astroAgreeNone")}
            icon="info"
            onPress={lockedOnly ? () => setOpen(lockedOnly) : undefined}
          />
        ) : (
          shown.map((c) => (
            <Pressable
              key={c.claimId}
              accessibilityRole="button"
              accessibilityLabel={c.title[lang]}
              onPress={() => setOpen(c)}
              style={({ pressed }) => [styles.claimRow, { backgroundColor: pressed ? colors.surfaceHover : "transparent" }]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="body">{c.title[lang]}</Text>
                <Text variant="muted">
                  {t(`astroAgree_${c.label}` as DictKey)}
                  {c.activeNow ? ` · ${t("astroAgreeActive")}` : ""}
                </Text>
              </View>
              <Text variant="link">{t("astroAgreeWhy")}</Text>
            </Pressable>
          ))
        )}
      </Group>
      {open ? <ClaimWhySheet claim={open} onClose={() => setOpen(null)} /> : null}
    </View>
  );
}

function ClaimWhySheet({ claim, onClose }: { claim: AppClaim; onClose: () => void }) {
  const { t, lang } = useLanguage();
  const { colors } = useTheme();
  const group = (title: string, items: Evidence[]) =>
    items.length ? (
      <View style={{ gap: spacing.xs, marginTop: spacing.md }}>
        <Text variant="label">{title}</Text>
        <Group>
          {items.map((e) => (
            <View key={e.ruleId} style={styles.evidence}>
              <Text variant="muted">
                {e.method[lang]}
                {e.sensitive ? ` · ${t("astroAgreeSensitive")}` : ""}
              </Text>
              <Text variant="soft">{e.explain[lang]}</Text>
            </View>
          ))}
        </Group>
      </View>
    ) : null;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} onPress={onClose} accessibilityLabel={t("astroClose")} />
      <View style={[styles.sheet, { backgroundColor: colors.field }]}>
        <View style={[styles.handle, { backgroundColor: colors.line }]} />
        <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: spacing.sm }}>
            <Text variant="title" style={{ flex: 1 }}>
              {claim.title[lang]}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("astroClose")}
              onPress={onClose}
              hitSlop={10}
              style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}
            >
              <Icon name="close" size={20} color={colors.textMuted} />
            </Pressable>
          </View>
          {claim.label !== "hidden" ? (
            <Text variant="muted">
              {t(`astroAgree_${claim.label}` as DictKey)}
              {claim.activeNow ? ` · ${t("astroAgreeActive")}` : ""}
            </Text>
          ) : null}
          {group(t("astroAgreeSupports"), claim.supports)}
          {group(t("astroAgreeOpposes"), claim.opposes)}
          {claim.locked.length ? (
            <View style={{ gap: spacing.xs, marginTop: spacing.md }}>
              <Text variant="label">{t("astroAgreeLocked")}</Text>
              <Group>
                {claim.locked.map((l) => (
                  <Row
                    key={l.ruleId}
                    icon="lock"
                    title={`${l.method[lang]} · ${l.needs === "needs_exact_time" ? t("astroAgreeNeedsExact") : t("astroAgreeNeedsTime")}`}
                  />
                ))}
              </Group>
            </View>
          ) : null}
          <Text variant="muted" style={{ marginTop: spacing.md }}>
            {t("astroAgreeFooter")}
          </Text>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  claimRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  evidence: { paddingHorizontal: 16, paddingVertical: 12, gap: 2 },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: "85%",
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  handle: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, marginBottom: 12 },
});
