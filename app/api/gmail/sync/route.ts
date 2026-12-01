import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { syncEmails } from "@/lib/gmail";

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

    try {
        const results = await syncEmails(user.id);

        return NextResponse.json({
            message: "Synchronization finished",
            ...results
        });
    } catch (error) {
        return NextResponse.json(
            { error: "Gmail synchronization failed" },
            { status: 500 }
        );
    }
}