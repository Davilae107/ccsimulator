"use client";

import dynamic from "next/dynamic";

// Three.js is loaded only in the browser and only where the explainer is shown.
export const HowItWorks = dynamic(() => import("./how-it-works-player").then((m) => m.HowItWorksPlayer), {
  ssr: false,
  loading: () => <div className="aspect-video w-full animate-pulse rounded-2xl border bg-muted" />,
});
