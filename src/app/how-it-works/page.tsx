import type { Metadata } from "next";
import Link from "next/link";
import { HowItWorks } from "@/components/how-it-works/how-it-works-lazy";
import { ExplainerVideo, GameplayVideo } from "@/components/media-gallery";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { MEDIA } from "@/lib/media";
import pkg from "../../../package.json";

export const metadata: Metadata = {
  title: "How it works",
  description: "See how a CC Simulator call works: the call, the evaluation and the rewards.",
};

export default async function HowItWorksPage({ searchParams }: PageProps<"/how-it-works">) {
  const params = await searchParams;

  // ?record=1 shows only the animation, as used by `npm run media` to record the video.
  // &t=<seconds>&freeze=1 stops it on one frame for still images.
  if (params.record === "1") {
    const t = Number(params.t);
    return <HowItWorks variant="record" startAt={Number.isFinite(t) ? t : 0} freeze={params.freeze === "1"} />;
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-10">
      <SiteHeader />

      <section className="mt-12 grid gap-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">How CC Simulator works</h1>
          <p className="mt-2 max-w-3xl text-lg text-muted-foreground">
            You play the call center agent. An AI plays the customer. Every call ends with a correction of your English
            and rewards that unlock harder customers.
          </p>
        </div>
        <HowItWorks variant="page" />
      </section>

      <section className="mt-16 grid gap-8 lg:grid-cols-2">
        <div className="grid gap-3">
          <h2 className="text-xl font-semibold">The animation as a video</h2>
          <ExplainerVideo />
          <a
            href={MEDIA.explainerVideo.mp4}
            download
            className="text-sm text-primary underline-offset-4 hover:underline"
          >
            Download the video (MP4)
          </a>
        </div>
        <div className="grid gap-3">
          <h2 className="text-xl font-semibold">A real call, start to finish</h2>
          <GameplayVideo />
          <a
            href={MEDIA.gameplayVideo.mp4}
            download
            className="text-sm text-primary underline-offset-4 hover:underline"
          >
            Download the video (MP4)
          </a>
        </div>
      </section>

      <section className="mt-16 grid gap-4 sm:grid-cols-3">
        {[
          ["1", "Pick a scenario", "Levels follow the CEFR scale. You start at level 1 (A2) as a Trainee."],
          ["2", "Talk and hang up", "Up to 20 messages per call. End the call when the customer is happy."],
          ["3", "Learn and repeat", "Read the corrections, translate them if you need to, and take the next call."],
        ].map(([n, title, text]) => (
          <div key={n} className="rounded-2xl border border-primary/10 bg-card p-5 shadow-sm shadow-primary/5">
            <span className="flex size-8 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
              {n}
            </span>
            <h3 className="mt-3 font-semibold">{title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{text}</p>
          </div>
        ))}
      </section>

      <div className="mt-12 flex justify-center">
        <Button asChild size="lg">
          <Link href="/register">I have an invitation code</Link>
        </Button>
      </div>

      <SiteFooter version={pkg.version} />
    </main>
  );
}
