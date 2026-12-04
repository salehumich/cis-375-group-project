import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export const MAX_AI_REQUESTS_PER_HOUR = 200;

function currentHourStart(): string {
    const now = new Date();
    now.setUTCMinutes(0, 0, 0);
    return now.toISOString();
}

export async function tryUseAiRequest(userId: string): Promise<boolean> {
    const supabase = createAdminClient();
    const windowStart = currentHourStart();

    const { data, error } = await supabase
        .from("ai_request_counts")
        .select("request_count")
        .eq("user_id", userId)
        .eq("window_start", windowStart)
        .maybeSingle();

    if (error) throw error;

    const used = data?.request_count ?? 0;

    if (used >= MAX_AI_REQUESTS_PER_HOUR) {
        return false;
    }

    const { error: saveError } = await supabase
        .from("ai_request_counts")
        .upsert(
            { user_id: userId, window_start: windowStart, request_count: used + 1 },
            { onConflict: "user_id,window_start" }
        );

    if (saveError) throw saveError;

    return true;
}
