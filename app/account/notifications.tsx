import React, { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Page, PageTitle } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Sheet } from "@/components/Sheet";
import { Banner, Chip, ChipWrap, Group, Note, SectionHeading, TextLink, Toggle } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useTheme } from "@/context/ThemeContext";
import { useNotifications } from "@/hooks/useNotifications";
import { useTr } from "@/hooks/useYou";
import { hourLabel } from "@/utils/dates";

/**
 * Notifications (design v3: Notifications — allowed, and blocked in the
 * phone's settings). Opt-in, one gentle note a day at most unless more is
 * added; no streak warnings and no guilt.
 */
export default function NotificationsScreen() {
  const router = useRouter();
  const tr = useTr();
  const { lang } = useLanguage();
  const { colors } = useTheme();
  const { user } = useAuth();
  const n = useNotifications();
  const [hourOpen, setHourOpen] = useState(false);
  const [denied, setDenied] = useState(false);

  const kindsOff = !n.masterOn || !n.member;

  const toggleRow = (
    title: string,
    subtitle: string,
    value: boolean,
    onChange: (v: boolean) => void,
    opts: { time?: string; onTime?: () => void; disabled?: boolean; testID?: string } = {}
  ) => (
    <View style={styles.row} testID={opts.testID}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text variant="body" color={opts.disabled ? colors.textMuted : colors.text}>
          {title}
        </Text>
        <Text variant="muted">{subtitle}</Text>
      </View>
      {opts.time ? (
        opts.onTime && !opts.disabled ? (
          <Chip size="small" label={opts.time} onPress={opts.onTime} />
        ) : (
          <Text variant="muted">{opts.time}</Text>
        )
      ) : null}
      <Toggle value={value} onValueChange={onChange} disabled={opts.disabled} label={title} />
    </View>
  );

  return (
    <Page testID="screen-notifications" fallback="/account/personalize">
      <PageTitle>{tr("Notifications", "सूचनाएँ")}</PageTitle>

      {n.blocked || denied ? (
        <View style={{ marginTop: 16 }}>
          <Banner
            icon="bellOff"
            text={tr(
              "Notifications are off for MindKshetra in your phone’s settings.",
              "फ़ोन की सेटिंग्स में MindKshetra की सूचनाएँ बंद हैं।"
            )}
            action={tr("Open settings", "सेटिंग्स खोलें")}
            onAction={() => void Linking.openSettings().catch(() => undefined)}
          />
        </View>
      ) : null}
      {!n.available ? (
        <Note icon="info">
          {tr(
            "Notifications can’t be set up in this build. On a phone with the store app they work.",
            "इस बिल्ड में सूचनाएँ सेट नहीं हो सकतीं। स्टोर वाले ऐप पर ये काम करती हैं।"
          )}
        </Note>
      ) : null}

      <Group style={{ marginTop: 16 }}>
        {toggleRow(
          tr("Allow notifications", "सूचनाओं की अनुमति"),
          tr("One gentle note a day at most, unless you add more", "दिन में अधिकतम एक कोमल सूचना, जब तक आप और न जोड़ें"),
          n.masterOn,
          (v) =>
            void n.setMaster(v).then((ok) => {
              if (v && !ok) setDenied(true);
            }),
          { disabled: !n.available || n.busy, testID: "notif-master" }
        )}
        {toggleRow(
          tr("Today’s verse", "आज का श्लोक"),
          tr("Every morning", "हर सुबह"),
          n.kinds.dailyVerse,
          (v) => void n.setKind({ dailyVerse: v }),
          {
            time: hourLabel(n.kinds.sendHourLocal, lang),
            onTime: () => setHourOpen(true),
            disabled: kindsOff,
            testID: "notif-verse",
          }
        )}
        {toggleRow(
          tr("Practice reminder", "अभ्यास की याद"),
          tr("Only if you have not practised by then", "केवल तब, जब तब तक अभ्यास न हुआ हो"),
          n.kinds.streakReminder,
          (v) => void n.setKind({ streakReminder: v }),
          { time: hourLabel(20, lang), disabled: kindsOff, testID: "notif-practice" }
        )}
        {toggleRow(
          tr("Ekadashi and festivals", "एकादशी और पर्व"),
          tr("A short note the evening before", "एक दिन पहले शाम को छोटी सूचना"),
          n.kinds.festivalReminders,
          (v) => void n.setKind({ festivalReminders: v }),
          { disabled: kindsOff, testID: "notif-festivals" }
        )}
        {toggleRow(
          tr("Sky alerts", "आकाश सूचनाएँ"),
          tr("When a planet changes sign over your chart", "जब कोई ग्रह आपकी कुंडली पर राशि बदले"),
          n.kinds.astrologyAlerts,
          (v) => void n.setKind({ astrologyAlerts: v }),
          { disabled: kindsOff, testID: "notif-sky" }
        )}
      </Group>

      {!n.member ? (
        <>
          <Note icon="user">
            {tr(
              "Choosing which notes come needs a free account, so they follow you to every phone.",
              "कौन-सी सूचनाएँ आएँ, यह चुनने के लिए निःशुल्क खाता चाहिए, ताकि वे हर फ़ोन पर साथ रहें।"
            )}
          </Note>
          <TextLink label={tr("Sign in or create an account", "साइन इन करें या खाता बनाएँ")} onPress={() => router.push("/sign-in")} />
        </>
      ) : (
        <>
          <SectionHeading title={tr("By email", "ईमेल से")} />
          <Group>
            {toggleRow(
              tr("Today’s verse by email", "ईमेल से आज का श्लोक"),
              user?.email ?? "",
              n.email.enabled,
              (v) => void n.setEmailOn(v),
              { disabled: !n.email.configured, testID: "notif-email" }
            )}
          </Group>
        </>
      )}

      {n.error ? (
        <Text variant="muted" accessibilityRole="alert" style={{ marginTop: 12 }}>
          {tr("Couldn’t reach your settings just now. Try again.", "अभी आपकी सेटिंग्स तक नहीं पहुँच सके। फिर कोशिश करें।")}
        </Text>
      ) : null}

      <Note center style={{ marginTop: 24 }}>
        {tr(
          "No streak warnings and no guilt. Turning these off changes nothing else in the app.",
          "न लगातार दिनों की चेतावनी, न कोई अपराध-बोध। इन्हें बंद करने से ऐप में और कुछ नहीं बदलता।"
        )}
      </Note>

      <Sheet visible={hourOpen} onClose={() => setHourOpen(false)} title={tr("Today’s verse at", "आज का श्लोक इस समय")}>
        <ChipWrap>
          {Array.from({ length: 18 }, (_, i) => i + 4).map((hour) => (
            <Chip
              key={hour}
              label={hourLabel(hour, lang)}
              selected={n.kinds.sendHourLocal === hour}
              onPress={() => {
                void n.setKind({ sendHourLocal: hour });
                setHourOpen(false);
              }}
            />
          ))}
        </ChipWrap>
        <Button style={{ marginTop: 16 }} variant="secondary" label={tr("Done", "हो गया")} onPress={() => setHourOpen(false)} />
      </Sheet>
    </Page>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 64,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
});
