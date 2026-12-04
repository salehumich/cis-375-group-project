import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
    const { searchParams, origin } = new URL(request.url);
    const code = searchParams.get("code");

    if (!code) {
        return NextResponse.redirect(origin + "/login");
    }

    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
        console.error(error.message);
        return NextResponse.redirect(origin + "/login");
    }

    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        return NextResponse.redirect(origin + "/login");
    }

    const admin = createAdminClient();

    const { data: connection, error: connectionError } = await admin
        .from("gmail_connections")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();

    if (connectionError) {
        console.error("Failed to check Gmail connection");
        return NextResponse.redirect(origin + "/inbox");
    }

    if (!connection) {
        return NextResponse.redirect(origin + "/api/gmail/auth");
    }

    return NextResponse.redirect(origin + "/inbox");
}