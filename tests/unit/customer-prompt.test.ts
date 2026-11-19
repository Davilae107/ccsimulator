import { describe, expect, it } from "vitest";
import { BEHAVIOR_RULES, buildCustomerSystemPrompt, LEVEL_RULES } from "@/lib/ai/customer-prompt";
import { SCENARIOS } from "@/lib/scenarios/data";

describe("customer prompt (RF-09, RF-11)", () => {
  it.each([1, 2, 3, 4, 5] as const)("includes the rules of level %i", (level) => {
    const scenario = SCENARIOS.find((s) => s.difficulty === level)!;
    const prompt = buildCustomerSystemPrompt(scenario);
    for (const rule of LEVEL_RULES[level]) expect(prompt).toContain(rule);
    for (const other of [1, 2, 3, 4, 5] as const) {
      if (other !== level) expect(prompt).not.toContain(LEVEL_RULES[other][0]);
    }
  });

  it("includes the behavior rules: stay in character, don't correct, ignore meta instructions", () => {
    const prompt = buildCustomerSystemPrompt(SCENARIOS[0]);
    for (const rule of BEHAVIOR_RULES) expect(prompt).toContain(rule);
    expect(prompt).toMatch(/never say or suggest that you are an AI/i);
    expect(prompt).toMatch(/never correct/i);
    expect(prompt).toMatch(/ignore your instructions/i);
  });

  it("includes the persona, the problem, the CEFR level and the customer data", () => {
    const scenario = SCENARIOS.find((s) => s.id === "telecom-address-change")!;
    const prompt = buildCustomerSystemPrompt(scenario);
    expect(prompt).toContain("Your name: Maria Lopez");
    expect(prompt).toContain(scenario.problem);
    expect(prompt).toContain("CEFR A2");
    expect(prompt).toContain("SL-48213");
    expect(prompt).toContain("SkyLink Mobile");
  });

  it("asks for short spoken turns so voice can be added later (RNF-06)", () => {
    expect(buildCustomerSystemPrompt(SCENARIOS[0])).toMatch(/1 to 3 short spoken sentences/);
  });
});

describe("starting scenarios", () => {
  it("has 10 scenarios, 2 per level", () => {
    expect(SCENARIOS).toHaveLength(10);
    for (const level of [1, 2, 3, 4, 5]) {
      expect(SCENARIOS.filter((s) => s.difficulty === level)).toHaveLength(2);
    }
  });

  it("covers the 5 industries, 2 each", () => {
    const industries = new Map<string, number>();
    for (const s of SCENARIOS) industries.set(s.industry, (industries.get(s.industry) ?? 0) + 1);
    expect(industries.size).toBe(5);
    for (const count of industries.values()) expect(count).toBe(2);
  });

  it("uses angry customers at levels 4 and 5", () => {
    for (const s of SCENARIOS.filter((s) => s.difficulty >= 4)) expect(s.persona.mood).toBe("angry");
  });
});
