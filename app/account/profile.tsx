import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Page } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { MilestoneMark } from "@/components/MilestoneMarks";
import { Field, Group, Note, SectionHeading, Toggle } from "@/components/ui";
import { profileApi } from "@/api/endpoints";
import { supabase } from "@/auth/supabase";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useTr } from "@/hooks/useYou";
import type { MilestoneMotif } from "@/data/milestones";

/**
 * Profile (design v3: Profile). A mark instead of a photo, a name, a handle
 * and one line. Public pages stay paused until the safety checks are in.
 */
const MARKS: { key: MilestoneMotif; en: string; hi: string }[] = [
  { key: "lotus", en: "Lotus", hi: "कमल" },
  { key: "conch", en: "Conch", hi: "शंख" },
  { key: "wheel", en: "Wheel", hi: "चक्र" },
  { key: "diya", en: "Lamp", hi: "दीप" },
  { key: "veena", en: "Veena", hi: "वीणा" },
  { key: "peacock", en: "Peacock feather", hi: "मोरपंख" },
];

const HANDLE = /^[a-z0-9_]{3,24}$/;

export default function ProfileScreen() {
  const router = useRouter();
  const tr = useTr();
  const { colors } = useTheme();
  const { user, isSignedIn, isAnonymous } = useAuth();
  const member = isSignedIn && !isAnonymous;
  const [mark, setMark] = useState<MilestoneMotif>("lotus");
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [bio, setBio] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!member) {
      setLoaded(true);
      return;
    }
    let alive = true;
    profileApi
      .get()
      .then(({ profile }) => {
        if (!alive) return;
        const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
        setName(profile?.display_name ?? (typeof meta.display_name === "string" ? meta.display_name : "") ?? "");
        setHandle(profile?.handle ?? "");
        setBio(profile?.bio ?? "");
        const key = profile?.avatar_key as MilestoneMotif | undefined;
        if (key && MARKS.some((m) => m.key === key)) setMark(key);
      })
      .catch(() => undefined)
      .finally(() => alive && setLoaded(true));
    return () => {
      alive = false;
    };
  }, [member, user?.user_metadata]);

  const cleanHandle = handle.trim().replace(/^@/, "").toLowerCase();
  const handleError =
    cleanHandle && !HANDLE.test(cleanHandle)
      ? tr(
          "3 to 24 letters, numbers or underscores, in English letters.",
          "३ से २४ अक्षर, अंक या अंडरस्कोर, अंग्रेज़ी अक्षरों में।"
        )
      : null;

  async function save() {
    if (!cleanHandle) {
      setError(tr("Choose a handle first.", "पहले एक हैंडल चुनें।"));
      return;
    }
    if (handleError) return;
    setSaving(true);
    setError(null);
    try {
      await profileApi.save({
        handle: cleanHandle,
        displayName: name.trim(),
        bio: bio.trim(),
        avatarKey: mark,
      });
      if (name.trim()) {
        void supabase.auth.updateUser({ data: { display_name: name.trim() } }).catch(() => undefined);
      }
      if (router.canGoBack()) router.back();
      else router.replace("/profile");
    } catch (e) {
      const raw = (e as Error)?.message ?? "";
      setError(
        /taken/i.test(raw)
          ? tr("That handle is taken. Try another.", "वह हैंडल पहले से लिया गया है। कोई और आज़माएँ।")
          : tr("Couldn’t save your profile. Try again.", "प्रोफ़ाइल सहेज नहीं सके। फिर कोशिश करें।")
      );
    } finally {
      setSaving(false);
    }
  }

  if (!member) {
    return (
      <Page testID="screen-profile-edit" title={tr("Profile", "प्रोफ़ाइल")} fallback="/profile">
        <Note>
          {tr(
            "A profile needs an account. Your practice on this phone stays yours either way.",
            "प्रोफ़ाइल के लिए खाता चाहिए। इस फ़ोन पर आपका अभ्यास हर हाल में आपका रहता है।"
          )}
        </Note>
        <Button
          style={{ marginTop: 20 }}
          label={tr("Sign in or create an account", "साइन इन करें या खाता बनाएँ")}
          onPress={() => router.push("/sign-in")}
        />
      </Page>
    );
  }

  return (
    <Page
      testID="screen-profile-edit"
      title={tr("Profile", "प्रोफ़ाइल")}
      fallback="/profile"
      keyboard
      footer={
        <Button
          testID="profile-save"
          label={tr("Save profile", "प्रोफ़ाइल सहेजें")}
          loading={saving}
          disabled={!loaded || Boolean(handleError)}
          onPress={() => void save()}
        />
      }
    >
      <SectionHeading title={tr("Choose a mark", "एक चिह्न चुनें")} />
      <View style={styles.marks} accessibilityRole="radiogroup" accessibilityLabel={tr("Avatar", "अवतार")}>
        {MARKS.map((m) => {
          const on = m.key === mark;
          return (
            <Pressable
              key={m.key}
              testID={`profile-mark-${m.key}`}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={tr(m.en, m.hi)}
              onPress={() => setMark(m.key)}
              style={[
                styles.mark,
                {
                  backgroundColor: on ? colors.brassTint : colors.field,
                  borderColor: on ? colors.brass : colors.line,
                },
              ]}
            >
              <MilestoneMark motif={m.key} size={30} color={on ? colors.brassSoft : colors.textSoft} />
            </Pressable>
          );
        })}
      </View>
      <Text variant="muted" style={{ marginTop: 10 }}>
        {tr(
          "Lotus, conch, wheel, lamp, veena, feather. No photos needed.",
          "कमल, शंख, चक्र, दीप, वीणा, मोरपंख। फ़ोटो की ज़रूरत नहीं।"
        )}
      </Text>

      <View style={styles.fields}>
        <Field testID="profile-name" label={tr("Name", "नाम")} value={name} onChangeText={setName} maxLength={60} />
        <Field
          testID="profile-handle"
          label={tr("Handle", "हैंडल")}
          value={handle ? `@${handle.replace(/^@/, "")}` : ""}
          onChangeText={(v) => setHandle(v.replace(/^@/, ""))}
          placeholder="@"
          autoCapitalize="none"
          autoCorrect={false}
          error={handleError}
          maxLength={25}
        />
        <Field
          testID="profile-bio"
          label={tr("A line about you", "आपके बारे में एक पंक्ति")}
          value={bio}
          onChangeText={setBio}
          placeholder={tr("Learning to sit with what is.", "जो है, उसके साथ बैठना सीखना।")}
          maxLength={160}
        />
      </View>

      <Group style={{ marginTop: 24 }}>
        <View style={styles.toggleRow}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="body">{tr("Public profile page", "सार्वजनिक प्रोफ़ाइल पेज")}</Text>
            <Text variant="muted">{tr("Paused for everyone for now", "अभी सबके लिए रुका हुआ")}</Text>
          </View>
          <Toggle value={false} onValueChange={() => undefined} disabled label={tr("Public profile page", "सार्वजनिक प्रोफ़ाइल पेज")} />
        </View>
      </Group>
      <Note icon="shield">
        {tr(
          "Public pages and sharing open only after our safety checks are in place. Until then your profile is private.",
          "सार्वजनिक पेज और साझा करना हमारी सुरक्षा जाँच पूरी होने के बाद ही खुलेंगे। तब तक आपकी प्रोफ़ाइल निजी है।"
        )}
      </Note>
      {error ? (
        <Text variant="soft" color={colors.danger} style={{ marginTop: 12 }} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  marks: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 4 },
  mark: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  fields: { marginTop: 20, gap: 14 },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
});
