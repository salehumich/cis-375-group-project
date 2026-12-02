

import { describe, it, expect } from "vitest";
import { findBestFaq, type FaqEntry } from "../lib/ai/matchFaq";

const faqs: FaqEntry[] = [
  { question: "How do I get a refund?", answer: "Refund answer", keywords: "refund, charged twice, money back" },
  { question: "How do I export my data?", answer: "Export answer", keywords: "export, csv" },
];

describe("findBestFaq", () => {
  it("picks the entry with the most keyword hits", () => {
    expect(findBestFaq("I was CHARGED TWICE, please refund me", faqs)?.answer).toBe("Refund answer");
  });

  it("returns null when no keywords match", () => {
    expect(findBestFaq("Can you add dark mode?", faqs)).toBeNull();
  });

  it("ignores entries with no keywords", () => {
    expect(findBestFaq("anything", [{ question: "Q", answer: "A", keywords: null }])).toBeNull();
  });
});

