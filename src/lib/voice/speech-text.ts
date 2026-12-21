import { MAX_AGENT_MESSAGE_LENGTH } from "@/lib/game/constants";

// Pure text helpers for the voice layer (v1.2.0). No browser APIs here, so they
// run in unit tests.

/** Joins pieces of recognized speech with single spaces. */
export function joinTranscript(parts: readonly string[]): string {
  return parts
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ");
}

type RecognitionResultLike = { readonly isFinal: boolean; readonly [index: number]: { readonly transcript: string } };

/**
 * Reads the result list of one recognition session (the Web Speech API returns every
 * result of the session on each event) and splits it into final and interim text.
 */
export function readRecognitionResults(results: ArrayLike<RecognitionResultLike>): { final: string; interim: string } {
  const final: string[] = [];
  const interim: string[] = [];
  for (let i = 0; i < results.length; i++) {
    const result = results[i];
    const transcript = result?.[0]?.transcript ?? "";
    (result?.isFinal ? final : interim).push(transcript);
  }
  return { final: joinTranscript(final), interim: joinTranscript(interim) };
}

/**
 * Turns what the recognizer heard into the agent's message: single spaces, a capital
 * first letter and at most MAX_AGENT_MESSAGE_LENGTH characters (cut at a word).
 * Punctuation is left as the browser wrote it; the evaluator doesn't grade it.
 */
export function formatSpokenText(text: string, maxLength = MAX_AGENT_MESSAGE_LENGTH): string {
  let result = joinTranscript([text]);
  if (result.length > maxLength) {
    const cut = result.slice(0, maxLength);
    const lastSpace = cut.lastIndexOf(" ");
    result = (lastSpace > maxLength / 2 ? cut.slice(0, lastSpace) : cut).trim();
  }
  return result.charAt(0).toUpperCase() + result.slice(1);
}

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu;

/**
 * Removes what a voice shouldn't read aloud: [stage directions], markdown symbols and
 * emoji. The customer prompt already forbids them; this is a safety net.
 */
export function cleanForSpeech(text: string): string {
  return text
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/[*_#`~]+/g, "")
    .replace(EMOJI, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Words that end with a period but don't end a sentence ("Mr. Smith", "5 p.m. today"). */
const ABBREVIATIONS = new Set([
  "mr",
  "mrs",
  "ms",
  "dr",
  "prof",
  "sr",
  "jr",
  "st",
  "mt",
  "vs",
  "e.g",
  "i.e",
  "a.m",
  "p.m",
]);

function endsWithAbbreviation(textBeforeDot: string): boolean {
  const word = /([A-Za-z.]+)$/.exec(textBeforeDot)?.[1]?.replace(/\.+$/, "").toLowerCase();
  if (!word) return false;
  return word.length === 1 || ABBREVIATIONS.has(word);
}

/**
 * Takes the sentences of `text` (the customer's reply so far, which only grows)
 * that are complete after position `from`, so the browser can start speaking before
 * the whole reply arrives. With `final`, the unfinished rest is returned too.
 * `next` is where the next call should continue.
 */
export function takeSentences(text: string, from = 0, final = false): { sentences: string[]; next: number } {
  const sentences: string[] = [];
  let start = from;
  const boundary = /[.!?…]+["'”’)\]]*(?=\s)/g;
  boundary.lastIndex = from;
  for (let match = boundary.exec(text); match; match = boundary.exec(text)) {
    const end = match.index + match[0].length;
    if (match[0] === "." && endsWithAbbreviation(text.slice(start, match.index))) continue;
    const sentence = cleanForSpeech(text.slice(start, end));
    if (sentence) sentences.push(sentence);
    start = end;
  }
  if (final) {
    const rest = cleanForSpeech(text.slice(start));
    if (rest) sentences.push(rest);
    start = text.length;
  }
  return { sentences, next: start };
}
