import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";

export function SiteHeader() {
  return (
    <header className="flex items-center justify-between gap-4">
      <Link href="/" className="flex items-center gap-2 font-semibold">
        <BrandMark />
        CC Simulator
      </Link>
      <nav className="flex items-center gap-1">
        <Button asChild variant="ghost">
          <Link href="/how-it-works">How it works</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/login">Log in</Link>
        </Button>
      </nav>
    </header>
  );
}

export function SiteFooter({ version }: { version: string }) {
  return (
    <footer className="mt-20 flex flex-wrap items-center justify-between gap-2 border-t border-primary/10 pt-6 text-sm text-muted-foreground">
      <span>CC Simulator v{version}</span>
      <span>Practice call center English with an AI customer.</span>
    </footer>
  );
}
