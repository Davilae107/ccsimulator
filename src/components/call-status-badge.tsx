import { Badge } from "@/components/ui/badge";

const LABELS = {
  in_progress: "In progress",
  completed: "Completed",
  abandoned: "Abandoned",
  eval_pending: "Evaluation pending",
} as const;

export function CallStatusBadge({ status }: { status: keyof typeof LABELS }) {
  const variant = status === "completed" ? "default" : status === "abandoned" ? "outline" : "secondary";
  return <Badge variant={variant}>{LABELS[status]}</Badge>;
}

export function scoreColor(score: number): string {
  if (score >= 80) return "text-emerald-600";
  if (score >= 60) return "text-amber-600";
  return "text-red-600";
}
