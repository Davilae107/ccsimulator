import type { SpeechPlayer } from "./customer-voice";
import { getRecognitionConstructor } from "./push-to-talk";
import { pickCustomerVoice } from "./voices";

// Browser side of the voice layer (v1.2.0): feature checks and the speechSynthesis
// adapter. Everything returns "not available" on the server.

export function speechRecognitionAvailable(): boolean {
  return typeof window !== "undefined" && getRecognitionConstructor(window) !== null;
}

export function speechSynthesisAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance === "function"
  );
}

/** Android Chrome repeats text in continuous recognition, so it listens phrase by phrase there. */
export function isAndroid(): boolean {
  return typeof navigator !== "undefined" && /android/i.test(navigator.userAgent);
}

/** For useSyncExternalStore: the browser loads its voices after the page, then fires "voiceschanged". */
export function subscribeToVoices(onChange: () => void): () => void {
  if (!speechSynthesisAvailable()) return () => {};
  window.speechSynthesis.addEventListener("voiceschanged", onChange);
  return () => window.speechSynthesis.removeEventListener("voiceschanged", onChange);
}

/** Name of the voice the customer will use, or null if it isn't known yet. */
export function currentCustomerVoiceName(): string | null {
  if (!speechSynthesisAvailable()) return null;
  return pickCustomerVoice(window.speechSynthesis.getVoices())?.name ?? null;
}

export function browserSpeechPlayer(): SpeechPlayer | null {
  if (!speechSynthesisAvailable()) return null;
  const synth = window.speechSynthesis;
  // Chrome stops firing events for utterances that get garbage collected, so keep them.
  const live = new Set<SpeechSynthesisUtterance>();
  return {
    voices: () => synth.getVoices(),
    speak(text, { voice, rate, onStart, onEnd }) {
      const utterance = new SpeechSynthesisUtterance(text);
      // The voice comes from synth.getVoices(), so it is a real SpeechSynthesisVoice.
      if (voice) utterance.voice = voice as SpeechSynthesisVoice;
      utterance.lang = voice?.lang ?? "en-US";
      utterance.rate = rate;
      const end = () => {
        live.delete(utterance);
        onEnd();
      };
      utterance.onstart = () => onStart();
      utterance.onend = end;
      utterance.onerror = end;
      live.add(utterance);
      synth.speak(utterance);
    },
    cancel() {
      live.clear();
      synth.cancel();
    },
  };
}
