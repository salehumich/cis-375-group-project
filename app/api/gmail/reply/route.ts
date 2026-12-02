import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { replyEmail } from "@/lib/gmail";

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
        const { messageId, body } = await request.json();

        if (
            typeof messageId !== "string" || !messageId.trim() ||
            typeof body !== "string" || !body.trim()
        ) {
            return NextResponse.json(
                { error: "Invalid reply fields" },
                { status: 400 }
            );
        }

        const result = await replyEmail(
            user.id, messageId, body
        );

        return NextResponse.json({
            message: "Reply sent successfully",
            messageId: result.id,
            threadId: result.threadId
        });

    } catch (error) {
        return NextResponse.json(
            { error: "Failed to send reply" },
            { status: 500 }
        );
    }
}