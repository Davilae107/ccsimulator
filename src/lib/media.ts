// Images and videos in public/media. They are generated with `npm run media`
// (see tests/media); the file names here must match the ones written there.

export const MEDIA = {
  explainerVideo: { webm: "/media/videos/how-it-works.webm", mp4: "/media/videos/how-it-works.mp4" },
  explainerPoster: "/media/how-it-works/step-2.png",
  gameplayVideo: { webm: "/media/videos/gameplay.webm", mp4: "/media/videos/gameplay.mp4" },
  gameplayPoster: "/media/videos/gameplay-poster.png",
};

export const EXPLAINER_STILLS = [1, 2, 3].map((n) => `/media/how-it-works/step-${n}.png`);

export const SCREENSHOT_SIZE = { width: 1280, height: 800 };

export const SCREENSHOTS = [
  {
    file: "play.png",
    title: "Choose a call",
    text: "10 scenarios in 5 levels, from A2 to C1+. Harder levels unlock with your rank.",
  },
  {
    file: "call.png",
    title: "Talk to the customer",
    text: "The AI customer answers in real time and stays in character.",
  },
  {
    file: "results.png",
    title: "Your score",
    text: "A weighted score in 5 categories, the protocol checklist and your rewards.",
  },
  {
    file: "corrections.png",
    title: "Corrections",
    text: "Every mistake next to its correction, with the change highlighted.",
  },
  {
    file: "results-es.png",
    title: "Traducción al español",
    text: "One click translates the explanations. It is saved, so it is free next time.",
  },
  {
    file: "profile.png",
    title: "Rank and badges",
    text: "Career ranks, CC Coins, daily streak and 8 badges to collect.",
  },
  {
    file: "leaderboard.png",
    title: "Leaderboard",
    text: "Weekly, monthly and all-time rankings, for your academy or global.",
  },
  {
    file: "teacher-progress.png",
    title: "Teacher panel",
    text: "Teachers follow each student's averages and progress over time.",
  },
  {
    file: "admin-costs.png",
    title: "Admin panel",
    text: "Academies, daily limits and the AI cost per academy and month.",
  },
] as const;
