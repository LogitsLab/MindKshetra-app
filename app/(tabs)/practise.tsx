import React from "react";
import { type ImageSourcePropType } from "react-native";
import { useRouter } from "expo-router";
import { TabPage } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Group, PaintingCard, Row, SectionHeading, Tile, TileGrid } from "@/components/ui";
import { PracticeSwitch } from "@/components/PracticeSwitch";
import { useTheme } from "@/context/ThemeContext";
import { useMeditationProgress } from "@/hooks/useMeditationProgress";
import { useJourneyRuns } from "@/hooks/useJourneyRun";
import { useNum, useTr } from "@/hooks/useYou";
import { dailySitsCatalog, getSittingDay, sittingProgram } from "@/data/meditation";
import { PRACTICE_PATHS } from "@/data/paths";
import { journeyArt } from "@/data/journeyArt";
import { images } from "@/theme/assets";

/**
 * Practice (design v3: Practice). Sit, breathe, chant, rest: the course, the
 * four tools, journeys in progress, one-off sits and the weekly sit together.
 */
export default function PracticeTab() {
  const router = useRouter();
  const tr = useTr();
  const num = useNum();
  const { colors } = useTheme();
  const course = useMeditationProgress();
  const runs = useJourneyRuns(PRACTICE_PATHS);
  const day = Math.min(course.currentDay || 1, sittingProgram.days_count);
  const session = getSittingDay(day);
  const courseDone = course.completedDays.length >= sittingProgram.days_count;
  const inProgress = PRACTICE_PATHS.filter((p) => runs[p.id] && runs[p.id].completedCount < p.days_count).slice(0, 2);
  const sits = dailySitsCatalog.sessions.slice(0, 3);

  return (
    <TabPage testID="screen-practise" title={tr("Practice", "अभ्यास")} subtitle={tr("Sit, breathe, chant, rest", "बैठें, साँस लें, जप करें, विश्राम करें")}>
      <PracticeSwitch />

      {session ? (
        <PaintingCard
          image={images.pathMeditation}
          height={360}
          focus={[0.3, 0.6]}
          style={{ marginTop: 20 }}
          testID="practice-course"
          accessibilityLabel={tr("Continue your course", "अपना पाठ्यक्रम जारी रखें")}
          onPress={() => router.push("/meditation")}
        >
          <Text variant="label" color={colors.onPaintingBrass}>
            {courseDone
              ? tr("Forty-five days of sitting · complete", "बैठने के पैंतालीस दिन · पूर्ण")
              : course.completedDays.length > 0
                ? tr(`Continue your course · Day ${day} of 45`, `अपना पाठ्यक्रम जारी रखें · दिन ${num(day)} / ${num(45)}`)
                : tr("Forty-five days of sitting · Day 1", "बैठने के पैंतालीस दिन · दिन १")}
          </Text>
          <Text variant="title" color={colors.onMedia} style={{ marginTop: 4 }}>
            {tr(session.title_en, session.title_hi)}
          </Text>
          <Text variant="muted" color={colors.onMediaMuted} style={{ marginTop: 2 }}>
            {tr(
              `${session.duration_minutes} min · guidance, then silence`,
              `${num(session.duration_minutes)} मिनट · मार्गदर्शन, फिर मौन`
            )}
          </Text>
          <Button
            testID="practice-begin-day"
            style={{ marginTop: 16 }}
            label={courseDone ? tr("Sit again", "फिर बैठें") : tr(`Begin Day ${day}`, `दिन ${num(day)} शुरू करें`)}
            onPress={() => router.push(`/meditation/${day}`)}
          />
        </PaintingCard>
      ) : null}

      {/* Learning to sit is a library of long talks, not a view of today's
          practice, so it is a screen you go to. It used to sit at the foot of
          the 45-day Course screen, where nobody would find it. */}
      <Group style={{ marginTop: 16 }}>
        <Row
          icon="lotus"
          title={tr("Learn meditation from Guruji Om Swami", "गुरुजी ओम स्वामी से ध्यान सीखें")}
          subtitle={tr("Eleven talks, in order", "ग्यारह वार्ताएँ, क्रम में")}
          testID="practice-learn"
          onPress={() => router.push("/meditation/learn")}
        />
      </Group>

      <SectionHeading title={tr("Other ways", "अन्य तरीके")} />
      <TileGrid columns={3}>
        <Tile
          icon="timer"
          title={tr("Silent sit", "मौन बैठक")}
          subtitle={tr("A timer and a bell", "टाइमर और घंटी")}
          testID="practice-timer"
          onPress={() => router.push("/meditation/silent")}
        />
        <Tile
          icon="wind"
          title={tr("Breathe", "श्वास")}
          subtitle={tr("Box, calm or even", "बॉक्स, शांत या सम")}
          testID="practice-breathe"
          onPress={() => router.push("/pranayama")}
        />
        <Tile
          icon="sleep"
          title={tr("Sleep", "नींद")}
          subtitle={tr("Seven evenings", "सात संध्याएँ")}
          testID="practice-sleep"
          onPress={() => router.push("/meditation/sleep/1")}
        />
      </TileGrid>

      <SectionHeading title={tr("Your journeys", "आपकी यात्राएँ")} action={tr("All", "सब")} onAction={() => router.push("/paths")} />
      <TileGrid columns={2}>
        <JourneyCard
          testID="home-practice-sadhana"
          image={journeyArt("sadhana")}
          meta={tr("Today · check in, a verse, a sit, a line", "आज · मन, श्लोक, बैठक, एक पंक्ति")}
          title={tr("Today’s practice", "आज का अभ्यास")}
          onPress={() => router.push("/sadhana")}
        />
        {inProgress.map((p) => (
          <JourneyCard
            key={p.id}
            testID={`practice-journey-${p.id}`}
            image={journeyArt(p.id)}
            meta={tr(
              `Day ${runs[p.id].currentDay} of ${p.days_count}`,
              `दिन ${num(runs[p.id].currentDay)} / ${num(p.days_count)}`
            )}
            title={tr(p.title_en, p.title_hi)}
            onPress={() => router.push(`/paths/${p.id}`)}
          />
        ))}
      </TileGrid>

      <SectionHeading title={tr("One-off sits", "एक-बार बैठकें")} action={tr("All", "सब")} onAction={() => router.push("/meditation/library")} />
      <Group>
        {sits.map((s) => (
          <Row
            key={s.id}
            icon="sit"
            title={tr(s.title_en, s.title_hi)}
            value={tr(`${s.duration_minutes} min`, `${num(s.duration_minutes)} मि`)}
            testID={`practice-sit-${s.id}`}
            onPress={() => router.push(`/meditation/daily/${s.id}`)}
          />
        ))}
      </Group>

      <SectionHeading title={tr("Together", "साथ में")} />
      <PaintingCard
        image={images.pathCommunity}
        height={250}
        focus={[0.5, 0.6]}
        testID="practice-sangha"
        accessibilityLabel={tr("Sit together", "साथ बैठें")}
        onPress={() => router.push("/community")}
      >
        <Text variant="label" color={colors.onPaintingBrass}>
          {tr("Every Sunday · 19:00", "हर रविवार · १९:००")}
        </Text>
        <Text variant="title" color={colors.onMedia} style={{ marginTop: 4 }}>
          {tr("Sit together", "साथ बैठें")}
        </Text>
        <Text variant="soft" color={colors.onMediaMuted} style={{ marginTop: 6 }}>
          {tr(
            "A live sit under one sky. Join the channel, sit, mark that you came.",
            "एक आकाश के नीचे साथ बैठक। चैनल से जुड़ें, बैठें, अपनी उपस्थिति दर्ज करें।"
          )}
        </Text>
        <Text variant="link" color={colors.onPaintingBrass} style={{ marginTop: 10 }}>
          {tr("See this week’s sit", "इस सप्ताह की बैठक देखें")}
        </Text>
      </PaintingCard>
    </TabPage>
  );
}

function JourneyCard({
  image,
  meta,
  title,
  onPress,
  testID,
}: {
  image: ImageSourcePropType;
  meta: string;
  title: string;
  onPress: () => void;
  testID?: string;
}) {
  const { colors } = useTheme();
  // The design's journey cards: a painting, two to a row, words at the foot.
  return (
    <PaintingCard
      image={image}
      height={196}
      radius={20}
      padding={16}
      focus={[0.7, 0.6]}
      stretch
      testID={testID}
      accessibilityLabel={`${meta}. ${title}`}
      onPress={onPress}
    >
      <Text variant="label" color={colors.onPaintingBrass} numberOfLines={3}>
        {meta}
      </Text>
      <Text variant="section" color={colors.onMedia} numberOfLines={3} style={{ marginTop: 4 }}>
        {title}
      </Text>
    </PaintingCard>
  );
}
