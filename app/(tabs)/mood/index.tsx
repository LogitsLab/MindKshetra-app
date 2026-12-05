import React from "react";
import { View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { Page, PageTitle } from "@/components/Page";
import { Chip, ChipWrap, Group, Row } from "@/components/ui";
import { moods } from "@/data/moods";
import { useLanguage } from "@/context/LanguageContext";
import { useTr } from "@/hooks/useYou";
import { moodAccent } from "@/theme/assets";

/**
 * Feelings (design v3, board Feelings): pick what is closest; each feeling
 * opens verses that meet it and one practice for now. Care is one tap away.
 */
export default function FeelingsScreen() {
  const router = useRouter();
  const { lang } = useLanguage();
  const tr = useTr();
  return (
    <Page testID="screen-mood" leading="close" fallback={"/(tabs)/home" as Href} badge>
      <PageTitle
        subtitle={tr(
          "Pick what is closest. We’ll bring verses that meet you there, and one practice for now.",
          "जो सबसे निकट लगे, चुनें। हम वहीं मिलने वाले श्लोक और एक अभ्यास लाएँगे।"
        )}
      >
        {tr("How is your mind?", "मन कैसा है?")}
      </PageTitle>
      <ChipWrap style={{ marginTop: 20 }}>
        {moods.map((m) => (
          <Chip
            key={m.id}
            testID={`mood-${m.id}`}
            label={lang === "hi" ? m.labelHi : m.label}
            dot={moodAccent[m.id]}
            onPress={() => router.push(`/(tabs)/mood/${m.id}` as Href)}
          />
        ))}
      </ChipWrap>
      <View style={{ marginTop: 28 }}>
        <Group>
          <Row
            icon="heart"
            title={tr("Struggling to cope right now?", "अभी संभालना कठिन लग रहा है?")}
            subtitle={tr("Talk to a trained person, free and confidential.", "किसी प्रशिक्षित व्यक्ति से बात करें, निःशुल्क और गोपनीय।")}
            onPress={() => router.push("/care")}
          />
        </Group>
      </View>
    </Page>
  );
}
