/**
 * "Sit with it": one question to carry a verse into the day (design v3,
 * boards Votd, Reflect, SReflect). Chosen by the verse's first theme, so the
 * same verse always asks the same thing. English and Hindi written together.
 */
export type Prompt = { en: string; hi: string };

const BY_TAG: Record<string, Prompt> = {
  anxiety_fear: {
    en: "What are you afraid of today that has not happened yet?",
    hi: "आज आप किस बात से डर रहे हैं जो अभी हुई ही नहीं?",
  },
  overwhelm_burnout: {
    en: "What is the one piece of work in front of you right now?",
    hi: "अभी आपके सामने कौन-सा एक कर्म है?",
  },
  control_of_mind: {
    en: "Where did your mind wander most today, and what brought it back?",
    hi: "आज मन सबसे अधिक कहाँ भटका, और उसे क्या लौटा लाया?",
  },
  grief_loss: {
    en: "What would you like to say to the one you miss?",
    hi: "जिसकी याद आती है, उससे आप क्या कहना चाहेंगे?",
  },
  loneliness: {
    en: "Who could you reach out to this week, even with one line?",
    hi: "इस सप्ताह आप किससे जुड़ सकते हैं, चाहे एक पंक्ति से ही?",
  },
  gratitude_contentment: {
    en: "What small thing went right today?",
    hi: "आज कौन-सी छोटी बात ठीक हुई?",
  },
  anger: {
    en: "What did you say yesterday that you would gladly say again?",
    hi: "कल कही कौन-सी बात आप फिर ख़ुशी से कहेंगे?",
  },
  relationships_conflict: {
    en: "What would it take to listen once without planning your reply?",
    hi: "एक बार बिना उत्तर सोचे सुनने के लिए क्या चाहिए?",
  },
  confusion_decision: {
    en: "If the outcome were not yours to hold, what would you choose?",
    hi: "यदि परिणाम आपके हाथ में न हो, तो आप क्या चुनेंगे?",
  },
  purpose_meaning: {
    en: "What work feels like yours, even when no one is watching?",
    hi: "कौन-सा कर्म आपका अपना लगता है, तब भी जब कोई देख न रहा हो?",
  },
  duty_responsibility: {
    en: "What is yours to do today, and what can you leave?",
    hi: "आज क्या आपका करना है, और क्या आप छोड़ सकते हैं?",
  },
  impermanence_mortality: {
    en: "What is passing through your life right now, like weather?",
    hi: "अभी आपके जीवन से मौसम की तरह क्या गुज़र रहा है?",
  },
  equanimity: {
    en: "Where did you stay even today, even for a moment?",
    hi: "आज आप कहाँ सम रहे, चाहे एक पल के लिए?",
  },
  devotion_surrender: {
    en: "What could you offer today without asking for anything back?",
    hi: "आज आप बदले में कुछ माँगे बिना क्या अर्पित कर सकते हैं?",
  },
  action_without_attachment: {
    en: "What did you do well today, whatever came of it?",
    hi: "आज आपने क्या अच्छे से किया, परिणाम चाहे जो हो?",
  },
  guilt: {
    en: "What would repair look like, in one small act?",
    hi: "एक छोटे कर्म में सुधार कैसा दिखेगा?",
  },
  jealousy_comparison: {
    en: "Whose path have you been measuring yours against?",
    hi: "आप अपने पथ को किसके पथ से नाप रहे हैं?",
  },
  ego_pride: {
    en: "Where did you need to be right today?",
    hi: "आज आपको कहाँ सही होना ज़रूरी लगा?",
  },
  detachment: {
    en: "What are you holding more tightly than it needs?",
    hi: "आप किसे ज़रूरत से ज़्यादा कसकर पकड़े हुए हैं?",
  },
  courage: {
    en: "What would you do today if fear were not the one deciding?",
    hi: "यदि भय निर्णय न लेता, तो आज आप क्या करते?",
  },
  low_self_worth: {
    en: "What would you say to a friend who felt the way you do?",
    hi: "जो मित्र आप जैसा महसूस करता, उससे आप क्या कहते?",
  },
  hope: {
    en: "What is one step towards what you hope for?",
    hi: "जिसकी आपको आशा है, उसकी ओर एक कदम क्या है?",
  },
};

const FALLBACK: Prompt = {
  en: "Where did this verse meet your day?",
  hi: "यह श्लोक आपके दिन में कहाँ मिला?",
};

export function promptForTags(tags: readonly string[] | null | undefined): Prompt {
  for (const t of tags ?? []) {
    const p = BY_TAG[t];
    if (p) return p;
  }
  return FALLBACK;
}
