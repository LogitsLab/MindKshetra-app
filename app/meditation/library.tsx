import React from "react";
import { useRouter } from "expo-router";
import { Page, PageTitle } from "@/components/Page";
import { Group, Note, Row, SectionHeading } from "@/components/ui";
import { useNum, useTr } from "@/hooks/useYou";
import { dailySitsCatalog } from "@/data/meditation";
import { sleepTracks } from "@/data/meditationAudio";

/**
 * One-off sits and sounds (design v3: Sits). Short sits outside the course,
 * always open, and a small library of openly licensed recordings.
 */
export default function SitsScreen() {
  const router = useRouter();
  const tr = useTr();
  const num = useNum();
  return (
    <Page testID="screen-sits" fallback="/(tabs)/practise" badge>
      <PageTitle
        subtitle={tr(
          "Short sits outside the unlock path. Always available — for days you already finished the course, or when you only want five quiet minutes.",
          "अनलॉक श्रृंखला के बाहर छोटी बैठकें। सदैव उपलब्ध — पाठ्यक्रम पूरा होने के बाद, या जब केवल पाँच शांत मिनट चाहें।"
        )}
      >
        {tr("One-off sits", "एक-बार बैठकें")}
      </PageTitle>
      <Group style={{ marginTop: 18 }}>
        {dailySitsCatalog.sessions.map((s) => (
          <Row
            key={s.id}
            icon="sit"
            title={tr(s.title_en, s.title_hi)}
            value={tr(`${s.duration_minutes} min`, `${num(s.duration_minutes)} मिनट`)}
            testID={`sits-${s.id}`}
            onPress={() => router.push(`/meditation/daily/${s.id}`)}
          />
        ))}
      </Group>
      <SectionHeading title={tr("Sound library", "ध्वनि संग्रह")} />
      <Group>
        {sleepTracks().map((t) => (
          <Row
            key={t.id}
            icon="headphones"
            title={tr(t.title_en, t.title_hi)}
            subtitle={tr(`Ambient · ${Math.round(t.durationSec / 60)} min`, `पृष्ठ ध्वनि · ${num(Math.round(t.durationSec / 60))} मिनट`)}
            testID={`sound-${t.id}`}
            onPress={() => router.push(`/meditation/library/${t.id}`)}
          />
        ))}
      </Group>
      <Note>
        {tr("Free, openly licensed recordings (CC0), credited on each track.", "निःशुल्क, खुले लाइसेंस (CC0) वाली रिकॉर्डिंग, हर ट्रैक पर श्रेय सहित।")}
      </Note>
    </Page>
  );
}
