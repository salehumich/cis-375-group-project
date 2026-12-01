import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { oauth2Client } from "@/lib/gmail/oauth";
import { createAdminClient } from "@/lib/supabase/admin";
import { encryptToken } from "@/lib/gmail/encryption";
import { google } from "googleapis";

export async function GET(request: NextRequest) {
    const code = request.nextUrl.searchParams.get("code");
    const state = request.nextUrl.searchParams.get("state");

    const savedState = request.cookies.get("gmail_oauth_state")?.value;
    if (!state || !savedState || state !== savedState) {
        return NextResponse.json(
            { error: "Invalid OAuth state" },
            { status: 400 }
        );
    }

    const supabase = await createClient();

    const {
        data: { user },
        error,
    } = await supabase.auth.getUser();

    if (error || !user) {
        return NextResponse.json(
            { error: "Unauthorized" },
            { status: 401 }
        );
    }

    if (!code) {
        return NextResponse.json(
            { error: "Missing authorization code" },
            { status: 400 }
        );
    }

    try {
    const { tokens } = await oauth2Client.getToken(code);

    if (!tokens.refresh_token) {
        return NextResponse.json(
            { error: "Missing refresh token" },
            { status: 400 }
        );
    }

    const client = new google.auth.OAuth2(
        process.env.GOOGLE_GMAIL_CLIENT_ID,
        process.env.GOOGLE_GMAIL_CLIENT_SECRET,
        process.env.GOOGLE_GMAIL_REDIRECT_URI
    );

    client.setCredentials(tokens);

    const gmail = google.gmail({
        version: "v1",
        auth: client
    });

    const profile = await gmail.users.getProfile({
        userId: "me"
    });

    const gmailAddress = profile.data.emailAddress;

    const encryptedRefreshToken = encryptToken(tokens.refresh_token);

    if (!gmailAddress) {
    return NextResponse.json(
        { error: "Missing Gmail address" },
        { status: 400 }
    );
    }

    const admin = createAdminClient();

    const { error: dbError } = await admin
        .from("gmail_connections")
        .upsert({
            user_id: user.id,
            gmail_address: gmailAddress,
            refresh_token: encryptedRefreshToken,
            connected_at: new Date().toISOString()
        }, {
            onConflict: "user_id"
        });

    if (dbError) {
        return NextResponse.json(
            { error: "Failed to save Gmail connection" },
            { status: 500 }
        );
    }

    const response = NextResponse.json({
        message: "Gmail connected successfully",
        gmailAddress: gmailAddress
    });

    response.cookies.delete("gmail_oauth_state");

    return response;

    } catch (error) {
        return NextResponse.json(
            { error: "Failed to exchange authorization code" },
            { status: 500 }
        );
    }
}