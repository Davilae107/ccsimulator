"use client";

import { Headset, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { Explainer } from "./explainer";
import { ACTS, ACT_LENGTH, DURATION, actIndexAt, actProgress, actStart } from "./timeline";

declare global {
  interface Window {
    __explainerReady?: boolean;
    __explainerDone?: boolean;
    /** Record mode only: draws the frame for time t and resolves after it is on screen. */
    __explainerSeek?: (t: number) => Promise<void>;
  }
}

export type PlayerVariant = "embed" | "page" | "record";

/**
 * Plays the Three.js explainer. "embed" and "page" loop with controls; "record" plays
 * once without controls (used by `npm run media` to make the video) and can be frozen
 * on a given second to take still images.
 */
export function HowItWorksPlayer({
  variant = "embed",
  startAt = 0,
  freeze = false,
}: {
  variant?: PlayerVariant;
  startAt?: number;
  freeze?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const record = variant === "record";
  // This component only renders in the browser (see how-it-works-lazy.tsx), so matchMedia is safe here.
  const [reducedMotion] = useState(() => !record && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const initialAct = actIndexAt(startAt);
  const initialPlaying = !freeze && !reducedMotion;
  // With reduced motion, show the finished state of the step instead of animating it.
  const initialTime = reducedMotion ? actStart(initialAct) + ACT_LENGTH - 0.8 : startAt;

  const explainerRef = useRef<Explainer | null>(null);
  const timeRef = useRef(initialTime);
  const playingRef = useRef(initialPlaying);
  const visibleRef = useRef(true);
  const actRef = useRef(initialAct);
  const [act, setAct] = useState(initialAct);
  const [playing, setPlaying] = useState(initialPlaying);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let disposed = false;
    let frame = 0;
    let resizeObserver: ResizeObserver | null = null;
    let intersectionObserver: IntersectionObserver | null = null;

    (async () => {
      const { createExplainer } = await import("./explainer");
      await document.fonts.ready;
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (disposed || !canvas || !container) return;

      let explainer: Explainer;
      try {
        explainer = createExplainer(canvas, { parallax: !record, captionSpace: record });
      } catch (error) {
        console.warn("WebGL is not available, showing still images instead.", error);
        setFailed(true);
        return;
      }
      explainerRef.current = explainer;

      const resize = () => {
        const rect = container.getBoundingClientRect();
        explainer.resize(rect.width, rect.height);
      };
      resize();
      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(container);

      if (variant === "embed") {
        intersectionObserver = new IntersectionObserver(([entry]) => (visibleRef.current = entry.isIntersecting));
        intersectionObserver.observe(container);
      }

      const draw = (t: number) => {
        explainer.render(t);
        const index = actIndexAt(t);
        if (index !== actRef.current) {
          actRef.current = index;
          setAct(index);
        }
        progressRefs.current.forEach((el, i) => {
          if (!el) return;
          const value = i < index ? 1 : i === index ? actProgress(t) : 0;
          el.style.transform = `scaleX(${value})`;
        });
      };

      if (record) {
        // Frame-by-frame capture for the video (see tests/media/explainer.media.ts).
        window.__explainerSeek = (t: number) => {
          playingRef.current = false;
          timeRef.current = t;
          draw(t);
          return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        };
      }

      let last = performance.now();
      const tick = (now: number) => {
        frame = requestAnimationFrame(tick);
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        if (!visibleRef.current) return;

        if (playingRef.current) {
          let t = timeRef.current + dt;
          if (t >= DURATION) {
            if (record) {
              t = DURATION - 0.001;
              playingRef.current = false;
              window.__explainerDone = true;
            } else {
              t %= DURATION;
            }
          }
          timeRef.current = t;
        }

        draw(timeRef.current);
        window.__explainerReady = true;
      };
      frame = requestAnimationFrame(tick);
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      explainerRef.current?.dispose();
      explainerRef.current = null;
    };
    // The scene is created once; later changes go through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function togglePlay() {
    playingRef.current = !playingRef.current;
    setPlaying(playingRef.current);
  }

  function jumpTo(index: number) {
    // When paused, show the finished state of the step; when playing, start it over.
    timeRef.current = playingRef.current ? actStart(index) + 0.01 : actStart(index) + ACT_LENGTH - 0.8;
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    explainerRef.current?.setPointer(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -(((event.clientY - rect.top) / rect.height) * 2 - 1),
    );
  }

  const current = ACTS[act];
  const stage = (
    <div
      ref={containerRef}
      onPointerMove={record ? undefined : onPointerMove}
      onPointerLeave={() => explainerRef.current?.setPointer(0, 0)}
      className={cn(
        "relative overflow-hidden bg-gradient-to-br from-indigo-50 via-white to-sky-100",
        record ? "h-screen w-screen" : "aspect-video w-full rounded-2xl border",
      )}
      data-testid="how-it-works-stage"
      data-act={current.id}
    >
      {failed ? (
        // Still frames captured by `npm run media`, used when WebGL is not available.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/media/how-it-works/step-${act + 1}.png`}
          alt={`${current.title}: ${current.text}`}
          className="h-full w-full object-cover"
        />
      ) : (
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden />
      )}

      {record && (
        <>
          <div className="absolute top-8 left-10 max-w-xl">
            <p className="text-sm font-semibold tracking-widest text-primary uppercase">
              Step {act + 1} of {ACTS.length}
            </p>
            <h2 className="mt-1 text-4xl font-bold tracking-tight">{current.title}</h2>
            <p className="mt-2 text-lg text-muted-foreground">{current.text}</p>
          </div>
          <div className="absolute top-8 right-10 flex items-center gap-2 text-lg font-semibold">
            <Headset className="size-6 text-primary" /> CC Simulator
          </div>
          <div className="absolute inset-x-10 bottom-6 flex gap-2">
            {ACTS.map((a, i) => (
              <span key={a.id} className="h-1.5 flex-1 overflow-hidden rounded-full bg-primary/15">
                <span
                  ref={(el) => {
                    progressRefs.current[i] = el;
                  }}
                  className="block h-full origin-left rounded-full bg-primary"
                  style={{ transform: "scaleX(0)" }}
                />
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );

  if (record) return stage;

  return (
    <div className="grid gap-4">
      {stage}
      <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-start">
        <button
          type="button"
          onClick={togglePlay}
          className="flex size-10 items-center justify-center rounded-full border bg-background hover:bg-muted"
          aria-label={playing ? "Pause animation" : "Play animation"}
        >
          {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
        </button>
        <ol className="grid gap-2 sm:grid-cols-3">
          {ACTS.map((a, i) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => jumpTo(i)}
                aria-current={i === act ? "step" : undefined}
                className={cn(
                  "w-full rounded-xl border bg-background p-3 text-left transition-colors",
                  i === act ? "border-primary/40 shadow-sm" : "opacity-70 hover:opacity-100",
                )}
              >
                <span className="text-xs font-semibold text-primary">Step {i + 1}</span>
                <span className="block font-medium">{a.title}</span>
                <span className="mt-2 block h-1 overflow-hidden rounded-full bg-muted">
                  <span
                    ref={(el) => {
                      progressRefs.current[i] = el;
                    }}
                    className="block h-full origin-left rounded-full bg-primary"
                    style={{ transform: "scaleX(0)" }}
                  />
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <p className="text-muted-foreground" aria-live="polite">
        <span className="font-medium text-foreground">{current.title}.</span> {current.text}
      </p>
    </div>
  );
}
