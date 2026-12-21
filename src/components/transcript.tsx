import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";

export function Transcript({
  messages,
  agentName,
}: {
  messages: { id: string; role: "agent" | "customer"; content: string; inputMode?: "text" | "voice" }[];
  agentName: string;
}) {
  if (messages.length === 0) return <p className="text-sm text-muted-foreground">No messages.</p>;
  return (
    <ol className="grid gap-2" data-testid="transcript">
      {messages.map((m) => {
        const spoken = m.role === "agent" && m.inputMode === "voice";
        return (
          <li
            key={m.id}
            data-input-mode={spoken ? "voice" : "text"}
            className={cn("rounded-lg px-3 py-2 text-sm", m.role === "agent" ? "bg-primary/5" : "bg-muted")}
          >
            <span className="mr-2 inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground uppercase">
              {m.role === "agent" ? agentName : "Customer"}
              {spoken && (
                <>
                  <Mic className="size-3" aria-hidden />
                  <span className="sr-only">(spoken)</span>
                </>
              )}
            </span>
            {m.content}
          </li>
        );
      })}
    </ol>
  );
}
