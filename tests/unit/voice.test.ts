import { afterEach, describe, expect, it, vi } from "vitest";
import { agentMessageSchema } from "@/lib/validation";
import { CustomerVoice, type SpeechPlayer } from "@/lib/voice/customer-voice";
import {
  mapRecognitionError,
  PushToTalk,
  type PushToTalkOptions,
  type RecognitionLike,
} from "@/lib/voice/push-to-talk";
import {
  cleanForSpeech,
  formatSpokenText,
  joinTranscript,
  readRecognitionResults,
  takeSentences,
} from "@/lib/voice/speech-text";
import { pickCustomerVoice, scoreVoice, speechRateFor, type VoiceInfo } from "@/lib/voice/voices";

// Voice layer (v1.2.0). The browser APIs are replaced by fakes, so these tests
// run in Node without a microphone or speakers.

afterEach(() => {
  vi.useRealTimers();
});

function result(transcript: string, isFinal: boolean) {
  return Object.assign([{ transcript }], { isFinal });
}

describe("recognized speech", () => {
  it("joins final and interim results with single spaces", () => {
    expect(
      readRecognitionResults([result("thank you for", true), result(" calling ", true), result("how", false)]),
    ).toEqual({ final: "thank you for calling", interim: "how" });
    expect(joinTranscript(["  a ", "", "b  c"])).toBe("a b c");
  });

  it("formats the agent's spoken message: capital first letter, no extra spaces", () => {
    expect(formatSpokenText("  thank you   for calling skylink ")).toBe("Thank you for calling skylink");
    expect(formatSpokenText("   ")).toBe("");
  });

  it("cuts very long speech at a word so it fits the message limit", () => {
    const text = formatSpokenText("account ".repeat(200), 1000);
    expect(text.length).toBeLessThanOrEqual(1000);
    expect(text).toMatch(/account$/);
  });
});

describe("sentences for the customer's voice", () => {
  it("returns the complete sentences and where the unfinished part starts", () => {
    expect(takeSentences("Hi, this is Maria. I moved")).toEqual({ sentences: ["Hi, this is Maria."], next: 18 });
    expect(takeSentences("Hi, this is Maria. I moved", 0, true).sentences).toEqual(["Hi, this is Maria.", "I moved"]);
  });

  it("continues where the previous call stopped, as the reply streams in", () => {
    const first = takeSentences("One. Two. Thr");
    expect(first.sentences).toEqual(["One.", "Two."]);
    expect(takeSentences("One. Two. Three. Fo", first.next).sentences).toEqual(["Three."]);
  });

  it("waits for the space after a period, so 3.5 is not split", () => {
    expect(takeSentences("It costs 3.").sentences).toEqual([]);
    expect(takeSentences("It costs 3.5 dollars. Okay").sentences).toEqual(["It costs 3.5 dollars."]);
  });

  it("doesn't split after abbreviations like Mr. or p.m.", () => {
    expect(takeSentences("Mr. Smith called at 5 p.m. yesterday. He was angry. ").sentences).toEqual([
      "Mr. Smith called at 5 p.m. yesterday.",
      "He was angry.",
    ]);
  });

  it("handles ellipses, questions, exclamations and closing quotes", () => {
    expect(takeSentences('Let me check... yes! Is that "okay?" Sure', 0, true).sentences).toEqual([
      "Let me check...",
      "yes!",
      'Is that "okay?"',
      "Sure",
    ]);
  });

  it("drops stage directions, markdown and emoji that a voice would read aloud", () => {
    expect(cleanForSpeech("I'm *really* upset [sighs] 😠")).toBe("I'm really upset");
    expect(takeSentences("[pause] Okay. ", 0, true).sentences).toEqual(["Okay."]);
  });
});

describe("customer voice choice", () => {
  const voice = (name: string, lang: string, extra: Partial<VoiceInfo> = {}): VoiceInfo => ({
    name,
    lang,
    localService: true,
    default: false,
    voiceURI: name,
    ...extra,
  });

  it("prefers neural voices: Edge's natural voices, then Chrome's Google voice, then local ones", () => {
    const voices = [
      voice("Microsoft David - English (United States)", "en-US", { default: true }),
      voice("Google US English", "en-US", { localService: false }),
      voice("Microsoft Ana Online (Natural) - English (United States)", "en-US", { localService: false }),
      voice("Microsoft Aria Online (Natural) - English (United States)", "en-US", { localService: false }),
      voice("Google español", "es-ES", { localService: false }),
    ];
    expect(pickCustomerVoice(voices)?.name).toBe("Microsoft Aria Online (Natural) - English (United States)");
    expect(pickCustomerVoice(voices.filter((v) => !v.name.includes("Natural")))?.name).toBe("Google US English");
  });

  it("skips novelty and robotic voices on Apple devices", () => {
    const voices = [voice("Albert", "en-US"), voice("Bad News", "en-US"), voice("Fred", "en-US", { default: true })];
    expect(pickCustomerVoice([...voices, voice("Samantha", "en-US")])?.name).toBe("Samantha");
    expect(pickCustomerVoice([...voices, voice("Samantha", "en-US"), voice("Ava (Premium)", "en-US")])?.name).toBe(
      "Ava (Premium)",
    );
  });

  it("prefers US English, then British, and never picks another language", () => {
    expect(pickCustomerVoice([voice("Moira", "en-IE"), voice("Daniel", "en-GB")])?.name).toBe("Daniel");
    expect(scoreVoice(voice("English United States", "en_US"))).toBeGreaterThan(scoreVoice(voice("Karen", "en-AU")));
    expect(pickCustomerVoice([voice("Paulina", "es-MX"), voice("Thomas", "fr-FR")])).toBeNull();
    expect(pickCustomerVoice([])).toBeNull();
  });

  it("speaks slower for beginners and faster for levels 4 and 5", () => {
    expect([1, 2, 3, 4, 5].map(speechRateFor)).toEqual([0.9, 0.95, 1, 1.05, 1.1]);
    expect(speechRateFor(9)).toBe(1);
  });
});

class FakeRecognition implements RecognitionLike {
  static instances: FakeRecognition[] = [];
  static failStart = false;
  lang = "";
  continuous = false;
  interimResults = false;
  maxAlternatives = 0;
  onresult: RecognitionLike["onresult"] = null;
  onerror: RecognitionLike["onerror"] = null;
  onend: RecognitionLike["onend"] = null;
  started = false;
  stopped = false;
  aborted = false;
  private results: ReturnType<typeof result>[] = [];

  constructor() {
    FakeRecognition.instances.push(this);
  }

  start() {
    if (FakeRecognition.failStart) throw new Error("InvalidStateError");
    this.started = true;
  }

  stop() {
    this.stopped = true;
  }

  abort() {
    this.aborted = true;
  }

  /** The browser heard something: interim results get replaced, final ones stay. */
  hear(transcript: string, isFinal: boolean) {
    if (this.results.at(-1)?.isFinal === false) this.results.pop();
    this.results.push(result(transcript, isFinal));
    this.onresult?.({ results: this.results });
  }

  fail(error: string) {
    this.onerror?.({ error });
  }

  end() {
    this.onend?.();
  }
}

function pushToTalk(options: Partial<PushToTalkOptions> = {}) {
  FakeRecognition.instances = [];
  FakeRecognition.failStart = false;
  const texts: string[] = [];
  const ptt = new PushToTalk({ Recognition: FakeRecognition, onText: (text) => texts.push(text), ...options });
  return { ptt, texts, current: () => FakeRecognition.instances.at(-1)! };
}

describe("push to talk", () => {
  it("listens in English with live results and returns the text after the second tap", async () => {
    const { ptt, texts, current } = pushToTalk();
    const listening = ptt.listen();
    const recognition = current();
    expect(recognition).toMatchObject({ started: true, lang: "en-US", continuous: true, interimResults: true });

    recognition.hear("thank you for", false);
    recognition.hear("thank you for calling", true);
    recognition.hear("how can", false);
    expect(texts.at(-1)).toBe("thank you for calling how can");

    ptt.finish();
    expect(recognition.stopped).toBe(true);
    recognition.hear("how can I help you", true);
    recognition.end();
    await expect(listening).resolves.toEqual({ status: "done", text: "thank you for calling how can I help you" });
  });

  it("restarts when the browser stops by itself after a silence and keeps what was heard", async () => {
    const { ptt, current } = pushToTalk();
    const listening = ptt.listen();
    const first = current();
    first.hear("my name is Ana", true);
    first.end();

    const second = current();
    expect(second).not.toBe(first);
    expect(second.started).toBe(true);
    second.hear("how can I help you", true);
    ptt.finish();
    second.end();
    await expect(listening).resolves.toEqual({ status: "done", text: "my name is Ana how can I help you" });
  });

  it('keeps listening after "no-speech" and "aborted"', async () => {
    const { ptt, current } = pushToTalk();
    const listening = ptt.listen();
    current().fail("no-speech");
    current().end();
    current().fail("aborted");
    current().hear("hello", true);
    ptt.finish();
    current().end();
    await expect(listening).resolves.toEqual({ status: "done", text: "hello" });
  });

  it.each([
    ["not-allowed", "not-allowed"],
    ["audio-capture", "no-microphone"],
    ["network", "network"],
    ["service-not-allowed", "unsupported"],
    ["language-not-supported", "unsupported"],
    ["something-new", "failed"],
  ] as const)('reports "%s" as "%s" and stops the microphone', async (code, error) => {
    expect(mapRecognitionError(code)).toBe(error);
    const { ptt, current } = pushToTalk();
    const listening = ptt.listen();
    const recognition = current();
    recognition.fail(code);
    await expect(listening).resolves.toEqual({ status: "error", error, text: "" });
    expect(recognition.aborted).toBe(true);
    recognition.end();
    expect(FakeRecognition.instances).toHaveLength(1);
  });

  it("ends with what was heard when an automatic restart fails", async () => {
    const { ptt, current } = pushToTalk();
    const listening = ptt.listen();
    current().hear("hello there", true);
    current().end();
    current().fail("not-allowed");
    await expect(listening).resolves.toEqual({ status: "done", text: "hello there" });
  });

  it("stops restarting after maxRestarts", async () => {
    const { ptt, current } = pushToTalk({ maxRestarts: 2 });
    const listening = ptt.listen();
    current().hear("one", true);
    current().end();
    current().end();
    current().end();
    await expect(listening).resolves.toEqual({ status: "done", text: "one" });
    expect(FakeRecognition.instances).toHaveLength(3);
  });

  it("abort() drops the text", async () => {
    const { ptt, current } = pushToTalk();
    const listening = ptt.listen();
    current().hear("hello", false);
    ptt.abort();
    await expect(listening).resolves.toEqual({ status: "aborted" });
    expect(current().aborted).toBe(true);
    expect(ptt.listening).toBe(false);
  });

  it("keeps the text when the browser never ends after the second tap", async () => {
    vi.useFakeTimers();
    const { ptt, current } = pushToTalk({ finishTimeoutMs: 1000 });
    const listening = ptt.listen();
    current().hear("hello", false);
    ptt.finish();
    vi.advanceTimersByTime(1000);
    await expect(listening).resolves.toEqual({ status: "done", text: "hello" });
  });

  it("reports the browser as unsupported when recognition can't start", async () => {
    const { ptt } = pushToTalk();
    FakeRecognition.failStart = true;
    await expect(ptt.listen()).resolves.toEqual({ status: "error", error: "unsupported", text: "" });
  });

  it("listens phrase by phrase when continuous mode is off (Android)", async () => {
    const { ptt, current } = pushToTalk({ continuous: false });
    const listening = ptt.listen();
    expect(current().continuous).toBe(false);
    current().hear("first phrase", true);
    current().end();
    current().hear("second phrase", true);
    current().end();
    ptt.finish();
    current().end();
    await expect(listening).resolves.toEqual({ status: "done", text: "first phrase second phrase" });
  });
});

const GOOGLE_US: VoiceInfo = {
  name: "Google US English",
  lang: "en-US",
  localService: false,
  default: false,
  voiceURI: "Google US English",
};
const DAVID: VoiceInfo = {
  name: "Microsoft David - English (United States)",
  lang: "en-US",
  localService: true,
  default: true,
  voiceURI: "david",
};

class FakePlayer implements SpeechPlayer {
  spoken: { text: string; voice: string | null; rate: number }[] = [];
  handlers: { onStart: () => void; onEnd: () => void }[] = [];
  cancels = 0;

  constructor(private readonly list: VoiceInfo[] = [DAVID, GOOGLE_US]) {}

  voices() {
    return this.list;
  }

  speak(text: string, options: { voice: VoiceInfo | null; rate: number; onStart: () => void; onEnd: () => void }) {
    this.spoken.push({ text, voice: options.voice?.name ?? null, rate: options.rate });
    this.handlers.push(options);
  }

  cancel() {
    this.cancels++;
  }
}

function customerVoice(player = new FakePlayer(), rate?: number) {
  const changes: boolean[] = [];
  const voice = new CustomerVoice({ player, rate, onSpeakingChange: (speaking) => changes.push(speaking) });
  return { voice, player, changes };
}

describe("customer voice", () => {
  it("speaks each sentence as soon as it is complete, with the best voice and the level's rate", () => {
    const { voice, player } = customerVoice(new FakePlayer(), 0.9);
    voice.begin();
    voice.update("Hi, this is Maria");
    expect(player.spoken).toEqual([]);
    voice.update("Hi, this is Maria. I moved last");
    expect(player.spoken.map((s) => s.text)).toEqual(["Hi, this is Maria."]);
    voice.update("Hi, this is Maria. I moved last week. Can you");
    voice.finish("Hi, this is Maria. I moved last week. Can you help me?");
    expect(player.spoken).toEqual([
      { text: "Hi, this is Maria.", voice: "Google US English", rate: 0.9 },
      { text: "I moved last week.", voice: "Google US English", rate: 0.9 },
      { text: "Can you help me?", voice: "Google US English", rate: 0.9 },
    ]);
  });

  it("is speaking until the last sentence ends", () => {
    const { voice, player, changes } = customerVoice();
    voice.begin();
    voice.finish("One. Two.");
    expect(changes).toEqual([true]);
    player.handlers[0].onStart();
    player.handlers[0].onEnd();
    expect(changes).toEqual([true]);
    player.handlers[1].onEnd();
    expect(changes).toEqual([true, false]);
  });

  it("cancel() stops the voice, silences the rest of the reply and ignores late events", () => {
    const { voice, player, changes } = customerVoice();
    voice.begin();
    voice.update("One. Two");
    voice.cancel();
    expect(player.cancels).toBe(1);
    expect(changes).toEqual([true, false]);
    voice.finish("One. Two. Three.");
    expect(player.spoken.map((s) => s.text)).toEqual(["One."]);
    player.handlers[0].onEnd();
    expect(changes).toEqual([true, false]);
  });

  it("a new reply stops the previous one", () => {
    const { voice, player } = customerVoice();
    voice.begin();
    voice.update("One. Two. ");
    voice.begin();
    expect(player.cancels).toBe(1);
    voice.finish("Three.");
    expect(player.spoken.map((s) => s.text)).toEqual(["One.", "Two.", "Three."]);
  });

  it("stays silent when the browser has no English voice", () => {
    const spanish: VoiceInfo = { name: "Sabina", lang: "es-MX", localService: true, default: true, voiceURI: "s" };
    const { voice, player } = customerVoice(new FakePlayer([spanish]));
    voice.begin();
    voice.finish("Hello. How are you?");
    expect(player.spoken).toEqual([]);
  });

  it("uses the browser's default voice while the voice list hasn't loaded", () => {
    const { voice, player } = customerVoice(new FakePlayer([]));
    voice.begin();
    voice.finish("Hello.");
    expect(player.spoken).toEqual([{ text: "Hello.", voice: null, rate: 1 }]);
  });

  it("doesn't stay speaking forever if the browser never ends the sentence", () => {
    vi.useFakeTimers();
    const { voice, changes } = customerVoice();
    voice.begin();
    voice.finish("Hello there, I need some help.");
    expect(changes).toEqual([true]);
    vi.advanceTimersByTime(60_000);
    expect(changes).toEqual([true, false]);
  });
});

describe("agent message body", () => {
  it('defaults to typed text and accepts "voice"', () => {
    expect(agentMessageSchema.parse({ content: " Hi " })).toEqual({ content: "Hi", inputMode: "text" });
    expect(agentMessageSchema.parse({ content: "Hi", inputMode: "voice" }).inputMode).toBe("voice");
    expect(agentMessageSchema.safeParse({ content: "Hi", inputMode: "video" }).success).toBe(false);
  });
});
