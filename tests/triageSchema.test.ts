
import { describe, it, expect } from "vitest";
import { triageResultSchema } from "../lib/ai/triageSchema";

describe("triageResultSchema", () => {
  const valid = {
    category: "billing",
    urgent: true,
    summary: "Customer was charged twice and wants a refund.",
  };

  it("accepts a valid result", () => {
    expect(triageResultSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects an unknown category", () => {
    expect(triageResultSchema.safeParse({ ...valid, category: "sales" }).success).toBe(false);
  });

  it("rejects urgent that is not true or false", () => {
    expect(triageResultSchema.safeParse({ ...valid, urgent: "yes" }).success).toBe(false);
  });

  it("rejects an empty summary", () => {
    expect(triageResultSchema.safeParse({ ...valid, summary: "" }).success).toBe(false);
  });

  it("rejects a summary longer than 200 characters", () => {
    expect(triageResultSchema.safeParse({ ...valid, summary: "a".repeat(201) }).success).toBe(false);
  });
});