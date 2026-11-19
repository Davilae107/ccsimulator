import { cn } from "@/lib/utils";

export function Transcript({
  messages,
  agentName,
}: {
  messages: { id: string; role: "agent" | "customer"; content: string }[];
  agentName: string;
}) {
  if (messages.length === 0) return <p className="text-sm text-muted-foreground">No messages.</p>;
  return (
    <ol className="grid gap-2" data-testid="transcript">
      {messages.map((m) => (
        <li key={m.id} className={cn("rounded-lg px-3 py-2 text-sm", m.role === "agent" ? "bg-primary/5" : "bg-muted")}>
          <span className="mr-2 text-xs font-semibold text-muted-foreground uppercase">
            {m.role === "agent" ? agentName : "Customer"}
          </span>
          {m.content}
        </li>
      ))}
    </ol>
  );
}
