import React from "react";
import { Page } from "@/components/Page";
import { MeditationCourse } from "@/components/MeditationCourse";
import { PracticeSwitch } from "@/components/PracticeSwitch";
import { useTr } from "@/hooks/useYou";

/**
 * The eleven Om Swami talks, on their own. They used to sit at the foot of
 * the 45-day Course screen, below forty-five collapsed day rows, which is
 * effectively nowhere. A library deserves its own address.
 */
export default function MeditationLearnScreen() {
  const tr = useTr();
  return (
    <Page
      testID="screen-meditation-learn"
      title={tr("Learn", "सीखें")}
      fallback="/(tabs)/practise"
    >
      <PracticeSwitch />
      <MeditationCourse />
    </Page>
  );
}
