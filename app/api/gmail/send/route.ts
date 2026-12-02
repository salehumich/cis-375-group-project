import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/gmail";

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
        const { to, subject, body } = await request.json();

        if (
            typeof to !== "string" || !to.trim() ||
            typeof subject !== "string" ||
            typeof body !== "string"
        ) {
            return NextResponse.json(
                { error: "Invalid email fields" },
                { status: 400 }
            );
        }

        const result = await sendEmail(
            user.id, to, subject, body
        );

        return NextResponse.json({
            message: "Email sent successfully",
            messageId: result.id
        });

    } catch (error) {
        return NextResponse.json(
            { error: "Failed to send email" },
            { status: 500 }
        );
    }
}