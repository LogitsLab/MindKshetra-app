import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Page, PageTitle } from "@/components/Page";
import { Text } from "@/components/Text";
import { MilestoneMark } from "@/components/MilestoneMarks";
import { loadMilestoneState, type MilestoneState } from "@/components/PracticeMarks";
import { EmptyState, Note, SectionHeading, Skeleton } from "@/components/ui";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useFocusRefresh } from "@/hooks/useFocusRefresh";
import { useTr } from "@/hooks/useYou";
import type { Milestone } from "@/data/milestones";

/**
 * Every quiet mark (design v3: SMilestone, "See all marks"). Private, with no
 * points and no leaderboards; the next one is named, never chased.
 */
export default function MarksScreen() {
  const tr = useTr();
  const { lang } = useLanguage();
  const [state, setState] = useState<MilestoneState | null>(null);

  useFocusRefresh("marks", async (alive) => {
    const next = await loadMilestoneState();
    if (alive()) setState(next);
  });

  const L = lang === "hi" ? "hi" : "en";

  return (
    <Page testID="screen-marks" fallback="/account/progress">
      <PageTitle subtitle={tr("Marks are private. No points, no leaderboards.", "चिह्न निजी हैं। न अंक, न सूची।")}>
        {tr("Quiet marks", "शांत चिह्न")}
      </PageTitle>
      {!state ? (
        <Skeleton lines={4} style={{ marginTop: 20 }} />
      ) : state.milestones.length === 0 ? (
        <EmptyState
          icon="lotus"
          title={tr("No marks yet", "अभी कोई चिह्न नहीं")}
          body={tr(
            "The first comes with two days of practice, one after the other.",
            "पहला चिह्न लगातार दो दिन के अभ्यास के साथ आता है।"
          )}
        />
      ) : (
        <View style={{ marginTop: 16, gap: 10 }}>
          {[...state.milestones].reverse().map((m) => (
            <MarkRow key={m.key} mark={m} lang={L} />
          ))}
        </View>
      )}
      {state?.next ? (
        <>
          <SectionHeading title={tr("Next", "अगला")} />
          <MarkRow mark={state.next} lang={L} dim />
        </>
      ) : null}
      <Note center style={{ marginTop: 20 }}>
        {tr(
          "A missed day never takes a mark away, and nobody else sees them.",
          "छूटा दिन कोई चिह्न नहीं छीनता, और इन्हें कोई और नहीं देखता।"
        )}
      </Note>
    </Page>
  );
}

function MarkRow({ mark, lang, dim }: { mark: Milestone; lang: "en" | "hi"; dim?: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.row,
        {
          backgroundColor: dim ? "transparent" : colors.surface,
          borderColor: dim ? colors.line : colors.brassOutline,
          opacity: dim ? 0.75 : 1,
        },
      ]}
    >
      <View style={[styles.mark, { backgroundColor: colors.brassTint }]}>
        <MilestoneMark motif={mark.motif} size={30} color={colors.brassSoft} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="body">{mark[lang].name}</Text>
        <Text variant="muted">{mark[lang].line}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
  },
  mark: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
});
