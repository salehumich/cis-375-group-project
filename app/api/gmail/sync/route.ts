import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { syncEmails, incrementalSync, updateLastSync } from "@/lib/gmail";

export async function POST(request: NextRequest) {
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

    try {
        const mode = request.nextUrl.searchParams.get("mode");

        const syncTime = new Date().toISOString();

        let results;

        if (mode === "incremental") {
            results = await incrementalSync(user.id);
        } else {
            results = await syncEmails(user.id);

            if (results.failed === 0) {
                await updateLastSync(user.id, syncTime);
            }
        }

        return NextResponse.json({
            message: "Synchronization finished",
            ...results
        });
    } catch (error) {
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

        return NextResponse.json(
            { error: "Failed to sync emails" },
            { status: 500 }
        );
    }
}