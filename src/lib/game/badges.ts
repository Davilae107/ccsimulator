// Badge rules engine (RF-23). Rules are pure functions over a stats snapshot,
// so they can be unit tested without a database.

export type BadgeContext = {
  /** Completed calls with an evaluation, including the one just evaluated. */
  evaluatedCalls: number;
  currentStreak: number;
  /** Distinct scenario industries among evaluated calls. */
  distinctIndustries: number;
  /** Evaluated calls with an angry customer and an overall score of 80 or more. */
  angryHighScoreCalls: number;
  /** The call that was just evaluated, when the engine runs after an evaluation. */
  lastCall: { agentTurns: number; grammarCorrections: number } | null;
  /** 1-based position in the academy ranking of the previous week, null when unranked. */
  previousWeekAcademyPosition: number | null;
};

export type BadgeDefinition = {
  code: string;
  name: string;
  description: string;
  icon: string;
  xpReward: number;
  coinReward: number;
  rule: (ctx: BadgeContext) => boolean;
};

export const BADGE_DEFINITIONS: BadgeDefinition[] = [
  {
    code: "first_call",
    name: "First Call",
    description: "Complete your first evaluated call.",
    icon: "📞",
    xpReward: 25,
    coinReward: 10,
    rule: (ctx) => ctx.evaluatedCalls >= 1,
  },
  {
    code: "perfect_grammar",
    name: "Perfect Grammar",
    description: "Make zero grammar mistakes in a call with at least 8 agent messages.",
    icon: "✍️",
    xpReward: 50,
    coinReward: 25,
    rule: (ctx) => !!ctx.lastCall && ctx.lastCall.agentTurns >= 8 && ctx.lastCall.grammarCorrections === 0,
  },
  {
    code: "angry_customer_tamer",
    name: "Angry Customer Tamer",
    description: "Score 80 or more in 5 calls with angry customers.",
    icon: "🧯",
    xpReward: 100,
    coinReward: 50,
    rule: (ctx) => ctx.angryHighScoreCalls >= 5,
  },
  {
    code: "on_fire",
    name: "On Fire",
    description: "Reach a 7-day streak.",
    icon: "🔥",
    xpReward: 70,
    coinReward: 35,
    rule: (ctx) => ctx.currentStreak >= 7,
  },
  {
    code: "unstoppable",
    name: "Unstoppable",
    description: "Reach a 30-day streak.",
    icon: "🚀",
    xpReward: 300,
    coinReward: 150,
    rule: (ctx) => ctx.currentStreak >= 30,
  },
  {
    code: "explorer",
    name: "Explorer",
    description: "Take calls in 5 different industries.",
    icon: "🧭",
    xpReward: 75,
    coinReward: 40,
    rule: (ctx) => ctx.distinctIndustries >= 5,
  },
  {
    code: "top_3",
    name: "Top 3",
    description: "Finish a week in the top 3 of your academy ranking.",
    icon: "🏆",
    xpReward: 100,
    coinReward: 50,
    rule: (ctx) => ctx.previousWeekAcademyPosition !== null && ctx.previousWeekAcademyPosition <= 3,
  },
  {
    code: "century",
    name: "Century",
    description: "Complete 100 evaluated calls.",
    icon: "💯",
    xpReward: 500,
    coinReward: 250,
    rule: (ctx) => ctx.evaluatedCalls >= 100,
  },
];

export function badgesToAward(ctx: BadgeContext, alreadyEarned: Iterable<string>): BadgeDefinition[] {
  const earned = new Set(alreadyEarned);
  return BADGE_DEFINITIONS.filter((badge) => !earned.has(badge.code) && badge.rule(ctx));
}
