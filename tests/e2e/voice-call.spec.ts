import { expect, test, type Page } from "@playwright/test";
import { E2E_INVITE_CODE, register, say, uniqueName } from "./fixtures";

// v1.2.0: calls by voice. The browser's speech recognition and speech synthesis are
// replaced by fakes, so the test decides what the "microphone" hears and records what
// the customer's voice says. The AI is the mock, as in every e2e test.

/**
 * Plain JavaScript that runs in the page before the app (a string, so the test
 * compiler can't add helpers that don't exist in the browser).
 *   window.__fakeVoice.say(text, isFinal)  the microphone hears text (interim or final)
 *   window.__fakeVoice.spoken              sentences the customer's voice has said
 *   window.__fakeVoice.denyNext = true     the next microphone start is refused
 */
const FAKE_VOICE_SCRIPT = `
(() => {
  const recognitions = [];
  const state = {
    spoken: [],
    denyNext: false,
    say(text, isFinal) {
      const final = isFinal !== false;
      const active = recognitions.filter((r) => r.listening).pop();
      if (!active) throw new Error("The microphone isn't listening");
      const last = active.results[active.results.length - 1];
      if (last && !last.isFinal) active.results.pop();
      const result = [{ transcript: text, confidence: 0.9 }];
      result.isFinal = final;
      active.results.push(result);
      if (active.onresult) active.onresult({ results: active.results });
    },
  };

  function FakeRecognition() {
    this.lang = "";
    this.continuous = false;
    this.interimResults = false;
    this.maxAlternatives = 1;
    this.listening = false;
    this.results = [];
    this.onresult = null;
    this.onerror = null;
    this.onend = null;
  }
  FakeRecognition.prototype.start = function () {
    const self = this;
    if (state.denyNext) {
      state.denyNext = false;
      setTimeout(() => {
        if (self.onerror) self.onerror({ error: "not-allowed" });
        if (self.onend) self.onend();
      }, 10);
      return;
    }
    self.listening = true;
    recognitions.push(self);
  };
  FakeRecognition.prototype.stop = function () {
    const self = this;
    setTimeout(() => {
      self.listening = false;
      if (self.onend) self.onend();
    }, 50);
  };
  FakeRecognition.prototype.abort = function () {
    const self = this;
    self.listening = false;
    setTimeout(() => {
      if (self.onend) self.onend();
    }, 0);
  };

  function FakeUtterance(text) {
    this.text = text || "";
    this.lang = "";
    this.rate = 1;
    this.pitch = 1;
    this.volume = 1;
    this.voice = null;
    this.onstart = null;
    this.onend = null;
    this.onerror = null;
  }

  const voices = [
    { name: "Microsoft David - English (United States)", lang: "en-US", localService: true, default: true, voiceURI: "david" },
    { name: "Google US English", lang: "en-US", localService: false, default: false, voiceURI: "google-us" },
  ];
  const synth = {
    speaking: false,
    pending: false,
    paused: false,
    getVoices: () => voices,
    speak(utterance) {
      state.spoken.push(utterance.text);
      setTimeout(() => {
        if (utterance.onstart) utterance.onstart();
        setTimeout(() => {
          if (utterance.onend) utterance.onend();
        }, 20);
      }, 10);
    },
    cancel() {},
    pause() {},
    resume() {},
    addEventListener() {},
    removeEventListener() {},
  };

  const define = (name, value) => Object.defineProperty(window, name, { value, configurable: true, writable: true });
  define("SpeechRecognition", FakeRecognition);
  define("webkitSpeechRecognition", FakeRecognition);
  define("SpeechSynthesisUtterance", FakeUtterance);
  define("speechSynthesis", synth);
  define("__fakeVoice", state);
})();
`;

/** A browser without speech recognition (like Firefox): the voice still talks, the agent types. */
const NO_RECOGNITION_SCRIPT = `
Object.defineProperty(window, "SpeechRecognition", { value: undefined, configurable: true, writable: true });
Object.defineProperty(window, "webkitSpeechRecognition", { value: undefined, configurable: true, writable: true });
`;

type FakeVoice = { spoken: string[]; denyNext: boolean; say: (text: string, isFinal: boolean) => void };
type WithFakeVoice = { __fakeVoice: FakeVoice };

/** Everything the customer's voice has said, as one string. */
function spoken(page: Page) {
  return page.evaluate(() => (window as unknown as WithFakeVoice).__fakeVoice.spoken.join(" "));
}

function hear(page: Page, text: string, isFinal = true) {
  return page.evaluate((arg) => (window as unknown as WithFakeVoice).__fakeVoice.say(arg.text, arg.isFinal), {
    text,
    isFinal,
  });
}

/** "End call" is disabled while a reply streams in, so this waits for the whole reply. */
async function waitForReplyEnd(page: Page) {
  await expect(page.getByRole("button", { name: "End call" })).toBeEnabled();
}

/** Taps the microphone, "says" the text, taps again and waits for the whole customer reply. */
async function speak(page: Page, text: string) {
  const replies = page.locator('[data-role="customer"]');
  const before = await replies.count();
  await page.getByRole("button", { name: "Talk", exact: true }).click();
  const live = page.getByTestId("live-transcript");
  await expect(live).toContainText("Listening…");
  await hear(page, text.slice(0, 12), false);
  await expect(live).toContainText(text.slice(0, 12));
  await hear(page, text);
  await page.getByRole("button", { name: "Done talking" }).click();
  await expect(replies).toHaveCount(before + 1);
  await expect(page.getByText("Customer is speaking…")).toHaveCount(0);
  await expect(replies.last()).not.toBeEmpty();
  await expect(live).toHaveCount(0);
  await waitForReplyEnd(page);
}

async function startCall(page: Page) {
  await register(page, {
    code: E2E_INVITE_CODE,
    username: uniqueName("voice"),
    displayName: "Diego Voz",
    password: "Voice-pass-2026",
  });
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/play");
  await page.getByTestId("scenario-telecom-address-change").getByRole("button", { name: "Start call" }).click();
  await expect(page.getByTestId("call-connected")).toBeVisible();
}

test("the agent talks with the microphone and hears the customer", async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(FAKE_VOICE_SCRIPT);
  await startCall(page);

  await expect(page.getByTestId("voice-notice")).toBeVisible();
  await expect(page.getByTestId("customer-voice-toggle")).toHaveAttribute("title", "Customer voice: Google US English");

  await speak(page, "thank you for calling skylink mobile my name is diego how can i help you today");
  await expect(page.getByTestId("voice-notice")).toHaveCount(0);
  const firstAgentLine = page.locator('[data-role="agent"]').first();
  await expect(firstAgentLine).toHaveAttribute("data-input-mode", "voice");
  await expect(firstAgentLine).toContainText("Thank you for calling skylink mobile");

  // The reply is read aloud sentence by sentence; together the sentences are the whole reply.
  const reply = ((await page.locator('[data-role="customer"]').last().textContent()) ?? "").trim();
  await expect.poll(() => spoken(page)).toBe(reply.replace(/\s+/g, " "));

  await speak(page, "i am sorry for the problem can i have you account number to verify your identity");
  await expect(page.getByTestId("turn-counter")).toHaveText("2/20 messages");

  // Muted, the reply only arrives as text. Typed turns still work during a voice call.
  const beforeMute = await spoken(page);
  await page.getByRole("button", { name: "Mute the customer" }).click();
  await say(page, "Thank you. What is your new address?");
  await waitForReplyEnd(page);
  expect(await spoken(page)).toBe(beforeMute);
  await page.getByRole("button", { name: "Unmute the customer" }).click();

  await speak(page, "is there anything else i can help you with");
  await expect.poll(() => spoken(page)).not.toBe(beforeMute);

  await page.getByRole("button", { name: "End call" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "End call" }).click();
  await expect(page).toHaveURL(/\/call\/[^/]+\/results/, { timeout: 30_000 });

  const transcript = page.getByTestId("transcript");
  await expect(transcript.locator('[data-input-mode="voice"]')).toHaveCount(3);
  await expect(transcript.locator('[data-input-mode="text"]')).toHaveCount(5);
  // Grammar still counts in spoken lines; capitalization and punctuation don't.
  await expect(page.getByTestId("corrections")).toContainText("your account");
  await expect(page.getByTestId("corrections")).not.toContainText("capital letter");
  await expect(page.getByTestId("protocol-closing")).toHaveAttribute("data-done", "true");
});

test("explains what to do when the microphone is blocked, and typing still works", async ({ page }) => {
  await page.addInitScript(FAKE_VOICE_SCRIPT);
  await startCall(page);

  await page.evaluate(() => {
    (window as unknown as WithFakeVoice).__fakeVoice.denyNext = true;
  });
  await page.getByRole("button", { name: "Talk", exact: true }).click();
  await expect(page.getByText("Microphone access is blocked.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Talk", exact: true })).toBeEnabled();

  await say(page, "Thank you for calling SkyLink Mobile, my name is Diego.");
  await expect(page.getByTestId("turn-counter")).toHaveText("1/20 messages");
  await waitForReplyEnd(page);
});

test("without speech recognition the agent types and the customer still talks", async ({ page }) => {
  await page.addInitScript(FAKE_VOICE_SCRIPT);
  await page.addInitScript(NO_RECOGNITION_SCRIPT);
  await startCall(page);

  await expect(page.getByTestId("voice-unsupported")).toBeVisible();
  await expect(page.getByTestId("mic-button")).toHaveCount(0);
  await expect(page.getByTestId("voice-notice")).toHaveCount(0);

  await say(page, "Thank you for calling SkyLink Mobile, my name is Diego.");
  await waitForReplyEnd(page);
  await expect.poll(() => spoken(page)).not.toBe("");
});
