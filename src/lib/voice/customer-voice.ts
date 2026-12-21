import { takeSentences } from "./speech-text";
import { pickCustomerVoice, type VoiceInfo } from "./voices";

// Reads the customer's replies aloud (v1.2.0). It speaks sentence by sentence while
// the reply streams in, so the first words play before the whole reply arrives.

/** A text-to-speech engine. browserSpeechPlayer() wraps the browser's speechSynthesis. */
export interface SpeechPlayer {
  voices(): readonly VoiceInfo[];
  speak(text: string, options: { voice: VoiceInfo | null; rate: number; onStart: () => void; onEnd: () => void }): void;
  cancel(): void;
}

export type CustomerVoiceOptions = {
  player: SpeechPlayer;
  /** Speech rate; see speechRateFor(). */
  rate?: number;
  onSpeakingChange?: (speaking: boolean) => void;
};

/** Average speed of speech at rate 1, on the slow side so the watchdog doesn't cut a voice off. */
const CHARS_PER_SECOND = 12;
const WATCHDOG_SLACK_MS = 3000;

export class CustomerVoice {
  private voice: VoiceInfo | null = null;
  private noEnglishVoice = false;
  /** Only replies that started with begin() are spoken; cancel() silences the rest of the reply. */
  private active = false;
  private consumed = 0;
  /** Text of each utterance that is queued or playing, to estimate how long the voice still needs. */
  private queue: string[] = [];
  private generation = 0;
  private speaking = false;
  private watchdog: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly options: CustomerVoiceOptions) {}

  private get rate(): number {
    return this.options.rate ?? 1;
  }

  /** A new reply starts: stop anything still playing and pick the voice again (voices load late). */
  begin(): void {
    this.cancel();
    const voices = this.options.player.voices();
    this.voice = pickCustomerVoice(voices);
    // With no English voice the browser would read English with another language's voice.
    this.noEnglishVoice = voices.length > 0 && this.voice === null;
    this.consumed = 0;
    this.active = true;
  }

  /** The reply so far (it only grows): speaks the sentences that are complete. */
  update(text: string): void {
    this.take(text, false);
  }

  /** The complete reply: speaks what is left. */
  finish(text: string): void {
    this.take(text, true);
    this.active = false;
  }

  /** Stops the voice now (the agent talks over the customer, mutes it or ends the call). */
  cancel(): void {
    this.generation++;
    this.active = false;
    if (this.queue.length > 0) this.options.player.cancel();
    this.queue = [];
    this.clearWatchdog();
    this.setSpeaking(false);
  }

  dispose(): void {
    this.cancel();
  }

  private take(text: string, final: boolean): void {
    if (!this.active) return;
    const { sentences, next } = takeSentences(text, this.consumed, final);
    this.consumed = next;
    if (this.noEnglishVoice) return;
    for (const sentence of sentences) this.say(sentence);
  }

  private say(text: string): void {
    const generation = this.generation;
    this.queue.push(text);
    this.setSpeaking(true);
    this.armWatchdog();

    let ended = false;
    const onEnd = () => {
      if (ended || generation !== this.generation) return;
      ended = true;
      const index = this.queue.indexOf(text);
      if (index >= 0) this.queue.splice(index, 1);
      if (this.queue.length === 0) {
        this.clearWatchdog();
        this.setSpeaking(false);
      } else {
        this.armWatchdog();
      }
    };
    const onStart = () => {
      if (generation === this.generation) this.armWatchdog();
    };

    try {
      this.options.player.speak(text, { voice: this.voice, rate: this.rate, onStart, onEnd });
    } catch {
      onEnd();
    }
  }

  /** Some browsers never fire "end" (for example without audio output): don't stay "speaking" forever. */
  private armWatchdog(): void {
    this.clearWatchdog();
    const chars = this.queue.reduce((sum, text) => sum + text.length, 0);
    const ms = (chars / CHARS_PER_SECOND / this.rate) * 1000 + WATCHDOG_SLACK_MS;
    this.watchdog = setTimeout(() => {
      this.watchdog = null;
      this.generation++;
      this.queue = [];
      this.setSpeaking(false);
    }, ms);
  }

  private clearWatchdog(): void {
    if (this.watchdog) clearTimeout(this.watchdog);
    this.watchdog = null;
  }

  private setSpeaking(speaking: boolean): void {
    if (this.speaking === speaking) return;
    this.speaking = speaking;
    this.options.onSpeakingChange?.(speaking);
  }
}
