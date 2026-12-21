// Chooses the customer's voice among the ones the browser offers (v1.2.0).
// Pure functions: they only look at the voice name, language and type.

/** The fields of SpeechSynthesisVoice that the ranking uses. */
export type VoiceInfo = {
  readonly name: string;
  readonly lang: string;
  readonly localService: boolean;
  readonly default: boolean;
  readonly voiceURI: string;
};

// macOS and iOS novelty voices, and the old MacinTalk voices, which sound robotic.
const NOVELTY =
  /\b(bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|organ|superstar|trinoids|whisper|wobble|zarvox)\b/i;
const OLD_MACINTALK = /^(agnes|albert|bruce|fred|junior|kathy|princess|ralph|vicki|victoria)\b/i;
// Decent Apple voices that are usually installed.
const GOOD_APPLE = /^(samantha|alex|ava|allison|susan|tom|zoe|evan|nathan|nicky|aaron)\b/i;
// Edge lists its voices alphabetically, so its child voices would win ties against adult ones.
const CHILD_VOICE = /^microsoft (ana|maisie)\b/i;
// Edge's most common adult neural voices, so every Edge user hears the same customer.
const STANDARD_EDGE = /^microsoft (aria|jenny|guy)\b/i;

function languageScore(lang: string): number {
  const tag = lang.replace("_", "-").toLowerCase();
  if (tag === "en-us") return 30;
  if (tag === "en-gb") return 20;
  if (["en-au", "en-ca", "en-ie", "en-nz"].includes(tag)) return 15;
  if (tag.startsWith("en")) return 10;
  return Number.NEGATIVE_INFINITY;
}

/**
 * Higher is better; non-English voices get -Infinity. Neural voices come first:
 * Edge's "Online (Natural)" voices, Chrome's "Google" voices and Apple's
 * "Enhanced"/"Premium" ones. Network voices usually sound better than local ones.
 */
export function scoreVoice(voice: VoiceInfo): number {
  let score = languageScore(voice.lang);
  if (score === Number.NEGATIVE_INFINITY) return score;
  const name = voice.name;
  if (/natural/i.test(name)) score += 50;
  if (/neural/i.test(name)) score += 45;
  if (/premium/i.test(name)) score += 40;
  if (/enhanced/i.test(name)) score += 35;
  if (/^google/i.test(name)) score += 30;
  if (GOOD_APPLE.test(name)) score += 10;
  if (STANDARD_EDGE.test(name)) score += 3;
  if (CHILD_VOICE.test(name)) score -= 30;
  if (/online/i.test(name)) score += 5;
  if (!voice.localService) score += 5;
  if (/espeak/i.test(name)) score -= 40;
  if (OLD_MACINTALK.test(name)) score -= 60;
  if (NOVELTY.test(name)) score -= 100;
  if (voice.default) score += 2;
  return score;
}

/** The best English voice, or null when the browser has none. */
export function pickCustomerVoice<T extends VoiceInfo>(voices: readonly T[]): T | null {
  let best: T | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const voice of voices) {
    const score = scoreVoice(voice);
    if (score > bestScore) {
      best = voice;
      bestScore = score;
    }
  }
  return best;
}

/** Slower speech for beginners, faster for the angry customers of levels 4 and 5. */
export const SPEECH_RATE_BY_LEVEL: Record<1 | 2 | 3 | 4 | 5, number> = {
  1: 0.9,
  2: 0.95,
  3: 1,
  4: 1.05,
  5: 1.1,
};

export function speechRateFor(difficulty: number): number {
  return SPEECH_RATE_BY_LEVEL[difficulty as 1 | 2 | 3 | 4 | 5] ?? 1;
}
