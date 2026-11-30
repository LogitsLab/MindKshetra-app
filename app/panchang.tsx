import React from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Screen } from "@/components/Screen";
import { Text } from "@/components/Text";
import { Panel } from "@/components/Panel";
import { PageHero } from "@/components/PageHero";
import { Rise } from "@/components/Rise";
import { ScreenHeader } from "@/components/ScreenHeader";
import { EmptyState } from "@/components/SlokaCard";
import { SpeakButton } from "@/components/SpeakButton";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { usePanchang } from "@/hooks/usePanchang";
import { usePanchangCity } from "@/hooks/usePanchangCity";
import { Icon } from "@/components/Icon";
import { useVotd } from "@/hooks/useVotd";
import { loreForPanchang, pickBlurb } from "@/data/panchangLore";
import { images } from "@/theme/assets";
import { spacing } from "@/theme/tokens";

/**
 * "2026-07-31T18:42:10+05:30" → "18:42" — same rule as the web's PanchangView.
 *
 * The panchang is computed for New Delhi and the API's ISO strings already
 * carry IST wall time before the offset, so the clock is read straight off the
 * string. `new Date(iso).toLocaleTimeString()` would convert to the device
 * zone and show a London user sunrise at 01:27.
 */
function formatTime(iso: string | null): string | null {
  const m = iso?.match(/T(\d{2}):(\d{2})/);
  return m ? `${m[1]}:${m[2]}` : null;
}

function formatDay(day: string, locale: string): string {
  const d = new Date(`${day}T12:00:00`);
  if (Number.isNaN(d.getTime())) return day;
  return d.toLocaleDateString(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function Row({
  label,
  value,
  sub,
  last,
}: {
  label: string;
  value: string;
  sub?: string | null;
  last?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.row,
        {
          borderBottomColor: colors.hairline,
          borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth * 2,
        },
      ]}
    >
      <Text variant="muted" style={styles.rowLabel}>
        {label}
      </Text>
      <View style={styles.rowValue}>
        <Text variant="body" style={{ textAlign: "right" }}>
          {value}
        </Text>
        {sub ? (
          <Text variant="muted" style={{ textAlign: "right", marginTop: 2 }}>
            {sub}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export default function PanchangScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { t, lang } = useLanguage();
  const { city: panchangCity, isDefault } = usePanchangCity();
  const { panchang, loading, error, reload } = usePanchang();
  const { votd } = useVotd();
  const locale = lang === "hi" ? "hi-IN" : "en-IN";

  // The Devanagari serif and the untracked eyebrow now live in PageHero,
  // which owns this header (docs/design/VISUAL_SYSTEM.md).

  if (loading) {
    return (
      <Screen atmosphere="soft" padded>
        <ScreenHeader showBack showBrand={false} backFallback="/(tabs)/home" />
        <ActivityIndicator color={colors.brass} style={{ marginTop: spacing.xl }} />
      </Screen>
    );
  }

  if (error || !panchang) {
    return (
      <Screen padded>
        <ScreenHeader showBack showBrand={false} backFallback="/(tabs)/home" />
        <EmptyState
          title={t("panchangUnavailable")}
          body={t("panchangUnavailableBody")}
          actionLabel={t("retry")}
          onAction={reload}
        />
      </Screen>
    );
  }

  const until = (time: string | null) =>
    time ? t("panchangUntil").replace("{time}", time) : null;
  const tithiUntil = until(formatTime(panchang.tithiEndsAt));
  const nakUntil = until(formatTime(panchang.nakshatraEndsAt));
  const sunrise = formatTime(panchang.sunrise);
  const sunset = formatTime(panchang.sunset);

  const nakSub = [`${t("panchangPada")} ${panchang.pada}`, nakUntil]
    .filter(Boolean)
    .join(" · ");
  const lore = loreForPanchang(panchang);
  const festival = panchang.festivals?.[0];
  const festivalStory =
    festival && (lang === "hi" ? festival.storyHi : festival.storyEn);

  return (
    <Screen atmosphere="soft" padded={false} edges={["left", "right"]} testID="screen-panchang">
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: spacing.md, paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        <Rise>
          <PageHero
            fullBleed
            backFallback="/(tabs)/home"
            image={images.pathPanchangRing}
            eyebrow={t("panchangTitle")}
            title={formatDay(panchang.date, locale)}
            intro={panchang.vaar}
          />
          <Pressable
            testID="panchang-change-city"
            accessibilityRole="link"
            onPress={() => router.push("/panchang-city")}
            style={{ marginTop: spacing.sm, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8 }}
          >
            <Icon name="pin" size={16} color={colors.tealGlow} />
            <Text variant="muted" style={{ flexShrink: 1 }}>
              {lang === "hi" ? panchangCity.nameHi ?? panchangCity.name : panchangCity.name}
              {isDefault
                ? lang === "hi"
                  ? " · डिफ़ॉल्ट आकाश"
                  : " · the default sky"
                : ""}
              {" · "}
            </Text>
            <Text variant="link">{lang === "hi" ? "बदलें" : "Change"}</Text>
          </Pressable>
        </Rise>

        {panchang.isEkadashi ? (
          <Panel style={{ marginTop: spacing.lg }}>
            <Text variant="soft" color={colors.brassSoft}>
              {t("panchangEkadashi").replace("{tithi}", panchang.tithi)}
            </Text>
          </Panel>
        ) : null}

        <Panel style={{ marginTop: spacing.lg }}>
          <Text variant="eyebrow" color={colors.brassSoft}>
            {t("panchangWhyTitle")}
          </Text>
          {festival ? (
            <>
              <Text variant="title" style={{ marginTop: spacing.sm }}>
                {lang === "hi" ? festival.labelHi : festival.labelEn}
              </Text>
              {festivalStory ? (
                <Text variant="muted" style={{ marginTop: spacing.sm }}>
                  {festivalStory}
                </Text>
              ) : null}
            </>
          ) : null}
          {lore.special ? (
            <Text variant="muted" style={{ marginTop: spacing.sm }}>
              {pickBlurb(lore.special, lang)}
            </Text>
          ) : null}
          {lore.tithi ? (
            <Text variant="muted" style={{ marginTop: spacing.sm }}>
              {pickBlurb(lore.tithi, lang)}
            </Text>
          ) : null}
          {lore.nakshatra ? (
            <Text variant="muted" style={{ marginTop: spacing.sm }}>
              {pickBlurb(lore.nakshatra, lang)}
            </Text>
          ) : null}
          {lore.vaar ? (
            <Text variant="muted" style={{ marginTop: spacing.sm }}>
              {pickBlurb(lore.vaar, lang)}
            </Text>
          ) : null}
        </Panel>

        {votd ? (
          <Panel style={{ marginTop: spacing.lg }}>
            <Text variant="eyebrow" color={colors.brassSoft}>
              {t("panchangVotdTitle")}
            </Text>
            <Text variant="title" style={{ marginTop: spacing.sm }}>
              {votd.chapter}.{votd.verse_number}
            </Text>
            <Text
              variant="sanskrit"
              style={{ marginTop: spacing.sm, fontSize: 18, lineHeight: 28 }}
            >
              {votd.sanskrit_devanagari}
            </Text>
            <Text variant="muted" style={{ marginTop: spacing.sm }}>
              {lang === "hi"
                ? votd.hindi_translation
                : votd.english_translation}
            </Text>
            <View
              style={{
                marginTop: spacing.md,
                flexDirection: "row",
                flexWrap: "wrap",
                alignItems: "center",
                gap: spacing.md,
              }}
            >
              <SpeakButton
                listenLabel={t("verseListen")}
                stopLabel={t("verseStop")}
                chapter={votd.chapter}
                verseNumber={votd.verse_number}
              />
              <Pressable
                onPress={() => router.push(`/sloka/${votd.id}`)}
                hitSlop={10}
                style={{ minHeight: 40, justifyContent: "center" }}
              >
                <Text color={colors.brassSoft}>{t("homeFeaturedDetail")} →</Text>
              </Pressable>
            </View>
          </Panel>
        ) : null}

        <Panel style={{ marginTop: spacing.lg }} padded={false}>
          <View style={{ paddingHorizontal: spacing.md }}>
            <Row label={t("astroTithi")} value={panchang.tithi} sub={tithiUntil} />
            <Row
              label={t("astroNakshatra")}
              value={panchang.nakshatra}
              sub={nakSub || null}
            />
            <Row label={t("astroYoga")} value={panchang.yoga} />
            <Row label={t("astroKarana")} value={panchang.karana} />
            <Row
              label={t("panchangSun")}
              value={`${sunrise ?? "—"} · ${sunset ?? "—"}`}
              last
            />
          </View>
        </Panel>

        <Text variant="muted" style={{ marginTop: spacing.lg }}>
          {t("panchangFootnote")}
        </Text>
        <Pressable
          onPress={() => router.push("/panchang-calendar")}
          style={{ marginTop: spacing.md }}
        >
          <Text color={colors.brassSoft}>{t("panchangCalendarLink")} →</Text>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  rowLabel: {
    paddingTop: 2,
  },
  rowValue: {
    flex: 1,
    alignItems: "flex-end",
  },
});
