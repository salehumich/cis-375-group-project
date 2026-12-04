
import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { triageEmail } from "./triageEmail";
import { findBestFaq } from "./matchFaq";
import type { TriageResult } from "./triageSchema";
import { tryUseAiRequest } from "./rateLimit";

const CATEGORY_IDS: Record<TriageResult["category"], number> = {
    product_issue: 1,
    billing: 2,
    feature_request: 3,
    other: 4,
};

export async function triagePendingEmails(userId: string) {
    const supabase = createAdminClient();

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

    const { data: emails, error } = await supabase
        .from("emails")
        .select("id, subject, body")
        .eq("user_id", userId)
        .is("summary", null)
        .gte("received_at", sevenDaysAgo)
        .order("received_at", { ascending: false })
        .limit(25);

    if (error) throw error;

    const { data: faqs, error: faqError } = await supabase
        .from("faq_entries")
        .select("question, answer, keywords")
        .eq("user_id", userId);

    if (faqError) throw faqError;

    let triagedCount = 0;
    let failedCount = 0;

    for (const email of emails) {
        const allowed = await tryUseAiRequest(userId);
        if (!allowed) {
            console.warn("AI limit of 200 requests per hour reached; remaining emails wait for the next hour");
            break;
        }

        try {
            const result = await triageEmail(email.subject ?? "", email.body ?? "");

            const faq = findBestFaq(`${email.subject ?? ""} ${email.body ?? ""}`, faqs);

            if (faq) {
                const { error: draftError } = await supabase
                    .from("drafts")
                    .upsert(
                        {
                            email_id: email.id,
                            user_id: userId,
                            body: `Hi,\n\nThanks for reaching out! ${faq.answer}\n\nBest regards`,
                        },
                        { onConflict: "email_id" }
                    );

                if (draftError) throw draftError;
            }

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
        } catch (emailError) {
            console.error(`Triage failed for email ${email.id}:`, emailError);
            failedCount++;
        }
    }
    return { triagedCount, failedCount };
}
