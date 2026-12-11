/**
 * Feelings (design v3, row F): what each of the 18 moods hears first, the one
 * practice offered for right now, the journey that goes further, and the
 * words a search can use to find it. English and Hindi are written together.
 */
import type { Href } from "expo-router";

export type FeelingPractice =
  | { kind: "breath"; pattern: "even" | "box" | "calm478"; minutes: number }
  | { kind: "sit"; minutes: number }
  | { kind: "japa" }
  | { kind: "reflect" };

export type Feeling = {
  intro: { en: string; hi: string };
  practice: {
    title: { en: string; hi: string };
    body: { en: string; hi: string };
    cta: { en: string; hi: string };
    run: FeelingPractice;
  };
  /** A seven-day journey that meets this feeling, if there is one. */
  pathId?: string;
  /** Search words that lead here (lower-case English, Hindi as written). */
  words: string[];
};

const EVEN_3 = {
  title: { en: "Even breath, three minutes", hi: "सम श्वास, तीन मिनट" },
  body: {
    en: "In for five, out for five. No holding. It tells the body it is safe.",
    hi: "पाँच तक भीतर, पाँच तक बाहर। रोकना नहीं। यह शरीर को सुरक्षित होने का संकेत देता है।",
  },
  cta: { en: "Breathe for 3 minutes", hi: "३ मिनट श्वास लें" },
  run: { kind: "breath", pattern: "even", minutes: 3 } as FeelingPractice,
};

const CALM_3 = {
  title: { en: "Calm breath, three minutes", hi: "शांत श्वास, तीन मिनट" },
  body: {
    en: "In for four, hold for seven, out for eight. The long out-breath cools what is hot.",
    hi: "चार तक भीतर, सात तक रोकें, आठ तक बाहर। लंबी बाहर की साँस उबाल को ठंडा करती है।",
  },
  cta: { en: "Breathe for 3 minutes", hi: "३ मिनट श्वास लें" },
  run: { kind: "breath", pattern: "calm478", minutes: 3 } as FeelingPractice,
};

const BOX_3 = {
  title: { en: "Box breath, three minutes", hi: "बॉक्स श्वास, तीन मिनट" },
  body: {
    en: "In, hold, out, hold, four counts each. A steady shape for a scattered mind.",
    hi: "भीतर, रोकें, बाहर, रोकें, हर बार चार गिनती। बिखरे मन के लिए एक स्थिर आकार।",
  },
  cta: { en: "Breathe for 3 minutes", hi: "३ मिनट श्वास लें" },
  run: { kind: "breath", pattern: "box", minutes: 3 } as FeelingPractice,
};

const SIT_5 = {
  title: { en: "Five quiet minutes", hi: "पाँच शांत मिनट" },
  body: {
    en: "Sit, breathe naturally, and when the mind wanders, come back. Nothing to fix.",
    hi: "बैठें, सहज साँस लें, और जब मन भटके, लौट आएँ। कुछ ठीक करना नहीं है।",
  },
  cta: { en: "Sit for 5 minutes", hi: "५ मिनट बैठें" },
  run: { kind: "sit", minutes: 5 } as FeelingPractice,
};

const JAPA = {
  title: { en: "One mala of japa", hi: "जप की एक माला" },
  body: {
    en: "Repeat a mantra once for each bead. The count holds the mind gently.",
    hi: "हर मनके पर एक बार मंत्र दोहराएँ। गिनती मन को कोमलता से थामती है।",
  },
  cta: { en: "Count a mala", hi: "माला जपें" },
  run: { kind: "japa" } as FeelingPractice,
};

const REFLECT = {
  title: { en: "One honest line", hi: "एक सच्ची पंक्ति" },
  body: {
    en: "Write one sentence about what is here. Only you can read it.",
    hi: "जो अभी है, उसके बारे में एक वाक्य लिखें। इसे केवल आप पढ़ सकते हैं।",
  },
  cta: { en: "Write a line", hi: "एक पंक्ति लिखें" },
  run: { kind: "reflect" } as FeelingPractice,
};

export const FEELINGS: Record<string, Feeling> = {
  anxious: {
    intro: {
      en: "Worry pulls the mind into tomorrow. The Gita keeps bringing it back to the work in front of you.",
      hi: "चिंता मन को कल में खींच ले जाती है। गीता उसे बार-बार सामने के कर्म पर लौटाती है।",
    },
    practice: EVEN_3,
    pathId: "anxiety-7",
    words: ["anxious", "anxiety", "worry", "worried", "nervous", "restless", "चिंता", "चिंतित", "घबराहट", "बेचैन"],
  },
  sad: {
    intro: {
      en: "Sadness asks to be felt, not fixed. The Gita reminds you that what comes also goes.",
      hi: "उदासी महसूस किए जाने को कहती है, सुधारे जाने को नहीं। गीता याद दिलाती है कि जो आता है, वह जाता भी है।",
    },
    practice: SIT_5,
    words: ["sad", "sadness", "down", "low", "unhappy", "उदास", "उदासी", "दुःख", "दुख"],
  },
  angry: {
    intro: {
      en: "Anger clouds the mind before it reaches the tongue. The Gita traces that chain and shows where to break it.",
      hi: "क्रोध जीभ तक पहुँचने से पहले मन पर छा जाता है। गीता उस कड़ी को दिखाती है और बताती है कि उसे कहाँ तोड़ें।",
    },
    practice: CALM_3,
    words: ["angry", "anger", "rage", "irritated", "furious", "क्रोध", "क्रोधित", "गुस्सा", "ग़ुस्सा"],
  },
  confused: {
    intro: {
      en: "Arjuna began confused too. The Gita is his questions, answered one by one.",
      hi: "अर्जुन भी उलझन से ही शुरू हुए थे। गीता उनके प्रश्न हैं, एक-एक कर के उत्तर दिए हुए।",
    },
    practice: SIT_5,
    pathId: "purpose-7",
    words: ["confused", "confusion", "unclear", "lost", "उलझन", "भ्रम", "दुविधा"],
  },
  grieving: {
    intro: {
      en: "Grief is love with nowhere to go. The Gita speaks of what is not lost, without hurrying you.",
      hi: "शोक वह प्रेम है जिसे कहीं जाने की जगह नहीं। गीता उसकी बात करती है जो खोता नहीं, आपको जल्दी कराए बिना।",
    },
    practice: SIT_5,
    pathId: "grief-7",
    words: ["grief", "grieving", "loss", "death", "mourning", "शोक", "विरह", "मृत्यु", "खोना"],
  },
  lonely: {
    intro: {
      en: "Loneliness feels like being apart. The Gita says the one who sees the Self in all is never alone.",
      hi: "अकेलापन अलग होने जैसा लगता है। गीता कहती है जो सब में आत्मा देखता है, वह कभी अकेला नहीं होता।",
    },
    practice: JAPA,
    pathId: "relationships-7",
    words: ["lonely", "alone", "loneliness", "isolated", "अकेला", "अकेलापन", "एकाकी"],
  },
  overwhelmed: {
    intro: {
      en: "Too much at once. The Gita narrows it to one task, done fully, then the next.",
      hi: "एक साथ बहुत कुछ। गीता उसे एक कर्म तक लाती है, पूरा किया हुआ, फिर अगला।",
    },
    practice: BOX_3,
    pathId: "anxiety-7",
    words: ["overwhelmed", "burnout", "stress", "stressed", "too much", "अभिभूत", "तनाव", "थकान"],
  },
  guilty: {
    intro: {
      en: "Guilt can become a lesson or a weight. The Gita turns it towards right action now.",
      hi: "अपराध-बोध सबक भी बन सकता है और बोझ भी। गीता उसे अभी के उचित कर्म की ओर मोड़ती है।",
    },
    practice: REFLECT,
    words: ["guilt", "guilty", "regret", "shame", "दोष", "दोषी", "पछतावा", "ग्लानि"],
  },
  jealous: {
    intro: {
      en: "Comparison measures your path with someone else’s steps. The Gita asks you to walk your own.",
      hi: "तुलना आपके पथ को किसी और के कदमों से नापती है। गीता अपना पथ चलने को कहती है।",
    },
    practice: SIT_5,
    words: ["jealous", "jealousy", "envy", "comparison", "ईर्ष्या", "ईर्ष्यालु", "जलन", "तुलना"],
  },
  unmotivated: {
    intro: {
      en: "When nothing pulls you forward, start small. The Gita values the doing over the mood.",
      hi: "जब कुछ भी आगे न खींचे, तो छोटे से शुरू करें। गीता मनोदशा से अधिक कर्म को महत्व देती है।",
    },
    practice: BOX_3,
    pathId: "purpose-7",
    words: ["unmotivated", "lazy", "stuck", "no energy", "निष्क्रिय", "आलस्य", "उदासीन"],
  },
  fearful: {
    intro: {
      en: "Fear speaks loudest about what has not happened. The Gita brings you back to the steady Self.",
      hi: "भय सबसे ऊँचा उसके बारे में बोलता है जो हुआ ही नहीं। गीता आपको स्थिर आत्मा पर लौटाती है।",
    },
    practice: EVEN_3,
    pathId: "anxiety-7",
    words: ["fear", "fearful", "afraid", "scared", "panic", "भय", "भयभीत", "डर"],
  },
  hopeful: {
    intro: {
      en: "Hope is a good beginning. The Gita turns it into steady effort without clinging to the result.",
      hi: "आशा अच्छी शुरुआत है। गीता उसे फल से चिपके बिना स्थिर प्रयास में बदलती है।",
    },
    practice: JAPA,
    words: ["hope", "hopeful", "optimistic", "आशा", "आशावान", "उम्मीद"],
  },
  grateful: {
    intro: {
      en: "Gratitude opens the heart. The Gita calls a heart like this one close to the divine.",
      hi: "कृतज्ञता हृदय खोलती है। गीता ऐसे हृदय को ईश्वर के निकट कहती है।",
    },
    practice: REFLECT,
    words: ["grateful", "gratitude", "thankful", "thanks", "कृतज्ञ", "कृतज्ञता", "आभार", "धन्यवाद"],
  },
  "big-decision": {
    intro: {
      en: "A hard choice asks for a clear mind. The Gita helps you see your duty before the outcome.",
      hi: "कठिन चुनाव स्पष्ट मन माँगता है। गीता परिणाम से पहले अपना कर्तव्य देखने में मदद करती है।",
    },
    practice: SIT_5,
    pathId: "purpose-7",
    words: ["decision", "choice", "choose", "dilemma", "निर्णय", "फ़ैसला", "चुनाव", "दुविधा"],
  },
  conflict: {
    intro: {
      en: "Conflict pulls everyone into the heat. The Gita asks for firmness without ill will.",
      hi: "संघर्ष सबको तपन में खींच लेता है। गीता द्वेष के बिना दृढ़ता माँगती है।",
    },
    practice: CALM_3,
    pathId: "relationships-7",
    words: ["conflict", "argument", "fight", "quarrel", "relationship", "संघर्ष", "झगड़ा", "विवाद", "कलह"],
  },
  failure: {
    intro: {
      en: "Failure judges the result. The Gita asks only whether you gave the work your best.",
      hi: "असफलता परिणाम का निर्णय करती है। गीता केवल यह पूछती है कि क्या आपने कर्म को अपना सर्वश्रेष्ठ दिया।",
    },
    practice: BOX_3,
    pathId: "purpose-7",
    words: ["failure", "failed", "fail", "worthless", "असफलता", "असफल", "हार"],
  },
  purpose: {
    intro: {
      en: "Purpose is found in doing your own work well. The Gita calls it svadharma.",
      hi: "उद्देश्य अपना कर्म भली-भाँति करने में मिलता है। गीता इसे स्वधर्म कहती है।",
    },
    practice: SIT_5,
    pathId: "purpose-7",
    words: ["purpose", "meaning", "dharma", "svadharma", "उद्देश्य", "अर्थ", "धर्म", "स्वधर्म"],
  },
  happy: {
    intro: {
      en: "Joy is welcome. The Gita teaches to hold it lightly, so it does not become a fear of losing it.",
      hi: "आनंद स्वागत योग्य है। गीता उसे हल्के से थामना सिखाती है, ताकि वह खोने का भय न बन जाए।",
    },
    practice: JAPA,
    words: ["happy", "joy", "content", "peace", "प्रसन्न", "खुश", "आनंद", "शांति"],
  },
};

export function feelingFor(id: string): Feeling | undefined {
  return FEELINGS[id];
}

/** Where a feeling's practice runs. */
export function practiceHref(run: FeelingPractice): Href {
  switch (run.kind) {
    case "breath":
      return { pathname: "/pranayama", params: { pattern: run.pattern, minutes: String(run.minutes), start: "1" } };
    case "sit":
      return { pathname: "/meditation/silent", params: { minutes: String(run.minutes) } };
    case "japa":
      return "/japa";
    case "reflect":
      return "/reflect";
  }
}

/** The feeling a search word points to, if any (exact word, either language). */
export function feelingForWord(word: string): string | null {
  const w = word.trim().toLowerCase();
  if (!w) return null;
  for (const [id, f] of Object.entries(FEELINGS)) {
    if (f.words.some((x) => x.toLowerCase() === w)) return id;
  }
  return null;
}
