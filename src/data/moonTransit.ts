/**
 * The daily horoscope by Moon sign (design v3: Horoscope), read the classical
 * way: where today's Moon falls counted from the reader's own Moon sign
 * (chandra gochara). Twelve readings, one per house, each with one small
 * action and one verse. Written in English and Hindi together.
 *
 * Today's Moon comes from the Panchang (nakshatra and pada at sunrise), so
 * nothing here is invented: the sign is arithmetic and the words are fixed.
 */
import { nakshatraIndex } from "@/data/jyotishNames";

export type Pair = [en: string, hi: string];

export type MoonHouseReading = {
  head: Pair;
  body: Pair;
  action: Pair;
  verse: { chapter: number; verse: number };
  verseLabel: Pair;
};

/** Index 0 is the Moon in the reader's own sign; index 11 the twelfth from it. */
export const MOON_FROM_MOON: MoonHouseReading[] = [
  {
    head: ["Feelings sit close to the surface today", "आज भावनाएँ सतह के पास हैं"],
    body: [
      "With the Moon in your own sign, moods move quickly and you notice them more. Keep the morning for quiet work, and spend the evening with people you trust.",
      "चन्द्रमा आपकी अपनी राशि में है, इसलिए मन जल्दी बदलता है और आप उसे अधिक महसूस करते हैं। सुबह शांत काम के लिए रखें, और शाम उन लोगों के साथ बिताएँ जिन पर आप भरोसा करते हैं।",
    ],
    action: ["Before replying to anything charged, wait one breath.", "किसी भी तीखी बात का उत्तर देने से पहले एक साँस रुकें।"],
    verse: { chapter: 2, verse: 14 },
    verseLabel: ["heat and cold come and go", "सर्दी-गर्मी आती-जाती हैं"],
  },
  {
    head: ["Mind your words and your spending", "अपने शब्दों और ख़र्च पर ध्यान दें"],
    body: [
      "The Moon in the second from your sign touches speech, food and money. Small remarks land harder than you mean them to, and small purchases add up. Eat simply and say less than you could.",
      "आपकी राशि से दूसरे भाव में चन्द्रमा वाणी, भोजन और धन को छूता है। छोटी बातें आपकी मंशा से ज़्यादा चुभ सकती हैं, और छोटे ख़र्च जुड़ जाते हैं। सादा भोजन करें और जितना कह सकते हैं उससे कम कहें।",
    ],
    action: [
      "Before you speak, ask: is it true, is it kind, does it help?",
      "बोलने से पहले पूछें: क्या यह सच है, क्या यह दयालु है, क्या इससे भला होगा?",
    ],
    verse: { chapter: 17, verse: 15 },
    verseLabel: ["speech that is true and kind", "सच्ची और प्रिय वाणी"],
  },
  {
    head: ["A good day to begin what you’ve put off", "टाले हुए काम को शुरू करने का अच्छा दिन"],
    body: [
      "The third from your sign gives the Moon courage and a steady hand. Effort counts today: a call, a short trip, a first page. Brothers, sisters and neighbours make good company.",
      "आपकी राशि से तीसरे भाव में चन्द्रमा साहस और स्थिर हाथ देता है। आज प्रयास का फल मिलता है: एक फ़ोन, एक छोटी यात्रा, पहला पन्ना। भाई-बहन और पड़ोसी अच्छे साथी हैं।",
    ],
    action: ["Do the first ten minutes of one task you’ve been avoiding.", "जिस काम से बच रहे हैं, उसके पहले दस मिनट आज कर लें।"],
    verse: { chapter: 2, verse: 47 },
    verseLabel: ["your right is to the work", "कर्म पर ही तुम्हारा अधिकार"],
  },
  {
    head: ["Restless at home; tend to your base", "घर में बेचैनी; अपनी नींव सँभालें"],
    body: [
      "The fourth from your sign can leave the mind unsettled and home a little tense. It passes within three days. Tidy one corner, call your mother or someone who cared for you like one, and rest early.",
      "आपकी राशि से चौथे भाव में चन्द्रमा मन को अस्थिर और घर को थोड़ा तनावपूर्ण कर सकता है। यह तीन दिन के भीतर गुज़र जाता है। एक कोना साफ़ करें, माँ या माँ जैसा स्नेह देने वाले किसी व्यक्ति को फ़ोन करें, और जल्दी आराम करें।",
    ],
    action: ["Put one thing at home back in its place.", "घर की एक चीज़ को उसकी जगह पर वापस रखें।"],
    verse: { chapter: 2, verse: 70 },
    verseLabel: ["the full ocean stays still", "भरा सागर स्थिर रहता है"],
  },
  {
    head: ["The mind wanders; keep plans light", "मन भटकता है; योजनाएँ हल्की रखें"],
    body: [
      "The fifth from your sign can scatter attention and make plans feel unsure. It is not a day for big bets. Study, play with children, or make something with your hands.",
      "आपकी राशि से पाँचवें भाव में चन्द्रमा ध्यान बिखेर सकता है और योजनाएँ अनिश्चित लग सकती हैं। यह बड़े दाँव का दिन नहीं है। पढ़ें, बच्चों के साथ खेलें, या हाथों से कुछ बनाएँ।",
    ],
    action: ["When your attention drifts, bring it back once, gently.", "जब ध्यान भटके, उसे एक बार, धीरे से वापस लाएँ।"],
    verse: { chapter: 6, verse: 26 },
    verseLabel: ["bring the wandering mind back", "भटकते मन को लौटाएँ"],
  },
  {
    head: ["Obstacles give way; clear the pile", "बाधाएँ हटती हैं; रुके काम निपटाएँ"],
    body: [
      "The sixth from your sign is a good place for the Moon. Routines, dues and disagreements are easier to face today. Finish what has been sitting on your desk.",
      "आपकी राशि से छठा भाव चन्द्रमा के लिए अच्छा स्थान है। आज दिनचर्या, बकाया काम और मतभेदों का सामना करना आसान है। जो काम मेज़ पर पड़ा है, उसे पूरा करें।",
    ],
    action: ["Finish one small task you’ve carried for a week.", "एक छोटा काम पूरा करें जो हफ़्ते भर से टल रहा है।"],
    verse: { chapter: 6, verse: 17 },
    verseLabel: ["measure in food, sleep and work", "आहार, निद्रा और कर्म में संतुलन"],
  },
  {
    head: ["Good company; meet people halfway", "अच्छा साथ; लोगों से आधे रास्ते मिलें"],
    body: [
      "The seventh from your sign turns the Moon toward others. Partners, colleagues and friends are easier to reach today. Say yes to the meeting, and listen more than you talk.",
      "आपकी राशि से सातवें भाव में चन्द्रमा दूसरों की ओर मुड़ता है। आज साथी, सहकर्मी और मित्र आसानी से मिलते हैं। मुलाक़ात के लिए हाँ कहें, और बोलने से ज़्यादा सुनें।",
    ],
    action: ["Ask someone close how they are, and wait for the real answer.", "किसी अपने से पूछें कि वे कैसे हैं, और सच्चे उत्तर की प्रतीक्षा करें।"],
    verse: { chapter: 12, verse: 13 },
    verseLabel: ["friendly and kind to all", "सबके प्रति मैत्री और करुणा"],
  },
  {
    head: ["A day to go gently", "धीरे चलने का दिन"],
    body: [
      "The eighth from your sign is the one tradition calls chandrashtama. Energy may dip and small things may go sideways. Keep to your routine, start nothing big, and let what doesn’t matter go.",
      "आपकी राशि से आठवाँ भाव वही है जिसे परंपरा चन्द्राष्टम कहती है। ऊर्जा कम हो सकती है और छोटी चीज़ें बिगड़ सकती हैं। दिनचर्या पर टिके रहें, कुछ बड़ा शुरू न करें, और जो ज़रूरी नहीं उसे जाने दें।",
    ],
    action: ["Hold one decision until the Moon moves on.", "चन्द्रमा के आगे बढ़ने तक एक निर्णय रोक कर रखें।"],
    verse: { chapter: 2, verse: 56 },
    verseLabel: ["steady when things go wrong", "दुःख में भी अविचल"],
  },
  {
    head: ["Look to teachers and old wisdom", "गुरुओं और पुरानी सीख की ओर देखें"],
    body: [
      "The ninth from your sign turns the mind to dharma, elders and long journeys. Effort may feel slow today, but reading and asking questions go well. Call someone who taught you.",
      "आपकी राशि से नौवें भाव में चन्द्रमा मन को धर्म, बड़ों और लंबी यात्राओं की ओर मोड़ता है। आज प्रयास धीमा लग सकता है, पर पढ़ना और प्रश्न पूछना अच्छा चलता है। किसी ऐसे व्यक्ति को फ़ोन करें जिसने आपको सिखाया।",
    ],
    action: ["Read one verse slowly, and write down one question it raises.", "एक श्लोक धीरे पढ़ें, और उससे उठा एक प्रश्न लिख लें।"],
    verse: { chapter: 4, verse: 34 },
    verseLabel: ["learn with humility", "विनम्रता से सीखें"],
  },
  {
    head: ["Work goes well; show up fully", "काम अच्छा चलता है; पूरे मन से जुटें"],
    body: [
      "The tenth from your sign lifts the Moon into the house of work and standing. Effort is noticed today. Do the important thing first, and do it well rather than fast.",
      "आपकी राशि से दसवें भाव में चन्द्रमा कर्म और प्रतिष्ठा के भाव में होता है। आज प्रयास पर ध्यान जाता है। ज़रूरी काम पहले करें, और जल्दी के बजाय अच्छे से करें।",
    ],
    action: ["Give your most important task the first hour of the day.", "दिन का पहला घंटा अपने सबसे ज़रूरी काम को दें।"],
    verse: { chapter: 3, verse: 19 },
    verseLabel: ["work without clinging", "आसक्ति के बिना कर्म"],
  },
  {
    head: ["A day of gains and good friends", "लाभ और अच्छे मित्रों का दिन"],
    body: [
      "The eleventh from your sign is among the Moon’s happiest places. Hopes move forward and friends are generous. A good day to ask for what you need, and to give thanks for what came.",
      "आपकी राशि से ग्यारहवाँ भाव चन्द्रमा के सबसे शुभ स्थानों में है। आशाएँ आगे बढ़ती हैं और मित्र उदार होते हैं। जो चाहिए उसे माँगने, और जो मिला उसके लिए धन्यवाद देने का अच्छा दिन।",
    ],
    action: ["Thank one person for something they did this year.", "किसी एक व्यक्ति को इस साल की किसी बात के लिए धन्यवाद दें।"],
    verse: { chapter: 3, verse: 11 },
    verseLabel: ["nourish one another", "एक-दूसरे का पोषण करें"],
  },
  {
    head: ["Rest, release, and give", "आराम करें, छोड़ें, और दें"],
    body: [
      "The twelfth from your sign draws the Moon inward. Sleep and solitude help, and money slips out easily. A good day to give something away, sit quietly, and turn in early.",
      "आपकी राशि से बारहवें भाव में चन्द्रमा भीतर की ओर खिंचता है। नींद और एकांत मदद करते हैं, और पैसा आसानी से निकल जाता है। कुछ दान करने, शांत बैठने और जल्दी सोने का अच्छा दिन।",
    ],
    action: ["Sit for five quiet minutes before sleep.", "सोने से पहले पाँच मिनट शांत बैठें।"],
    verse: { chapter: 2, verse: 58 },
    verseLabel: ["the tortoise draws in its limbs", "कछुआ अपने अंग समेट लेता है"],
  },
];

/** Sign index 0–11 (Mesha first) of a nakshatra quarter: nine quarters to a sign. */
export function signOfQuarter(nakshatra: number, pada: number): number {
  return Math.floor((nakshatra * 4 + (pada - 1)) / 9) % 12;
}

export type MoonToday = {
  /** Today's Moon sign, 0–11, at sunrise. */
  sign: number;
  /** The next sign the Moon moves into. */
  next: number;
  /**
   * When the change happens: exactly as the nakshatra ends ("at"), somewhere
   * before the nakshatra ends ("before"), or not within this nakshatra (null).
   */
  change: "at" | "before" | null;
};

/** Today's Moon sign from the Panchang's nakshatra and pada at sunrise. */
export function moonToday(nakshatra: string | null | undefined, pada: number | null | undefined): MoonToday | null {
  const n = nakshatraIndex(nakshatra);
  if (n == null || !pada || pada < 1 || pada > 4) return null;
  const sign = signOfQuarter(n, pada);
  const last = signOfQuarter(n, 4);
  const following = signOfQuarter((n + 1) % 27, 1);
  const change = last !== sign ? "before" : following !== sign ? "at" : null;
  return { sign, next: (sign + 1) % 12, change };
}

/** 1–12: where a sign falls counted from the reader's Moon sign. */
export function houseFromMoon(transitSign: number, natalMoonSign: number): number {
  return ((transitSign - natalMoonSign + 12) % 12) + 1;
}
