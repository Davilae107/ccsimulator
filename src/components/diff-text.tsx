import { diffWords } from "diff";

/**
 * Shows the agent's sentence and its correction with the changed words
 * highlighted (RF-16): removed words in red, added words in green.
 */
export function DiffText({ original, corrected }: { original: string; corrected: string }) {
  const parts = diffWords(original, corrected);
  return (
    <div className="grid gap-1 text-sm">
      <p data-testid="diff-original">
        <span className="mr-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">You said</span>
        {parts
          .filter((p) => !p.added)
          .map((p, i) =>
            p.removed ? (
              <del
                key={i}
                className="rounded bg-red-100 px-0.5 text-red-700 decoration-red-500 dark:bg-red-950 dark:text-red-300"
              >
                {p.value}
              </del>
            ) : (
              <span key={i}>{p.value}</span>
            ),
          )}
      </p>
      <p data-testid="diff-corrected">
        <span className="mr-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">Better</span>
        {parts
          .filter((p) => !p.removed)
          .map((p, i) =>
            p.added ? (
              <ins
                key={i}
                className="rounded bg-emerald-100 px-0.5 text-emerald-800 no-underline dark:bg-emerald-950 dark:text-emerald-300"
              >
                {p.value}
              </ins>
            ) : (
              <span key={i}>{p.value}</span>
            ),
          )}
      </p>
    </div>
  );
}
