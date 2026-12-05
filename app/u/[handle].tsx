import React, { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Page } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { MilestoneMark } from "@/components/MilestoneMarks";
import { Note, Skeleton } from "@/components/ui";
import { profileApi } from "@/api/endpoints";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useTr } from "@/hooks/useYou";
import { monthName } from "@/utils/dates";
import type { MilestoneMotif } from "@/data/milestones";

/**
 * A member's page from a shared link (design v3: SanghaStates — a member,
 * not found). Only a name, handle, short bio and the month someone joined
 * are ever public. Reporting stays off until the safety spine is in place.
 */
type PublicProfile = {
  handle: string;
  display_name: string | null;
  bio: string | null;
  avatar_key?: string | null;
  created_at?: string;
};

const MARKS: MilestoneMotif[] = ["lotus", "conch", "wheel", "diya", "veena", "peacock"];

export default function MemberScreen() {
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const router = useRouter();
  const tr = useTr();
  const { lang } = useLanguage();
  const { colors } = useTheme();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const clean = typeof handle === "string" ? handle.replace(/^@/, "").toLowerCase() : "";

  useEffect(() => {
    if (!clean) {
      setMissing(true);
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    profileApi
      .byHandle(clean)
      .then((res) => alive && setProfile(res.profile))
      .catch(() => alive && setMissing(true))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [clean]);

  if (loading) {
    return (
      <Page testID="screen-member" fallback="/community">
        <Skeleton lines={4} style={{ marginTop: 24 }} />
      </Page>
    );
  }

  if (missing || !profile) {
    return (
      <Page testID="screen-member-missing" fallback="/community">
        <Text variant="display" accessibilityRole="header" style={{ marginTop: 24 }}>
          {tr(`No one goes by @${clean}`, `@${clean} नाम से कोई नहीं है`)}
        </Text>
        <Text variant="soft" style={{ marginTop: 10 }}>
          {tr(
            "Check the spelling. Profiles that were turned off or deleted don’t show.",
            "वर्तनी जाँचें। बंद या हटाई गई प्रोफ़ाइल नहीं दिखतीं।"
          )}
        </Text>
        <Button
          variant="secondary"
          style={{ marginTop: 24 }}
          label={tr("Back to Sit together", "साथ बैठें पर लौटें")}
          onPress={() => router.replace("/community")}
        />
      </Page>
    );
  }

  const mark = MARKS.includes(profile.avatar_key as MilestoneMotif) ? (profile.avatar_key as MilestoneMotif) : null;
  const since = profile.created_at ? monthName(new Date(profile.created_at), lang, true) : "";
  const name = profile.display_name || `@${profile.handle}`;

  return (
    <Page testID="screen-member" fallback="/community">
      <View style={styles.head}>
        <View style={[styles.avatar, { backgroundColor: colors.brassTint, borderColor: colors.brassOutline }]}>
          {mark ? (
            <MilestoneMark motif={mark} size={40} color={colors.brassSoft} />
          ) : (
            <Text variant="display" color={colors.brassSoft}>
              {name.slice(0, 1).toUpperCase()}
            </Text>
          )}
        </View>
        <Text variant="display" accessibilityRole="header" style={{ textAlign: "center" }}>
          {name}
        </Text>
        <Text variant="soft">@{profile.handle}</Text>
        {since ? (
          <Text variant="muted">{tr(`Practising since ${since}`, `${since} से अभ्यास`)}</Text>
        ) : null}
      </View>
      {profile.bio ? (
        <Text variant="body" style={{ marginTop: 20, textAlign: "center" }}>
          {profile.bio}
        </Text>
      ) : null}
      <Note icon="shield" style={{ marginTop: 24 }}>
        {tr(
          "Only a name, handle, short bio and the month someone joined are ever public. No activity, counts or followers.",
          "केवल नाम, हैंडल, छोटा परिचय और जुड़ने का महीना ही कभी सार्वजनिक होता है। कोई गतिविधि, गिनती या फ़ॉलोअर नहीं।"
        )}
      </Note>
    </Page>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: "center", gap: 6, marginTop: 24 },
  avatar: { width: 88, height: 88, borderRadius: 44, borderWidth: 1, alignItems: "center", justifyContent: "center", marginBottom: 8 },
});
