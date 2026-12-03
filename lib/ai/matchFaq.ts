
export type FaqEntry = {
  question: string;
  answer: string;
  keywords: string | null;
};

export function findBestFaq(emailText: string, faqs: FaqEntry[]): FaqEntry | null {
  const text = emailText.toLowerCase();
  let best: FaqEntry | null = null;
  let bestScore = 0;

  for (const faq of faqs) {
    const keywords = (faq.keywords ?? "")
      .split(",")
      .map((k) => k.trim().toLowerCase())
      .filter((k) => k.length > 0);
    const score = keywords.filter((k) => text.includes(k)).length;

    if (score > bestScore) {
      best = faq;
      bestScore = score;
    }
  }

  return best;
}