import { Headset } from "lucide-react";
import { cn } from "@/lib/utils";

/** The headset logo inside a colored rounded square, shown next to the app name. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-primary to-violet-500 text-primary-foreground shadow-sm shadow-primary/30",
        className,
      )}
    >
      <Headset className="size-4.5" />
    </span>
  );
}
