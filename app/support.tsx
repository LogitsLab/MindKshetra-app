import React, { useState } from "react";
import { Image, Linking, Pressable, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { siteUrl } from "@/api/client";
import { Page, PageTitle } from "@/components/Page";
import { Text } from "@/components/Text";
import { Button } from "@/components/Button";
import { Card, Group, Note, Row, SectionHeading } from "@/components/ui";
import { Icon } from "@/components/Icon";
import { useTheme } from "@/context/ThemeContext";
import { useNum, useTr } from "@/hooks/useYou";
import { images } from "@/theme/assets";
import { INSTAGRAM_HANDLE, INSTAGRAM_URL, SUPPORT_EMAIL, WHATSAPP_CHANNEL_FALLBACK } from "@/lib/brandLinks";
import { BRAND_INVOCATION } from "@/components/BrandWordmark";
import { useWalkthroughDone } from "@/hooks/useWalkthroughDone";
import { getAppVersion } from "@/utils/appVersion";

/**
 * /support (design v3: Dana by default, About and help with ?view=about).
 * Dāna unlocks nothing: every verse, practice and chart stays free.
 */
const DANA_WEB = siteUrl("/support");
const CODE_URL = "https://github.com/LogitsLab/MindKshetra";

export default function SupportScreen() {
  const params = useLocalSearchParams<{ view?: string }>();
  const view = (Array.isArray(params.view) ? params.view[0] : params.view) === "about" ? "about" : "dana";
  return view === "about" ? <About /> : <Dana />;
}

function Dana() {
  const tr = useTr();
  const { colors } = useTheme();
  const supports = [
    tr("Servers and the ephemeris checks", "सर्वर और एफमेरिस जाँच"),
    tr("Recitations, translation and Hindi-first writing", "पाठ, अनुवाद और हिंदी-प्रथम लेखन"),
    tr("Keeping Madhav careful and grounded", "माधव को सावधान और प्रमाणित रखना"),
    tr("Accessibility and offline reading", "सुलभता और ऑफ़लाइन पठन"),
  ];
  return (
    <Page
      testID="screen-dana"
      fallback="/profile"
      footer={
        <Button
          testID="dana-open"
          icon="external"
          label={tr("Open the dāna page", "दान पेज खोलें")}
          onPress={() => void Linking.openURL(DANA_WEB)}
        />
      }
    >
      <PageTitle>{tr("Dāna", "दान")}</PageTitle>
      <SectionHeading title={tr("Keep the field open", "क्षेत्र को खुला रखें")} />
      <Text variant="soft">
        {tr(
          "MindKshetra is free, without ads, paywalls or in-app purchases. It runs on dāna from people who find it useful.",
          "MindKshetra निःशुल्क है, बिना विज्ञापन, पेवॉल या इन-ऐप ख़रीद के। यह उन लोगों के दान से चलता है जिन्हें यह उपयोगी लगता है।"
        )}
      </Text>
      <Card lamp style={{ marginTop: 18 }}>
        <Text variant="title">{tr("Giving unlocks nothing", "देने से कुछ नहीं खुलता")}</Text>
        <Text variant="soft" style={{ marginTop: 6 }}>
          {tr(
            "Every verse, practice and chart stays free for everyone, whether or not you give. Your experience does not change.",
            "हर श्लोक, अभ्यास और कुंडली सबके लिए निःशुल्क रहती है, आप दें या न दें। आपका अनुभव नहीं बदलता।"
          )}
        </Text>
      </Card>
      <SectionHeading title={tr("What dāna supports", "दान किसका सहारा है")} />
      <View style={{ gap: 10 }}>
        {supports.map((s) => (
          <View key={s} style={styles.bullet}>
            <Icon name="check" size={18} color={colors.brassSoft} />
            <Text variant="body" style={{ flex: 1 }}>
              {s}
            </Text>
          </View>
        ))}
      </View>
      <Note center style={{ marginTop: 24 }}>
        {tr("Nonprofit · open source under AGPL-3.0", "गैर-लाभकारी · AGPL-३.० के अंतर्गत मुक्त स्रोत")}
      </Note>
    </Page>
  );
}

function About() {
  const router = useRouter();
  const tr = useTr();
  const { replay } = useWalkthroughDone();
  const num = useNum();
  const { colors } = useTheme();
  const [open, setOpen] = useState<number | null>(0);
  const faqs: [string, string][] = [
    [
      tr("Is it really free?", "क्या यह सच में निःशुल्क है?"),
      tr(
        "Yes. No ads, no paywalls, no in-app purchases. MindKshetra is a nonprofit and runs on dāna.",
        "हाँ। न विज्ञापन, न पेवॉल, न ऐप में ख़रीद। MindKshetra गैर-लाभकारी है और दान से चलता है।"
      ),
    ],
    [
      tr("How is the day’s verse chosen?", "दिन का श्लोक कैसे चुना जाता है?"),
      tr(
        "One verse is chosen for everyone each day, the same on the website and the app. On some days it follows the Moon’s nakshatra; it is never picked from your data.",
        "हर दिन सबके लिए एक श्लोक चुना जाता है, वेबसाइट और ऐप पर एक ही। कुछ दिनों में यह चंद्रमा के नक्षत्र के अनुसार होता है; यह कभी आपके डेटा से नहीं चुना जाता।"
      ),
    ],
    [
      tr("Is the astrology accurate?", "क्या ज्योतिष सटीक है?"),
      tr(
        "Charts are cast with the Swiss Ephemeris (sidereal, Lahiri), the engine careful astrologers use. Readings are informational only, never medical, legal or financial advice.",
        "कुंडलियाँ स्विस एफमेरिस (निरयन, लाहिड़ी) से बनती हैं, वही गणना जो सावधान ज्योतिषी उपयोग करते हैं। पठन केवल जानकारी के लिए हैं, कभी चिकित्सा, क़ानूनी या आर्थिक सलाह नहीं।"
      ),
    ],
    [
      tr("Can Madhav help in a crisis?", "क्या माधव संकट में मदद कर सकते हैं?"),
      tr(
        "Madhav is a companion, not a therapist. When distress shows, it leads with helplines and sets the chart aside. If danger is immediate, call 112 or Tele-MANAS on 14416.",
        "माधव एक साथी है, चिकित्सक नहीं। जब संकट दिखे, तो वह पहले हेल्पलाइन बताता है और कुंडली की बात अलग रखता है। ख़तरा तत्काल हो तो 112 या टेली-मानस 14416 पर कॉल करें।"
      ),
    ],
    [
      tr("Where is my data kept?", "मेरा डेटा कहाँ रखा जाता है?"),
      tr(
        "In your account, in our database, behind rules that let only you read it. As a guest, your practice stays on this phone. You can download or delete everything from Settings.",
        "आपके खाते में, हमारे डेटाबेस में, ऐसे नियमों के पीछे कि केवल आप इसे पढ़ सकें। अतिथि के रूप में आपका अभ्यास इसी फ़ोन पर रहता है। सेटिंग्स से सब कुछ डाउनलोड या हटा सकते हैं।"
      ),
    ],
  ];

  return (
    <Page testID="screen-about" fallback="/profile" badge>
      <PageTitle>{tr("Help and about", "सहायता और परिचय")}</PageTitle>
      <View style={styles.brand}>
        <Image source={images.brandMark} style={styles.mark} resizeMode="contain" accessibilityIgnoresInvertColors />
        <Text variant="title">MindKshetra</Text>
        <Text variant="soft" style={{ textAlign: "center" }}>
          {tr("Clarity from the Gita, for the battlefield of the mind.", "गीता से स्पष्टता, मन के कुरुक्षेत्र के लिए।")}
        </Text>
        <Text accessibilityLanguage="sa" style={[styles.aboutInvocation, { color: colors.brassSoft }]}>
          {BRAND_INVOCATION}
        </Text>
        <Text variant="muted">{tr(`Version ${getAppVersion()}`, `संस्करण ${num(getAppVersion())}`)}</Text>
      </View>

      <Group style={{ marginTop: 18 }}>
        <Row
          icon="diya"
          testID="about-guru"
          title={tr("My Guru", "मेरे गुरु")}
          subtitle={tr("Om Swami", "ओम स्वामी")}
          onPress={() => router.push("/guru")}
        />
      </Group>
      <Group style={{ marginTop: 14 }}>
        <Row icon="diya" title={tr("Nonprofit, funded by dāna", "गैर-लाभकारी, दान से संचालित")} onPress={() => router.push("/support")} />
        <Row
          icon="external"
          title={tr("Open source", "मुक्त स्रोत")}
          subtitle={tr("AGPL-3.0 · read the code", "AGPL-३.० · कोड पढ़ें")}
          external
          onPress={() => void Linking.openURL(CODE_URL)}
        />
        <Row
          icon="compass"
          testID="about-replay-tour"
          title={tr("Replay the tour", "झलक फिर देखें")}
          subtitle={tr("The five screens, again", "पाँच स्क्रीन, फिर से")}
          onPress={() => {
            void replay().then(() => router.replace("/(tabs)/home"));
          }}
        />
        <Row icon="shield" title={tr("Privacy, plainly", "निजता, साफ़-साफ़")} onPress={() => router.push("/privacy")} />
        <Row
          icon="headphones"
          title={tr("Credits", "आभार")}
          subtitle={tr(
            "Recitations from Wikimedia Commons and Jamendo · Swiss Ephemeris",
            "विकिमीडिया कॉमन्स और जामेंडो से पाठ · स्विस एफमेरिस"
          )}
        />
        <Row
          icon="mail"
          title={tr("Send feedback", "सुझाव भेजें")}
          subtitle={tr("We read every message", "हम हर संदेश पढ़ते हैं")}
          external
          onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=MindKshetra%20feedback`)}
        />
      </Group>

      <SectionHeading title={tr("Questions people ask", "लोग क्या पूछते हैं")} />
      <Group>
        {faqs.map(([q, a], i) => (
          <Pressable
            key={q}
            accessibilityRole="button"
            accessibilityState={{ expanded: open === i }}
            onPress={() => setOpen(open === i ? null : i)}
            style={styles.faq}
          >
            <View style={styles.faqHead}>
              <Text variant="body" style={{ flex: 1 }}>
                {q}
              </Text>
              <Icon name={open === i ? "chevronUp" : "chevronDown"} size={18} color={colors.textMuted} />
            </View>
            {open === i ? (
              <Text variant="soft" style={{ marginTop: 8 }}>
                {a}
              </Text>
            ) : null}
          </Pressable>
        ))}
      </Group>

      <SectionHeading title={tr("Reach a person", "किसी व्यक्ति से संपर्क")} />
      <Group>
        <Row
          icon="mail"
          title={tr("Write to us", "हमें लिखें")}
          subtitle={SUPPORT_EMAIL}
          external
          onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`)}
        />
        <Row
          icon="people"
          title={tr("WhatsApp channel", "व्हाट्सऐप चैनल")}
          subtitle={tr("Updates and the weekly sit", "अपडेट और साप्ताहिक बैठक")}
          external
          onPress={() => void Linking.openURL(WHATSAPP_CHANNEL_FALLBACK)}
        />
        <Row icon="star" title="Instagram" subtitle={INSTAGRAM_HANDLE} external onPress={() => void Linking.openURL(INSTAGRAM_URL)} />
      </Group>
      <Group style={{ marginTop: 12 }}>
        <Row
          icon="heart"
          title={tr("If you are in distress", "यदि आप संकट में हैं")}
          subtitle={tr("Helplines, free and confidential", "हेल्पलाइन, निःशुल्क और गोपनीय")}
          onPress={() => router.push("/care")}
        />
      </Group>
      <Note center style={{ marginTop: 20 }}>
        {tr(
          "Astrology here is informational only. Madhav is a companion, not a therapist. In crisis, please reach a helpline.",
          "यहाँ ज्योतिष केवल जानकारी के लिए है। माधव एक साथी है, चिकित्सक नहीं। संकट में कृपया हेल्पलाइन से संपर्क करें।"
        )}
      </Note>
    </Page>
  );
}

const styles = StyleSheet.create({
  /** Devanagari: no uppercase, no letterSpacing. */
  aboutInvocation: {
    marginTop: 10,
    fontFamily: "NotoSerifDevanagari_500Medium",
    fontSize: 16,
    lineHeight: 28,
    textAlign: "center",
  },
  bullet: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  brand: { alignItems: "center", gap: 6, marginTop: 16 },
  mark: { width: 56, height: 56 },
  faq: { paddingHorizontal: 16, paddingVertical: 14, minHeight: 56 },
  faqHead: { flexDirection: "row", alignItems: "center", gap: 10 },
});
