import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { markEmail } from "@/lib/gmail";

export async function PATCH(request: NextRequest) {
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
        const { messageId, isRead } = await request.json();

        if (
            typeof messageId !== "string" || !messageId.trim() ||
            typeof isRead !== "boolean"
        ) {
            return NextResponse.json(
                { error: "Invalid request fields" },
                { status: 400 }
            );
        }

        await markEmail(user.id, messageId, isRead);

        return NextResponse.json({
            message: "Email status updated successfully",
            isRead: isRead
        });

    } catch (error) {
        return NextResponse.json(
            { error: "Failed to update email status" },
            { status: 500 }
        );
    }
}