import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { searchEmails } from "@/lib/gmail";

export async function GET(request: NextRequest) {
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

    const query = request.nextUrl.searchParams.get("q");

    if (!query || !query.trim()) {
        return NextResponse.json(
            { error: "Missing search query" },
            { status: 400 }
        );
    }

    try {
        const emails = await searchEmails(user.id, query);

        return NextResponse.json({
            emails: emails
        });

    } catch (error) {
        return NextResponse.json(
            { error: "Failed to search emails" },
            { status: 500 }
        );
    }
}