"use client";

import { AudioLines, Loader2, Mic, PhoneOff, Send, Square, UserRound, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { VOICE_PREFERENCES } from "@/lib/voice/preferences";
import type { PushToTalkError } from "@/lib/voice/push-to-talk";
import { formatSpokenText } from "@/lib/voice/speech-text";
import { speechRateFor } from "@/lib/voice/voices";
import { endCallAction } from "../actions";
import { useCustomerVoice, useHydrated, usePreference, usePushToTalk } from "./use-voice";

type InputMode = "text" | "voice";

type Message = { id: string; role: "agent" | "customer"; content: string; inputMode?: InputMode; pending?: boolean };

type Brief = { title: string; company: string; industry: string; level: string; difficulty: number; goals: string[] };

const MIC_ERRORS: Record<PushToTalkError, string> = {
  "not-allowed": "Microphone access is blocked. Allow it in your browser's site settings, or type your answer.",
  "no-microphone": "No microphone was found. Connect one, or type your answer.",
  network: "Voice input needs an internet connection. Check it, or type your answer.",
  unsupported:
    "Voice input isn't available in this browser. In Safari, turn on Dictation in the system settings, or use Chrome. You can always type.",
  failed: "Voice input stopped working. Tap the microphone and try again, or type your answer.",
};

const NOTHING_HEARD = "I didn't catch that. Tap the microphone and try again.";

function useElapsed(startedAt: string) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.floor((now - new Date(startedAt).getTime()) / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export function CallRoom(props: {
  callId: string;
  startedAt: string;
  agentName: string;
  maxTurns: number;
  initialTurns: number;
  initialMessages: Message[];
  brief: Brief;
}) {
  const { callId, maxTurns, brief } = props;
  const [messages, setMessages] = useState<Message[]>(props.initialMessages);
  const [turns, setTurns] = useState(props.initialTurns);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ending, startEnding] = useTransition();
  const elapsed = useElapsed(props.startedAt);
  const bottomRef = useRef<HTMLDivElement>(null);

  const hydrated = useHydrated();
  const [voicePreference, setVoicePreference] = usePreference(VOICE_PREFERENCES.customerVoice, "on");
  const [notice, setNotice] = usePreference(VOICE_PREFERENCES.notice, "");
  const customerVoiceOn = voicePreference !== "off";
  const voice = useCustomerVoice({ enabled: customerVoiceOn, rate: speechRateFor(brief.difficulty) });
  const mic = usePushToTalk();
  const micBusy = mic.state !== "idle";

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, mic.state, mic.liveText]);

  const limitReached = turns >= maxTurns;
  const canSend = !streaming && !ending && !limitReached && !micBusy && input.trim().length > 0;

  async function send(content: string, inputMode: InputMode) {
    if (!content || streaming || limitReached) return;
    setError(null);
    setStreaming(true);
    if (inputMode === "text") setInput("");
    const localId = `local-${Date.now()}`;
    setMessages((m) => [
      ...m,
      { id: localId, role: "agent", content, inputMode },
      { id: `${localId}-reply`, role: "customer", content: "", pending: true },
    ]);
    setTurns((t) => t + 1);
    // Talking over the customer stops their voice.
    voice.begin();

    const undo = (message: string) => {
      voice.cancel();
      setMessages((m) => m.filter((msg) => msg.id !== localId && msg.id !== `${localId}-reply`));
      setTurns((t) => t - 1);
      if (inputMode === "text") {
        setInput(content);
        setError(message);
      } else {
        setError(`${message} You said: “${content}”`);
      }
    };

    try {
      const res = await fetch(`/api/calls/${callId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, inputMode }),
      });
      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => null)) as { error?: string; code?: string } | null;
        undo(data?.error ?? "Could not send your message.");
        if (data?.code === "abandoned" || data?.code === "not_in_progress") window.location.reload();
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let text = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        text += decoder.decode(value, { stream: true });
        setMessages((m) => m.map((msg) => (msg.id === `${localId}-reply` ? { ...msg, content: text } : msg)));
        voice.update(text);
      }
      text += decoder.decode();
      if (!text.trim()) {
        undo("The customer didn't answer (connection problem). Please send your message again.");
        return;
      }
      voice.finish(text);
      setMessages((m) =>
        m.map((msg) => (msg.id === `${localId}-reply` ? { ...msg, content: text.trim(), pending: false } : msg)),
      );
    } catch {
      undo("Connection problem. Please send your message again.");
    } finally {
      setStreaming(false);
    }
  }

  /** First tap: listen. Second tap: send what was heard as a spoken turn. */
  async function toggleMic() {
    if (mic.state === "listening") {
      mic.finish();
      return;
    }
    if (micBusy || streaming || ending || limitReached) return;
    voice.cancel();
    setError(null);
    if (!notice) setNotice("seen");
    const result = await mic.listen();
    if (result.status === "aborted") return;
    if (result.status === "error") {
      setError(MIC_ERRORS[result.error]);
      return;
    }
    const text = formatSpokenText(result.text);
    if (!text) {
      setError(NOTHING_HEARD);
      return;
    }
    await send(text, "voice");
  }

  function endCall() {
    mic.abort();
    voice.cancel();
    startEnding(async () => {
      const result = await endCallAction(callId);
      if (result && !result.ok) setError(result.error);
    });
  }

  const micLabel =
    mic.state === "listening" ? "Done talking" : mic.state === "stopping" ? "Processing your voice" : "Talk";

  return (
    <div className="grid gap-4 lg:grid-cols-[18rem_1fr]">
      <aside className="order-2 lg:order-1">
        <Card size="sm">
          <CardHeader>
            <CardTitle>{brief.title}</CardTitle>
            <p className="text-sm text-muted-foreground">
              You are an agent at <strong>{brief.company}</strong> ({brief.industry}).
            </p>
            <Badge variant="outline" className="w-fit">
              {brief.level}
            </Badge>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            <div>
              <p className="font-medium">Goals</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-muted-foreground">
                {brief.goals.map((goal) => (
                  <li key={goal}>{goal}</li>
                ))}
              </ul>
            </div>
            <p className="rounded-lg bg-secondary p-2 text-xs text-secondary-foreground">
              Tip: start with “Thank you for calling {brief.company}, my name is {props.agentName}. How can I help you
              today?”
            </p>
          </CardContent>
        </Card>
      </aside>

      <Card className="order-1 flex min-h-[70vh] flex-col lg:order-2">
        <CardHeader className="flex flex-row items-center justify-between gap-2 border-b">
          <div className="flex items-center gap-2">
            <span className="relative flex size-2.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
            </span>
            <span className="font-medium" data-testid="call-connected">
              Call connected
            </span>
            <span className="font-mono text-sm text-muted-foreground">{elapsed}</span>
            {voice.speaking && (
              <span className="flex items-center text-primary" data-testid="customer-speaking">
                <AudioLines className="size-4 motion-safe:animate-pulse" aria-hidden />
                <span className="sr-only">Playing the customer&apos;s voice</span>
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground" data-testid="turn-counter">
              {turns}/{maxTurns} messages
            </span>
            {voice.supported && (
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setVoicePreference(customerVoiceOn ? "off" : "on")}
                aria-label={customerVoiceOn ? "Mute the customer" : "Unmute the customer"}
                title={
                  customerVoiceOn
                    ? `Customer voice: ${voice.voiceName ?? "browser default"}`
                    : "The customer's voice is off"
                }
                data-testid="customer-voice-toggle"
              >
                {customerVoiceOn ? <Volume2 /> : <VolumeX />}
              </Button>
            )}
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="destructive" size="sm" disabled={ending || streaming}>
                  <PhoneOff />
                  End call
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>End the call?</DialogTitle>
                  <DialogDescription>
                    {turns === 0
                      ? "You haven't said anything yet. The call will be closed without an evaluation."
                      : "Your call will be evaluated and you'll see your corrections."}
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button variant="outline">Keep talking</Button>
                  </DialogClose>
                  <Button variant="destructive" onClick={endCall} disabled={ending}>
                    {ending && <Loader2 className="animate-spin" />}
                    End call
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>

        <CardContent
          className="flex flex-1 flex-col gap-3 overflow-y-auto bg-muted/50 py-4"
          aria-live="polite"
          data-testid="chat"
        >
          {messages.length === 0 && !micBusy && (
            <p className="m-auto max-w-sm text-center text-sm text-muted-foreground">
              The customer is on the line. Greet them with your name and the company name.
            </p>
          )}
          {messages.map((m) => (
            <div key={m.id} className={cn("flex gap-2", m.role === "agent" ? "justify-end" : "justify-start")}>
              {m.role === "customer" && (
                <span className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
                  <UserRound className="size-4" />
                </span>
              )}
              <div
                data-role={m.role}
                data-input-mode={m.role === "agent" ? (m.inputMode ?? "text") : undefined}
                className={cn(
                  "max-w-[80%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap",
                  m.role === "agent"
                    ? "rounded-br-sm bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                    : "rounded-bl-sm bg-card shadow-sm ring-1 ring-border",
                )}
              >
                {m.role === "agent" && m.inputMode === "voice" && (
                  <>
                    <Mic className="mr-1 inline size-3 align-[-1px] opacity-75" aria-hidden />
                    <span className="sr-only">(spoken) </span>
                  </>
                )}
                {m.content ||
                  (m.pending ? <span className="text-muted-foreground italic">Customer is speaking…</span> : null)}
              </div>
            </div>
          ))}
          {micBusy && (
            // Interim results change many times per second: screen readers get the final message instead.
            <div className="flex justify-end" aria-live="off" data-testid="live-transcript">
              <div className="max-w-[80%] rounded-2xl rounded-br-sm border-2 border-dashed border-primary/40 bg-primary/5 px-3 py-2 text-sm">
                <span className="mb-0.5 flex items-center gap-1 text-xs font-medium text-primary">
                  <Mic className="size-3" aria-hidden />
                  {mic.state === "stopping" ? "Finishing…" : "Listening…"}
                </span>
                {mic.liveText ? (
                  <span>{mic.liveText}</span>
                ) : (
                  <span className="text-muted-foreground italic">Start speaking</span>
                )}
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </CardContent>

        <div className="grid gap-2 border-t p-3">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {limitReached && (
            <Alert>
              <AlertDescription>
                You reached the {maxTurns} message limit. End the call to get your evaluation.
              </AlertDescription>
            </Alert>
          )}
          {ending && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Evaluating your call… this can take a few seconds.
            </p>
          )}
          {mic.supported && !notice && (
            <div
              className="flex items-start gap-2 rounded-lg bg-secondary p-2 text-xs text-secondary-foreground"
              data-testid="voice-notice"
            >
              <Mic className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <p className="flex-1">
                Tap the microphone, speak, then tap it again to send. Your browser turns your voice into text with an
                online service (Google in Chrome, Microsoft in Edge, Apple in Safari). CC Simulator keeps only the text,
                never your audio.
              </p>
              <Button type="button" size="xs" variant="ghost" onClick={() => setNotice("seen")}>
                Got it
              </Button>
            </div>
          )}
          {hydrated && !mic.supported && (
            <p className="text-xs text-muted-foreground" data-testid="voice-unsupported">
              Voice input works in Chrome and Safari. In this browser, type your answers.
            </p>
          )}
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (canSend) void send(input.trim(), "text");
            }}
          >
            {mic.supported && (
              <Button
                type="button"
                size="icon-lg"
                variant={mic.state === "listening" ? "destructive" : "secondary"}
                className="relative rounded-full"
                onClick={() => void toggleMic()}
                disabled={mic.state === "stopping" || (!micBusy && (streaming || ending || limitReached))}
                aria-label={micLabel}
                title={micLabel}
                data-testid="mic-button"
                data-state={mic.state}
              >
                {mic.state === "stopping" ? (
                  <Loader2 className="animate-spin" />
                ) : mic.state === "listening" ? (
                  <Square className="fill-current" />
                ) : (
                  <Mic />
                )}
                {mic.state === "listening" && (
                  <span
                    className="pointer-events-none absolute inset-0 rounded-full ring-2 ring-destructive motion-safe:animate-ping"
                    aria-hidden
                  />
                )}
              </Button>
            )}
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (canSend) void send(input.trim(), "text");
                }
              }}
              placeholder={
                micBusy
                  ? "Listening… tap the microphone again to send"
                  : messages.length === 0
                    ? "Greet the customer…"
                    : "Type your answer…"
              }
              aria-label="Your message"
              maxLength={1000}
              rows={2}
              disabled={ending || limitReached || micBusy}
              className="min-h-11 resize-none"
            />
            <Button type="submit" size="icon-lg" disabled={!canSend} aria-label="Send">
              {streaming ? <Loader2 className="animate-spin" /> : <Send />}
            </Button>
          </form>
        </div>
      </Card>
    </div>
  );
}
