import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { incrementalSync } from "@/lib/gmail";
import { triagePendingEmails } from "@/lib/ai/triagePendingEmails";
const syncingUsers = new Set<string>();

export async function POST() {
    const supabase = await createClient();

    const {
        data: { user },
        error
    } = await supabase.auth.getUser();

    if (error || !user) {
        return NextResponse.json(
            { error: "Unauthorized" },
            { status: 401 }
        );
    }

    if (syncingUsers.has(user.id)) {
        return NextResponse.json(
            { message: "Synchronization already running" },
            { status: 202 }
        );
    }

    syncingUsers.add(user.id);

    try {
        const results = await incrementalSync(user.id);

        let triagedCount = 0;

        if (results.completed) {
            try {
                const triage = await triagePendingEmails(user.id);
                triagedCount = triage.triagedCount;
            } catch (triageError) {
                console.error(
                    "Triage after sync failed:",
                    triageError instanceof Error ? triageError.message : "Unknown error"
                );
            }
        }

        return NextResponse.json({
            message: "Synchronization finished",
            ...results,
            triagedCount
        });
    } catch (error) {

        console.error(
            "Gmail sync error:",
            error instanceof Error ? error.message : "Unknown error"
        );

        if (
            error instanceof Error &&
            error.message.includes("Please reconnect Gmail")
        ) {
            return NextResponse.json(
                {
                    error: error.message,
                    reconnectRequired: true
                },
                { status: 401 }
            );
        }

        if (
            error instanceof Error &&
            error.message.includes("Quota exceeded")
        ) {
            return NextResponse.json(
                { error: "Gmail quota exceeded. Try again later." },
                {
                    status: 429,
                    headers: {
                        "Retry-After": "120"
                    }
                }
            );
        }

        return NextResponse.json(
            { error: "Failed to sync emails" },
            { status: 500 }
        );
    } finally {
        syncingUsers.delete(user.id);
    }
}
