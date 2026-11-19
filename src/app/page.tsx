import Link from "next/link";
import { Headset, Languages, MessageSquareText, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";

const FEATURES = [
  {
    icon: MessageSquareText,
    title: "Realistic calls",
    text: "An AI customer with a real problem, from patient beginners to angry experts.",
  },
  {
    icon: Languages,
    title: "Instant corrections",
    text: "See every mistake next to its correction, with more professional phrases. Traducción al español incluida.",
  },
  {
    icon: Trophy,
    title: "Level up",
    text: "Earn XP, CC Coins and badges, climb the career ranks and the rankings.",
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-10 sm:py-16">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-semibold">
          <Headset className="size-5 text-primary" />
          CC Simulator
        </div>
        <Button asChild variant="ghost">
          <Link href="/login">Log in</Link>
        </Button>
      </header>

      <section className="mt-16 flex flex-col items-center text-center sm:mt-24">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">CC Simulator</h1>
        <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
          Practice call center English. You are the agent, an AI plays the customer, and after every call you get a
          score, your mistakes corrected and better phrases to use next time.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Button asChild size="lg">
            <Link href="/register">I have an invitation code</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/login">Log in</Link>
          </Button>
        </div>
      </section>

      <section className="mt-16 grid gap-4 sm:mt-24 sm:grid-cols-3">
        {FEATURES.map((f) => (
          <div key={f.title} className="rounded-xl border bg-background p-5">
            <f.icon className="size-6 text-primary" />
            <h2 className="mt-3 font-semibold">{f.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
