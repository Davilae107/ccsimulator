// Game design constants from docs/requisitos.md section 8.

export const MAX_AGENT_MESSAGES_PER_CALL = 20;
export const DEFAULT_DAILY_CALL_LIMIT = 10;
export const ABANDON_AFTER_MINUTES = 30;
export const MIN_AGENT_MESSAGES_FOR_XP = 4;
export const DAILY_FIRST_CALL_BONUS_XP = 25;
export const MAX_AGENT_MESSAGE_LENGTH = 1000;

export type Difficulty = 1 | 2 | 3 | 4 | 5;

export const DIFFICULTY_LEVELS: Record<
  Difficulty,
  { name: string; cefr: string; xpMultiplier: number; unlockRank: string; customer: string }
> = {
  1: {
    name: "Basic",
    cefr: "A2",
    xpMultiplier: 1,
    unlockRank: "Trainee",
    customer: "Patient, short sentences, a single problem",
  },
  2: {
    name: "Intermediate",
    cefr: "B1",
    xpMultiplier: 1.5,
    unlockRank: "Junior Agent",
    customer: "Multi-step problem",
  },
  3: {
    name: "Upper intermediate",
    cefr: "B2",
    xpMultiplier: 2,
    unlockRank: "Agent",
    customer: "Frustrated, uses idioms, demands verification",
  },
  4: {
    name: "Advanced",
    cefr: "C1",
    xpMultiplier: 3,
    unlockRank: "Senior Agent",
    customer: "Angry, interrupts, asks for a supervisor",
  },
  5: {
    name: "Expert",
    cefr: "C1+",
    xpMultiplier: 4,
    unlockRank: "Team Lead",
    customer: "Several problems, jargon, threatens to leave",
  },
};

export const RANKS = [
  { name: "Trainee", minXp: 0 },
  { name: "Junior Agent", minXp: 500 },
  { name: "Agent", minXp: 1500 },
  { name: "Senior Agent", minXp: 4000 },
  { name: "Team Lead", minXp: 8000 },
  { name: "Supervisor", minXp: 15000 },
  { name: "Operations Manager", minXp: 30000 },
] as const;

export type RankName = (typeof RANKS)[number]["name"];

export const SCORE_CATEGORIES = ["grammar", "vocabulary", "empathy", "protocol", "resolution"] as const;

export type ScoreCategory = (typeof SCORE_CATEGORIES)[number];

export const SCORE_WEIGHTS: Record<ScoreCategory, number> = {
  grammar: 0.25,
  vocabulary: 0.2,
  empathy: 0.2,
  protocol: 0.2,
  resolution: 0.15,
};

export const SCORE_CATEGORY_LABELS: Record<ScoreCategory, string> = {
  grammar: "Grammar",
  vocabulary: "Vocabulary & phrasing",
  empathy: "Empathy & tone",
  protocol: "Call protocol",
  resolution: "Resolution",
};

export const PROTOCOL_STEPS = ["greeting", "identityVerification", "summary", "closing"] as const;
export type ProtocolStep = (typeof PROTOCOL_STEPS)[number];

export const PROTOCOL_STEP_LABELS: Record<ProtocolStep, string> = {
  greeting: "Greeting with your name and the company name",
  identityVerification: "Identity verification",
  summary: "Summary of the solution",
  closing: 'Closing ("Is there anything else...?")',
};
