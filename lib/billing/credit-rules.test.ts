import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  creditCostFor,
  creditMultiplierLabel,
  modelAllowedOnPlan,
  periodStartFor,
  resetDateFor,
} from "@/lib/billing/credit-rules";

describe("credit costs", () => {
  it("charges by tier", () => {
    assert.equal(creditCostFor("openai/gpt-6-luna"), 1);
    assert.equal(creditCostFor("spacexai/grok-4.7"), 7);
    assert.equal(creditCostFor("anthropic/claude-opus-5.5"), 14);
  });

  it("denies models that are not priced", () => {
    assert.equal(creditCostFor("openai/gpt-6-astra"), null);
    assert.equal(creditCostFor("openai/gpt-6.2-astra"), 27);
    assert.equal(creditCostFor("moonshotai/kimi-k2.5"), null);
  });
});

describe("plan allowances", () => {
  it("keeps Starter on cheap models only", () => {
    assert.equal(modelAllowedOnPlan("openai/gpt-6-luna", "starter"), true);
    assert.equal(modelAllowedOnPlan("spacexai/grok-4.7", "starter"), false);
    assert.equal(
      modelAllowedOnPlan("anthropic/claude-opus-5.5", "starter"),
      false
    );
  });

  it("gives Growth and Business every priced tier", () => {
    assert.equal(modelAllowedOnPlan("google/gemini-4-argon", "growth"), true);
    assert.equal(
      modelAllowedOnPlan("anthropic/claude-opus-5.5", "business"),
      true
    );
    assert.equal(modelAllowedOnPlan("openai/gpt-6.3-astra", "business"), true);
    assert.equal(modelAllowedOnPlan("openai/gpt-6.3-astra", "growth"), false);
  });
});

describe("selector multipliers", () => {
  it("labels costlier models and leaves cheap ones unlabeled", () => {
    assert.equal(creditMultiplierLabel("openai/gpt-6-luna"), null);
    assert.equal(creditMultiplierLabel("spacexai/grok-4.7"), "7×");
    assert.equal(creditMultiplierLabel("anthropic/claude-opus-5.5"), "14×");
    assert.equal(creditMultiplierLabel("openai/gpt-6.2-astra"), "27×");
  });
});

describe("credit periods", () => {
  const now = new Date("2026-12-12T10:00:00Z");

  it("starts a period one month before the renewal", () => {
    const renewal = new Date("2027-01-05T00:00:00Z");
    assert.equal(
      periodStartFor(renewal, now).toISOString(),
      "2026-12-05T00:00:00.000Z"
    );
    assert.equal(
      resetDateFor(renewal, now).toISOString(),
      "2027-01-05T00:00:00.000Z"
    );
  });

  it("falls back to the calendar month without a renewal date", () => {
    assert.equal(
      periodStartFor(null, now).toISOString(),
      "2026-12-01T00:00:00.000Z"
    );
    assert.equal(
      resetDateFor(null, now).toISOString(),
      "2027-01-01T00:00:00.000Z"
    );
  });
});
