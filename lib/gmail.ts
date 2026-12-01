import "server-only";
import { google, gmail_v1 } from "googleapis";
import { createAdminClient } from "./supabase/admin";
import { decryptToken } from "./gmail/encryption";

export async function getGmailClient(userId: string) {
    const admin = createAdminClient();

    const { data, error } = await admin
        .from("gmail_connections")
        .select("refresh_token")
        .eq("user_id", userId)
        .single();

    if (error || !data) {
        throw new Error("Gmail connection not found");
    }

    const refreshToken = decryptToken(data.refresh_token);

    const client = new google.auth.OAuth2(
        process.env.GOOGLE_GMAIL_CLIENT_ID,
        process.env.GOOGLE_GMAIL_CLIENT_SECRET,
        process.env.GOOGLE_GMAIL_REDIRECT_URI
    );

    client.setCredentials({
        refresh_token: refreshToken
    });

    return google.gmail({
        version: "v1",
        auth: client
    });
}

export async function getMessageIds(userId: string) {
    const gmail = await getGmailClient(userId);

    const messageIds: string[] = [];
    let pageToken: string | undefined;

    do {
        const response = await gmail.users.messages.list({
            userId: "me",
            maxResults: 500,
            pageToken: pageToken
        });

        for (const message of response.data.messages || []) {
            if (message.id) {
                messageIds.push(message.id);
            }
        }

        pageToken = response.data.nextPageToken || undefined;

    } while (pageToken);

    return messageIds;
}

export async function getMessage(
    gmail: gmail_v1.Gmail,
    messageId: string
) {
    const response = await gmail.users.messages.get({
        userId: "me",
        id: messageId,
        format: "full"
    });

    return response.data;
}

export function parseMessage(message: gmail_v1.Schema$Message) {
    if (!message.id || !message.threadId || !message.internalDate) {
        throw new Error("Missing required Gmail message data");
    }

    const headers = message.payload?.headers || [];

    const sender = headers.find(
        header => header.name?.toLowerCase() === "from"
    )?.value || "";

    const senderEmail = sender.match(/<([^>]+)>/)?.[1] || sender;

    const subject = headers.find(
        header => header.name?.toLowerCase() === "subject"
    )?.value || "";

    const receivedAt = new Date(
        Number(message.internalDate)
    ).toISOString();

    const isRead = !message.labelIds?.includes("UNREAD");
    const body = getEmailBody(message.payload);

    return {
        gmail_message_id: message.id,
        gmail_thread_id: message.threadId,
        sender_email: senderEmail,
        subject: subject,
        body: body,
        received_at: receivedAt,
        is_read: isRead
    };
}

export async function saveEmail(
    userId: string,
    message: gmail_v1.Schema$Message
) {
    const admin = createAdminClient();
    const email = parseMessage(message);

    const { error } = await admin
        .from("emails")
        .upsert({
            user_id: userId,
            ...email
        }, {
            onConflict: "user_id,gmail_message_id"
        });

    if (error) {
        throw new Error("Failed to save email");
    }
}

export async function syncEmails(userId: string) {
    const gmail = await getGmailClient(userId);
    const messageIds = await getMessageIds(userId);

    let synced = 0;
    let failed = 0;

    const batchSize = 10;

    for (let i = 0; i < messageIds.length; i += batchSize) {
        const batch = messageIds.slice(i, i + batchSize);

        await Promise.all(
            batch.map(async (messageId) => {
                try {
                    const message = await getMessage(gmail, messageId);

                    await saveEmail(userId, message);

                    synced++;
                } catch (error) {
                    failed++;
                }
            })
        );
    }

    return {
        total: messageIds.length,
        synced: synced,
        failed: failed
    };
}

export function getEmailBody(
    payload: gmail_v1.Schema$MessagePart | undefined
): string {
    if (!payload) {
        return "";
    }

    if (payload.mimeType === "text/plain" && payload.body?.data) {
        return Buffer.from(payload.body.data, "base64url")
            .toString("utf8");
    }

    for (const part of payload.parts || []) {
        const body = getEmailBody(part);

        if (body) {
            return body;
        }
    }

    return "";
}