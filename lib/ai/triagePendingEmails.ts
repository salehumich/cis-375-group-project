
import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { triageEmail } from "./triageEmail";
import type { TriageResult } from "./triageSchema";

const CATEGORY_IDS: Record<TriageResult["category"], number> = {
  product_issue: 1,
  billing: 2,
  feature_request: 3,
  other: 4,
};

export async function triagePendingEmails(userId: string) {
  const supabase = createAdminClient();

  const { data: emails, error } = await supabase
    .from("emails")
    .select("id, subject, body")
    .eq("user_id", userId)
    .is("summary", null);

  if (error) throw error;
  let triagedCount = 0;

  for (const email of emails) {
    const result = await triageEmail(email.subject ?? "", email.body ?? "");

    const { error: updateError } = await supabase
      .from("emails")
      .update({
        category_id: CATEGORY_IDS[result.category],
        is_urgent: result.urgent,
        summary: result.summary,
      })
      .eq("id", email.id);

    if (updateError) throw updateError;
    triagedCount++;
  }

  return { triagedCount };
}
