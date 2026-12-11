import React from "react";
import { useRouter } from "expo-router";
import { Page, PageTitle } from "@/components/Page";
import { Group, Row, SectionHeading } from "@/components/ui";
import { useMeditationProgress } from "@/hooks/useMeditationProgress";
import { useJourneyRuns } from "@/hooks/useJourneyRun";
import { useNum, useTr } from "@/hooks/useYou";
import { PRACTICE_PATHS } from "@/data/paths";
import { journeyArt } from "@/data/journeyArt";
import { sittingProgram } from "@/data/meditation";

/**
 * Journeys (design v3: Paths). In progress first, then the seven-day paths,
 * then the long study arc.
 */
export default function JourneysScreen() {
  const router = useRouter();
  const tr = useTr();
  const num = useNum();
  const runs = useJourneyRuns(PRACTICE_PATHS);
  const course = useMeditationProgress();

  const active = PRACTICE_PATHS.filter((p) => runs[p.id] && runs[p.id].completedCount < p.days_count);
  const courseActive = course.completedDays.length > 0 && course.completedDays.length < sittingProgram.days_count;
  const weeks = PRACTICE_PATHS.filter((p) => p.days_count === 7 && !active.includes(p));
  const study = PRACTICE_PATHS.filter((p) => p.days_count !== 7 && !active.includes(p));

  const line = (id: string, days: number) =>
    runs[id]?.completedCount >= days
      ? tr("Complete · walk it again any time", "पूर्ण · कभी भी फिर चलें")
      : days === 7
        ? tr("7 days · 5–10 min a day", "७ दिन · रोज़ ५–१० मिनट")
        : tr(`${days} days · the Gita’s arc, one passage a day`, `${num(days)} दिन · गीता का क्रम, रोज़ एक अंश`);

  return (
    <Page testID="screen-paths" fallback="/(tabs)/practise" badge>
      <PageTitle
        subtitle={tr(
          "One verse, one short practice and one honest line a day. Not a cure; a practice.",
          "रोज़ एक श्लोक, एक छोटा अभ्यास और एक सच्ची पंक्ति। इलाज नहीं; अभ्यास।"
        )}
      >
        {tr("Journeys", "यात्राएँ")}
      </PageTitle>

      {active.length || courseActive ? (
        <>
          <SectionHeading title={tr("In progress", "चल रही हैं")} />
          <Group>
            {active.map((p) => (
              <Row
                key={p.id}
                thumb={journeyArt(p.id)}
                title={tr(p.title_en, p.title_hi)}
                subtitle={tr(`Day ${runs[p.id].currentDay} of ${p.days_count}`, `दिन ${num(runs[p.id].currentDay)} / ${num(p.days_count)}`)}
                testID={`paths-active-${p.id}`}
                onPress={() => router.push(`/paths/${p.id}`)}
              />
            ))}
            {courseActive ? (
              <Row
                thumb={journeyArt("sitting-course")}
                title={tr("Forty-five days of sitting", "बैठने के पैंतालीस दिन")}
                subtitle={tr(`Day ${course.currentDay} of 45`, `दिन ${num(course.currentDay)} / ४५`)}
                onPress={() => router.push("/meditation")}
              />
            ) : null}
          </Group>
        </>
      ) : null}

      {weeks.length ? (
        <>
          <SectionHeading title={tr("Seven-day paths", "सात-दिवसीय मार्ग")} />
          <Group>
            {weeks.map((p) => (
              <Row
                key={p.id}
                thumb={journeyArt(p.id)}
                title={tr(p.title_en, p.title_hi)}
                subtitle={line(p.id, p.days_count)}
                testID={`paths-${p.id}`}
                onPress={() => router.push(`/paths/${p.id}`)}
              />
            ))}
          </Group>
        </>
      ) : null}

      {study.length ? (
        <>
          <SectionHeading title={tr("Study", "अध्ययन")} />
          <Group>
            {study.map((p) => (
              <Row
                key={p.id}
                thumb={journeyArt(p.id)}
                title={tr(p.title_en, p.title_hi)}
                subtitle={line(p.id, p.days_count)}
                testID={`paths-${p.id}`}
                onPress={() => router.push(`/paths/${p.id}`)}
              />
            ))}
          </Group>
        </>
      ) : null}
    </Page>
  );
}
