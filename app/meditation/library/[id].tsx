import React, { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { OpenSit } from "@/components/OpenSit";
import { Page } from "@/components/Page";
import { Text } from "@/components/Text";
import { Chip, ChipWrap, EmptyState, Note, TextLink } from "@/components/ui";
import { useNum, useTr } from "@/hooks/useYou";
import { sleepAudioUrl, sleepTrackById } from "@/data/meditationAudio";

/** A recording from the sound library, for as long as you choose. */
const CHOICES = [15, 30, 45, "full"] as const;

export default function SoundScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const tr = useTr();
  const num = useNum();
  const track = typeof id === "string" ? sleepTrackById(id) : undefined;
  const [choice, setChoice] = useState<(typeof CHOICES)[number]>(15);

  if (!track) {
    return (
      <Page testID="screen-sound" fallback="/meditation/library">
        <EmptyState
          icon="headphones"
          title={tr("This sound isn’t here", "यह ध्वनि यहाँ नहीं है")}
          body={tr("It may have moved. The library has the rest.", "शायद यह हट गई है। बाकी संग्रह में हैं।")}
        >
          <TextLink label={tr("Sound library", "ध्वनि संग्रह")} onPress={() => router.replace("/meditation/library")} />
        </EmptyState>
      </Page>
    );
  }

  const full = Math.round(track.durationSec / 60);
  const seconds = choice === "full" ? track.durationSec : Math.min(choice * 60, track.durationSec);

  return (
    <OpenSit
      testID="screen-sound"
      title={tr(track.title_en, track.title_hi)}
      sessionId={`sleep-bed-${track.id}-${choice}`}
      seconds={seconds}
      streamUrl={sleepAudioUrl(track.src)}
      fadeOut
      skipMoodIfUntouched
      doneHref="/meditation/library"
      before={
        <>
          <Text variant="section" style={{ marginTop: 20 }}>
            {tr("Length", "अवधि")}
          </Text>
          <ChipWrap style={{ marginTop: 10 }}>
            {CHOICES.filter((c) => c === "full" || c * 60 < track.durationSec).map((c) => (
              <Chip
                key={String(c)}
                label={c === "full" ? tr(`Whole track · ${full} min`, `पूरा ट्रैक · ${num(full)} मिनट`) : tr(`${c} min`, `${num(c)} मिनट`)}
                selected={choice === c}
                onPress={() => setChoice(c)}
              />
            ))}
          </ChipWrap>
          <Note>
            {tr("Plays with the screen locked and fades out at the end.", "स्क्रीन लॉक होने पर भी चलता है और अंत में धीरे से थमता है।")}
          </Note>
          <Text variant="muted" style={{ marginTop: 12 }}>
            {track.credit} · {track.license}
          </Text>
        </>
      }
    />
  );
}
