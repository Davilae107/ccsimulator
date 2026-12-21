import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";

// Offline stand-in for the real models (AI_PROVIDER="mock"). It lets the whole
// app, the e2e tests and local demos run without an API key or any cost.

type CallOptions = Parameters<MockLanguageModelV4["doGenerate"]>[0];
type Prompt = CallOptions["prompt"];

export type MockRole = "customer" | "evaluator" | "translator";

function partText(part: unknown): string {
  if (part && typeof part === "object" && "type" in part && part.type === "text" && "text" in part) {
    return String(part.text);
  }
  return "";
}

function systemText(prompt: Prompt): string {
  return prompt
    .filter((m) => m.role === "system")
    .map((m) => (typeof m.content === "string" ? m.content : ""))
    .join("\n");
}

function userTexts(prompt: Prompt): string[] {
  return prompt
    .filter((m) => m.role === "user")
    .map((m) => (Array.isArray(m.content) ? m.content.map(partText).join("") : ""));
}

function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

function usageFor(prompt: Prompt, output: string) {
  const input = estimateTokens(JSON.stringify(prompt));
  const out = estimateTokens(output);
  return {
    inputTokens: { total: input, noCache: input, cacheRead: 0, cacheWrite: 0 },
    outputTokens: { total: out, text: out, reasoning: 0 },
  };
}

const finishReason = { unified: "stop" as const, raw: "stop" };

function customerReply(prompt: Prompt): string {
  const system = systemText(prompt);
  const name = /^Your name: (.+)$/m.exec(system)?.[1]?.trim() ?? "Alex";
  const problem = /^Your problem: (.+)$/m.exec(system)?.[1]?.trim() ?? "I have a problem with my account.";
  const turn = userTexts(prompt).length;
  const lastAgent = (userTexts(prompt).at(-1) ?? "").toLowerCase();

  if (/anything else/.test(lastAgent)) return "No, that's all. Thank you for your help. Goodbye!";
  if (/(account|number|date of birth|verify|name|zip|pnr|order|email)/.test(lastAgent) && turn > 1) {
    return "Sure. Let me check... yes, I have it here. Is that okay?";
  }
  const replies = [
    `Hi, this is ${name}. ${problem.split(". ")[0].replace(/^You /, "I ")}.`,
    "Okay. What do you need from me?",
    "Alright, thank you. How long will that take?",
    "That sounds good. Thanks for explaining.",
    "Perfect. I think that solves my problem.",
  ];
  return replies[Math.min(turn - 1, replies.length - 1)] ?? replies[0];
}

/** Agent lines of the transcript. "spoken" lines were said out loud (label "AGENT (spoken)"). */
function agentLines(prompt: Prompt): { text: string; spoken: boolean }[] {
  const text = userTexts(prompt).join("\n");
  return [...text.matchAll(/^\[#\d+ AGENT( \(spoken\))?\]: (.*)$/gm)].map((m) => ({
    text: m[2],
    spoken: Boolean(m[1]),
  }));
}

function evaluatorJson(prompt: Prompt): string {
  const lines = agentLines(prompt);
  const all = lines
    .map((l) => l.text)
    .join(" ")
    .toLowerCase();
  const corrections: Array<Record<string, string>> = [];
  const betterPhrases: Array<Record<string, string>> = [];

  for (const { text: line, spoken } of lines) {
    if (/\byou account\b/i.test(line)) {
      corrections.push({
        original: line,
        corrected: line.replace(/\byou account\b/gi, "your account"),
        category: "grammar",
        explanation: PHRASES.possessive[0],
      });
    } else if (!spoken && /(^|\s)i(\s|$)/.test(line)) {
      // Like the real evaluator, capitalization isn't graded in spoken lines.
      corrections.push({
        original: line,
        corrected: line.replace(/(^|\s)i(\s|$)/g, "$1I$2"),
        category: "grammar",
        explanation: PHRASES.capitalI[0],
      });
    }
    if (/\bsorry\b/i.test(line) && !/apologi/i.test(line)) {
      betterPhrases.push({
        original: "Sorry",
        suggestion: "I apologize for the inconvenience",
        why: PHRASES.professional[0],
      });
    }
  }

  const checklist = {
    greeting: /(thank you for calling|my name is|this is)/.test(all),
    identityVerification: /(verify|account number|date of birth|security|zip|pnr|order number)/.test(all),
    summary: /(to summarize|so, |just to confirm|to confirm)/.test(all),
    closing: /anything else/.test(all),
  };
  const protocol = Object.values(checklist).filter(Boolean).length * 25;
  const grammar = Math.max(40, 92 - corrections.length * 12);

  const summary = [
    checklist.greeting ? PHRASES.greetingDone : PHRASES.greetingMissing,
    checklist.identityVerification ? PHRASES.verificationDone : PHRASES.verificationMissing,
    checklist.summary ? PHRASES.summaryDone : PHRASES.summaryMissing,
    checklist.closing ? PHRASES.closingDone : PHRASES.closingMissing,
    ...(corrections.length > 0 ? [PHRASES.checkCorrections] : []),
  ]
    .map(([en]) => en)
    .join(" ");

  return JSON.stringify({
    scores: { grammar, vocabulary: 78, empathy: 74, protocol, resolution: 80 },
    corrections,
    betterPhrases,
    protocolChecklist: checklist,
    strengths: [PHRASES.politeTone[0]],
    improvements: [checklist.closing ? PHRASES.useName[0] : PHRASES.closeWith[0]],
    summary,
  });
}

// English feedback written by the mock evaluator and its Spanish translation, so the
// translated view shows real Spanish in demos. Unknown text gets an "[ES]" prefix.
const PHRASES = {
  greetingDone: [
    "You greeted the customer with your name and the company name.",
    "Saludaste al cliente con tu nombre y el de la empresa.",
  ],
  greetingMissing: [
    "Start by greeting the customer with your name and the company name.",
    "Empieza saludando al cliente con tu nombre y el de la empresa.",
  ],
  verificationDone: ["You verified the customer's identity.", "Verificaste la identidad del cliente."],
  verificationMissing: ["Remember to verify the customer's identity.", "Recuerda verificar la identidad del cliente."],
  summaryDone: ["You summarized the solution clearly.", "Resumiste la solución con claridad."],
  summaryMissing: ["Summarize the solution before closing.", "Resume la solución antes de cerrar."],
  closingDone: ["You closed the call professionally.", "Cerraste la llamada de forma profesional."],
  closingMissing: [
    'Close with "Is there anything else I can help you with?"',
    'Cierra con "Is there anything else I can help you with?"',
  ],
  checkCorrections: ["Check the grammar corrections below.", "Revisa las correcciones de gramática abajo."],
  politeTone: ["You kept a polite tone during the call.", "Mantuviste un tono cortés durante la llamada."],
  useName: ["Use the customer's name more often.", "Usa el nombre del cliente con más frecuencia."],
  closeWith: [
    'Close the call with "Is there anything else I can help you with?"',
    'Cierra la llamada con "Is there anything else I can help you with?"',
  ],
  possessive: ["Use the possessive 'your' before a noun.", "Usa el posesivo 'your' antes de un sustantivo."],
  capitalI: [
    "The pronoun 'I' is always written with a capital letter.",
    "El pronombre 'I' siempre se escribe con mayúscula.",
  ],
  professional: ["More professional and empathetic.", "Más profesional y empático."],
} as const;

function translateKnown(text: string): string {
  let result = text;
  for (const [en, es] of Object.values(PHRASES)) result = result.split(en).join(es);
  return result === text ? `[ES] ${text}` : result;
}

function translatorJson(prompt: Prompt): string {
  const text = userTexts(prompt).join("\n");
  const raw = /<content>([\s\S]*)<\/content>/.exec(text)?.[1] ?? "{}";
  const data = JSON.parse(raw) as Record<string, unknown>;
  const translate = (value: unknown): unknown => {
    if (typeof value === "string") return translateKnown(value);
    if (Array.isArray(value)) return value.map(translate);
    if (value && typeof value === "object") {
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, translate(v)]));
    }
    return value;
  };
  return JSON.stringify(translate(data));
}

export function createMockModel(role: MockRole, modelId: string): MockLanguageModelV4 {
  const respond = (prompt: Prompt) =>
    role === "customer" ? customerReply(prompt) : role === "evaluator" ? evaluatorJson(prompt) : translatorJson(prompt);

  return new MockLanguageModelV4({
    provider: "mock",
    modelId,
    doGenerate: async (options) => {
      const text = respond(options.prompt);
      return {
        content: [{ type: "text", text }],
        finishReason,
        usage: usageFor(options.prompt, text),
        warnings: [],
      };
    },
    doStream: async (options) => {
      const text = respond(options.prompt);
      const words = text.split(/(?<=\s)/);
      return {
        stream: simulateReadableStream({
          initialDelayInMs: 150,
          chunkDelayInMs: 25,
          chunks: [
            { type: "stream-start" as const, warnings: [] },
            { type: "text-start" as const, id: "t1" },
            ...words.map((delta) => ({ type: "text-delta" as const, id: "t1", delta })),
            { type: "text-end" as const, id: "t1" },
            { type: "finish" as const, finishReason, usage: usageFor(options.prompt, text) },
          ],
        }),
      };
    },
  });
}
