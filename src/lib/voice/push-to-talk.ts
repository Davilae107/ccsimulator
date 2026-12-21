import { joinTranscript, readRecognitionResults } from "./speech-text";

// Push-to-talk over the browser's speech recognition (Web Speech API), v1.2.0.
// The agent taps once to talk and again to send. The browser does the recognition
// (Chrome with Google's service, Safari with Apple's); the app only gets the text.

type RecognitionResults = Parameters<typeof readRecognitionResults>[0];

/** The parts of the Web Speech API's SpeechRecognition that push-to-talk uses. */
export interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { readonly results: RecognitionResults }) => void) | null;
  onerror: ((event: { readonly error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export type RecognitionConstructor = new () => RecognitionLike;

/** The browser's SpeechRecognition constructor (prefixed in Chrome and Safari), or null. */
export function getRecognitionConstructor(scope: object = globalThis): RecognitionConstructor | null {
  const w = scope as { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type PushToTalkError = "not-allowed" | "no-microphone" | "network" | "unsupported" | "failed";

/** Maps a Web Speech API error code. null means it isn't fatal and listening goes on. */
export function mapRecognitionError(code: string): PushToTalkError | null {
  switch (code) {
    case "no-speech":
    case "aborted":
      return null;
    case "not-allowed":
      return "not-allowed";
    case "audio-capture":
      return "no-microphone";
    case "network":
      return "network";
    // Safari reports this when Dictation is off; Chromium builds without the service too.
    case "service-not-allowed":
    case "language-not-supported":
      return "unsupported";
    default:
      return "failed";
  }
}

export type ListenResult =
  { status: "done"; text: string } | { status: "aborted" } | { status: "error"; error: PushToTalkError; text: string };

export type PushToTalkOptions = {
  Recognition: RecognitionConstructor;
  lang?: string;
  /** false on Android, where continuous mode repeats text: there it listens phrase by phrase. */
  continuous?: boolean;
  /** Everything heard so far, on every update. */
  onText?: (text: string) => void;
  /** The browser stops by itself after a silence; it is restarted up to this many times per turn. */
  maxRestarts?: number;
  /** How long finish() waits for the last results before it gives up and keeps what it has. */
  finishTimeoutMs?: number;
};

/**
 * One agent turn by voice. listen() starts the microphone and resolves when the turn
 * ends: with the text after finish(), "aborted" after abort(), or with an error.
 */
export class PushToTalk {
  private recognition: RecognitionLike | null = null;
  private committed: string[] = [];
  private session = { final: "", interim: "" };
  private stopping = false;
  private restarts = 0;
  private resolveListen: ((result: ListenResult) => void) | null = null;
  private pending: Promise<ListenResult> | null = null;
  private finishTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly options: PushToTalkOptions) {}

  get listening(): boolean {
    return this.pending !== null;
  }

  /** Everything heard in this turn: earlier sessions plus the final and interim results of the current one. */
  get text(): string {
    return joinTranscript([...this.committed, this.session.final, this.session.interim]);
  }

  listen(): Promise<ListenResult> {
    if (this.pending) return this.pending;
    this.committed = [];
    this.session = { final: "", interim: "" };
    this.stopping = false;
    this.restarts = 0;
    this.pending = new Promise<ListenResult>((resolve) => {
      this.resolveListen = resolve;
    });
    const pending = this.pending;
    this.open();
    return pending;
  }

  /** The agent tapped again: stop and keep the text once the browser sends its last results. */
  finish(): void {
    if (!this.pending || this.stopping) return;
    this.stopping = true;
    const recognition = this.recognition;
    if (!recognition) {
      this.settle({ status: "done", text: this.text });
      return;
    }
    this.finishTimer = setTimeout(
      () => this.settle({ status: "done", text: this.text }),
      this.options.finishTimeoutMs ?? 4000,
    );
    try {
      recognition.stop();
    } catch {
      this.settle({ status: "done", text: this.text });
    }
  }

  /** Stop and drop the text (the call ended or the page closed). */
  abort(): void {
    if (this.pending) this.settle({ status: "aborted" });
  }

  private open(): void {
    const recognition = new this.options.Recognition();
    recognition.lang = this.options.lang ?? "en-US";
    recognition.continuous = this.options.continuous ?? true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      if (this.recognition !== recognition) return;
      this.session = readRecognitionResults(event.results);
      this.options.onText?.(this.text);
    };
    recognition.onerror = (event) => {
      if (this.recognition !== recognition) return;
      const error = mapRecognitionError(event.error);
      if (!error) return;
      // A failed automatic restart (iOS can refuse them) ends the turn with what was heard.
      if (this.restarts > 0) this.settle({ status: "done", text: this.text });
      else this.settle({ status: "error", error, text: this.text });
    };
    recognition.onend = () => {
      if (this.recognition !== recognition) return;
      this.recognition = null;
      this.commitSession();
      if (!this.stopping && this.restarts < (this.options.maxRestarts ?? 30)) {
        this.restarts++;
        this.open();
        return;
      }
      this.settle({ status: "done", text: this.text });
    };

    this.recognition = recognition;
    try {
      recognition.start();
    } catch {
      if (this.restarts > 0) this.settle({ status: "done", text: this.text });
      else this.settle({ status: "error", error: "unsupported", text: "" });
    }
  }

  private commitSession(): void {
    const heard = joinTranscript([this.session.final, this.session.interim]);
    if (heard) this.committed.push(heard);
    this.session = { final: "", interim: "" };
  }

  private settle(result: ListenResult): void {
    const resolve = this.resolveListen;
    if (!resolve) return;
    this.resolveListen = null;
    this.pending = null;
    if (this.finishTimer) clearTimeout(this.finishTimer);
    this.finishTimer = null;

    const recognition = this.recognition;
    this.recognition = null;
    if (recognition) {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try {
        recognition.abort();
      } catch {
        // Already stopped.
      }
    }
    resolve(result);
  }
}
