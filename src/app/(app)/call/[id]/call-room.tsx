"use client";

import { Loader2, PhoneOff, Send, UserRound } from "lucide-react";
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
import { endCallAction } from "../actions";

type Message = { id: string; role: "agent" | "customer"; content: string; pending?: boolean };

type Brief = { title: string; company: string; industry: string; level: string; goals: string[] };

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

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  const limitReached = turns >= maxTurns;
  const canSend = !streaming && !ending && !limitReached && input.trim().length > 0;

  async function send() {
    const content = input.trim();
    if (!content || streaming || limitReached) return;
    setError(null);
    setStreaming(true);
    setInput("");
    const localId = `local-${Date.now()}`;
    setMessages((m) => [
      ...m,
      { id: localId, role: "agent", content },
      { id: `${localId}-reply`, role: "customer", content: "", pending: true },
    ]);
    setTurns((t) => t + 1);

    const undo = (message: string) => {
      setMessages((m) => m.filter((msg) => msg.id !== localId && msg.id !== `${localId}-reply`));
      setTurns((t) => t - 1);
      setInput(content);
      setError(message);
    };

    try {
      const res = await fetch(`/api/calls/${callId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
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
      }
      text += decoder.decode();
      if (!text.trim()) {
        undo("The customer didn't answer (connection problem). Please send your message again.");
        return;
      }
      setMessages((m) =>
        m.map((msg) => (msg.id === `${localId}-reply` ? { ...msg, content: text.trim(), pending: false } : msg)),
      );
    } catch {
      undo("Connection problem. Please send your message again.");
    } finally {
      setStreaming(false);
    }
  }

  function endCall() {
    startEnding(async () => {
      const result = await endCallAction(callId);
      if (result && !result.ok) setError(result.error);
    });
  }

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
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground" data-testid="turn-counter">
              {turns}/{maxTurns} messages
            </span>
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
          {messages.length === 0 && (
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
                className={cn(
                  "max-w-[80%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap",
                  m.role === "agent"
                    ? "rounded-br-sm bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                    : "rounded-bl-sm bg-card shadow-sm ring-1 ring-border",
                )}
              >
                {m.content ||
                  (m.pending ? <span className="text-muted-foreground italic">Customer is speaking…</span> : null)}
              </div>
            </div>
          ))}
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
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void send();
                }
              }}
              placeholder={messages.length === 0 ? "Greet the customer…" : "Type your answer…"}
              aria-label="Your message"
              maxLength={1000}
              rows={2}
              disabled={ending || limitReached}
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
