import Link from "next/link";
import { ArrowRight, Languages, MessageSquareText, Trophy } from "lucide-react";
import { HowItWorks } from "@/components/how-it-works/how-it-works-lazy";
import { GameplayVideo, ScreenshotGallery } from "@/components/media-gallery";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import pkg from "../../package.json";

const FEATURES = [
  {
    icon: MessageSquareText,
    title: "Realistic calls",
    text: "An AI customer with a real problem, from patient beginners to angry experts.",
    tone: "bg-primary/10 text-primary",
  },
  {
    icon: Languages,
    title: "Instant corrections",
    text: "See every mistake next to its correction, with more professional phrases. Traducción al español incluida.",
    tone: "bg-emerald-100 text-emerald-600",
  },
  {
    icon: Trophy,
    title: "Level up",
    text: "Earn XP, CC Coins and badges, climb the career ranks and the rankings.",
    tone: "bg-amber-100 text-amber-600",
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-10 sm:py-14">
      <SiteHeader />

      <section className="mt-16 flex flex-col items-center text-center sm:mt-20">
        <h1 className="bg-linear-to-r from-primary to-violet-500 bg-clip-text text-4xl font-bold tracking-tight text-transparent sm:text-5xl">
          CC Simulator
        </h1>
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

      <section className="mt-16 grid gap-4 sm:mt-20 sm:grid-cols-3">
        {FEATURES.map((f) => (
          <div key={f.title} className="rounded-2xl border border-primary/10 bg-card p-5 shadow-sm shadow-primary/5">
            <span aria-hidden className={`flex size-11 items-center justify-center rounded-xl ${f.tone}`}>
              <f.icon className="size-6" />
            </span>
            <h2 className="mt-3 font-semibold">{f.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
          </div>
        ))}
      </section>

      <section id="how-it-works" className="mt-20 grid gap-6" aria-labelledby="how-it-works-title">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="how-it-works-title" className="text-2xl font-semibold sm:text-3xl">
              How it works
            </h2>
            <p className="mt-1 text-muted-foreground">One call, three steps. Move your mouse over the scene.</p>
          </div>
          <Button asChild variant="link" className="px-0">
            <Link href="/how-it-works">
              Full screen and video <ArrowRight />
            </Link>
          </Button>
        </div>
        <HowItWorks variant="embed" />
      </section>

      <section className="mt-20 grid gap-6" aria-labelledby="real-call-title">
        <div>
          <h2 id="real-call-title" className="text-2xl font-semibold sm:text-3xl">
            Watch a real call
          </h2>
          <p className="mt-1 text-muted-foreground">
            A Trainee takes a level 1 call, gets the evaluation, translates it and ranks up to Junior Agent.
          </p>
        </div>
        <GameplayVideo />
      </section>

      <section className="mt-20 grid gap-6" aria-labelledby="screens-title">
        <div>
          <h2 id="screens-title" className="text-2xl font-semibold sm:text-3xl">
            Inside the game
          </h2>
          <p className="mt-1 text-muted-foreground">Click a screen to see it full size.</p>
        </div>
        <ScreenshotGallery />
      </section>

      <section className="relative mt-20 flex flex-col items-center gap-4 overflow-hidden rounded-2xl bg-linear-to-br from-primary via-indigo-500 to-violet-500 p-8 text-center text-primary-foreground shadow-lg shadow-primary/20">
        <div aria-hidden className="pointer-events-none absolute -top-20 -left-10 size-60 rounded-full bg-white/10" />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-12 -bottom-24 size-56 rounded-full bg-white/10"
        />
        <h2 className="relative text-2xl font-semibold">Ready for your first customer?</h2>
        <p className="relative max-w-xl text-primary-foreground/85">
          Ask your academy for an invitation code and start with level 1.
        </p>
        <Button asChild size="lg" className="relative bg-card text-primary shadow-md hover:bg-card/90">
          <Link href="/register">Create my account</Link>
        </Button>
      </section>

      <SiteFooter version={pkg.version} />
    </main>
  );
}
