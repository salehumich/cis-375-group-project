import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { trashEmail } from "@/lib/gmail";

export async function DELETE(request: NextRequest) {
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
        const { messageId } = await request.json();

        if (typeof messageId !== "string" || !messageId.trim()) {
            return NextResponse.json(
                { error: "Invalid message ID" },
                { status: 400 }
            );
        }

        await trashEmail(user.id, messageId);

        return NextResponse.json({
            message: "Email moved to trash successfully"
        });

    } catch (error) {
        return NextResponse.json(
            { error: "Failed to complete email deletion" },
            { status: 500 }
        );
    }
}