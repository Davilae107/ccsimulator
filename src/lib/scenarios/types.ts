import { z } from "zod";

export const personaSchema = z.object({
  name: z.string(),
  mood: z.enum(["patient", "neutral", "frustrated", "angry"]),
  traits: z.array(z.string()),
  speakingStyle: z.string(),
});

export type Persona = z.infer<typeof personaSchema>;

export const scenarioDataSchema = z.object({
  id: z.string(),
  title: z.string(),
  industry: z.string(),
  company: z.string(),
  difficulty: z.number().int().min(1).max(5),
  cefr: z.string(),
  persona: personaSchema,
  problem: z.string(),
  goals: z.array(z.string()),
  customerData: z.record(z.string(), z.string()),
});

export type ScenarioData = z.infer<typeof scenarioDataSchema>;

/** Converts a database row (JSON columns typed as unknown) into a validated scenario. */
export function parseScenario(row: {
  id: string;
  title: string;
  industry: string;
  company: string;
  difficulty: number;
  cefr: string;
  persona: unknown;
  problem: string;
  goals: unknown;
  customerData: unknown;
}): ScenarioData {
  return scenarioDataSchema.parse(row);
}
