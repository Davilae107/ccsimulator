// Shared timeline for the "How it works" Three.js explainer (no Three.js imports here,
// so the captions and tests can use it without loading WebGL code).

export const ACT_LENGTH = 9;

export const ACTS = [
  {
    id: "call",
    title: "Take the call",
    text: "An AI customer calls with a real problem. Greet them with your name and the company, verify who they are and solve it, in English.",
  },
  {
    id: "evaluation",
    title: "Get corrected",
    text: "When you hang up you get a score in 5 categories, the call protocol checklist and every mistake next to its correction.",
  },
  {
    id: "rewards",
    title: "Level up",
    text: "Earn XP and CC Coins, keep your daily streak, win badges and unlock harder customers as your rank grows.",
  },
] as const;

export const DURATION = ACT_LENGTH * ACTS.length;

export function actIndexAt(t: number): number {
  const wrapped = ((t % DURATION) + DURATION) % DURATION;
  return Math.min(ACTS.length - 1, Math.floor(wrapped / ACT_LENGTH));
}

export function actStart(index: number): number {
  return index * ACT_LENGTH;
}

/** 0..1 progress inside the current act. */
export function actProgress(t: number): number {
  const wrapped = ((t % DURATION) + DURATION) % DURATION;
  return (wrapped - actStart(actIndexAt(wrapped))) / ACT_LENGTH;
}

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const progress = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
export const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
export const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const easeOutBack = (x: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return x <= 0 ? 0 : 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

/** Opacity for something visible between a and b, fading in and out. */
export function fadeWindow(t: number, a: number, b: number, fadeIn = 0.5, fadeOut = 0.5): number {
  return Math.min(progress(t, a, a + fadeIn), 1 - progress(t, b - fadeOut, b));
}
