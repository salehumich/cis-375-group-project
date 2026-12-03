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

export async function getMessageIds(
    gmail: gmail_v1.Gmail,
    query?: string
) {

    const messageIds: string[] = [];
    let pageToken: string | undefined;

    do {
        const response = await withRetry(() =>
            gmail.users.messages.list({
                userId: "me",
                maxResults: 500,
                pageToken: pageToken,
                q: query
            })
        );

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
    const response = await withRetry(() =>
        gmail.users.messages.get({
            userId: "me",
            id: messageId,
            format: "full"
        })
    );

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

export async function syncEmails(
    userId: string,
    query?: string
) {
    const gmail = await getGmailClient(userId);
    const messageIds = await getMessageIds(gmail, query);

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
                    if (
                        error instanceof Error &&
                        error.message.includes("Please reconnect Gmail")
                    ) {
                        throw error;
                    }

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

export async function incrementalSync(userId: string) {
    const lastSync = await getLastSync(userId);
    const syncTime = new Date().toISOString();

    let query: string | undefined;

    if (lastSync) {
        const timestamp = Math.floor(
            new Date(lastSync).getTime() / 1000
        ) - 60;

        query = `after:${timestamp}`;
    }

    const result = await syncEmails(userId, query);

    if (result.failed === 0) {
        await updateLastSync(userId, syncTime);
    }

    return result;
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

export async function sendEmail(
    userId: string,
    to: string,
    subject: string,
    body: string
) {
    const gmail = await getGmailClient(userId);

    if (/[\r\n]/.test(to) || /[\r\n]/.test(subject)) {
        throw new Error("Invalid email headers");
    }

    const message = [
        `To: ${to}`,
        `Subject: =?UTF-8?B?${Buffer.from(subject).toString("base64")}?=`,
        "MIME-Version: 1.0",
        "Content-Type: text/plain; charset=UTF-8",
        "Content-Transfer-Encoding: base64",
        "",
        Buffer.from(body).toString("base64")
    ].join("\r\n");

    const encodedMessage = Buffer.from(message)
        .toString("base64url");

    const response = await gmail.users.messages.send({
        userId: "me",
        requestBody: {
            raw: encodedMessage
        }
    });

    return response.data;
}

export async function replyEmail(
    userId: string,
    messageId: string,
    body: string
) {
    const gmail = await getGmailClient(userId);

    const original = await getMessage(gmail, messageId);
    const headers = original.payload?.headers || [];

    const to = headers.find(
        h => h.name?.toLowerCase() === "reply-to"
    )?.value || headers.find(
        h => h.name?.toLowerCase() === "from"
    )?.value || "";

    const subject = headers.find(
        h => h.name?.toLowerCase() === "subject"
    )?.value || "";

    const originalMessageId = headers.find(
        h => h.name?.toLowerCase() === "message-id"
    )?.value || "";

    const references = headers.find(
        h => h.name?.toLowerCase() === "references"
    )?.value || "";

    if (!to || !originalMessageId || !original.threadId) {
        throw new Error("Missing reply information");
    }

    if ([to, subject, originalMessageId, references]
        .some(value => /[\r\n]/.test(value))) {
        throw new Error("Invalid email headers");
    }

    const message = [
        `To: ${to}`,
        `Subject: ${subject}`,
        `In-Reply-To: ${originalMessageId}`,
        `References: ${references} ${originalMessageId}`.trim(),
        "MIME-Version: 1.0",
        "Content-Type: text/plain; charset=UTF-8",
        "Content-Transfer-Encoding: base64",
        "",
        Buffer.from(body).toString("base64")
    ].join("\r\n");

    const response = await gmail.users.messages.send({
        userId: "me",
        requestBody: {
            raw: Buffer.from(message).toString("base64url"),
            threadId: original.threadId
        }
    });

    return response.data;
}

export async function trashEmail(
    userId: string,
    messageId: string
) {
    const gmail = await getGmailClient(userId);

    const response = await gmail.users.messages.trash({
        userId: "me",
        id: messageId
    });

    const admin = createAdminClient();

    const { error } = await admin
        .from("emails")
        .delete()
        .eq("user_id", userId)
        .eq("gmail_message_id", messageId);

    if (error) {
        throw new Error("Email moved to trash, but database update failed");
    }

    return response.data;
}

export async function markEmail(
    userId: string,
    messageId: string,
    isRead: boolean
) {
    const gmail = await getGmailClient(userId);

    const response = await gmail.users.messages.modify({
        userId: "me",
        id: messageId,
        requestBody: {
            addLabelIds: isRead ? [] : ["UNREAD"],
            removeLabelIds: isRead ? ["UNREAD"] : []
        }
    });

    const admin = createAdminClient();

    const { error } = await admin
        .from("emails")
        .update({
            is_read: isRead
        })
        .eq("user_id", userId)
        .eq("gmail_message_id", messageId);

    if (error) {
        throw new Error("Failed to update email read status");
    }

    return response.data;
}

export async function searchEmails(
    userId: string,
    query: string
) {
    const admin = createAdminClient();

    const { data, error } = await admin
        .from("emails")
        .select("*")
        .eq("user_id", userId)
        .textSearch("search_vector", query, {
            config: "english",
            type: "websearch"
        })
        .order("received_at", { ascending: false })
        .limit(100);

    if (error) {
        throw new Error("Failed to search emails");
    }

    return data;
}

type GmailError = {
    response?: {
        status?: number;
        data?: {
            error?: string | {
                errors?: {
                    reason?: string;
                }[];
            };
        };
    };
};

export async function withRetry<T>(
    operation: () => Promise<T>
): Promise<T> {
    const maxAttempts = 3;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
        try {
            return await operation();
        } catch (error: unknown) {
            const gmailError  = error as GmailError;
            const status = gmailError.response?.status;
            const tokenError = gmailError.response?.data?.error;

            if (tokenError === "invalid_grant" || status === 401) {
                throw new Error(
                    "Gmail authentication expired. Please reconnect Gmail."
                );
            }

            let reason: string | undefined;

            if (typeof tokenError === "object" && tokenError !== null) {
                reason = tokenError.errors?.[0]?.reason;
            }

            const retryable =
                status === 429 ||
                (status === 403 && (
                    reason === "rateLimitExceeded" ||
                    reason === "userRateLimitExceeded"
                )) ||
                ((status !== undefined && status >= 500 && status <= 599));

            if (!retryable || attempt === maxAttempts - 1) {
                throw error;
            }

            const delay = 1000 * Math.pow(2, attempt);

            await new Promise(resolve =>
                setTimeout(resolve, delay)
            );
        }
    }

    throw new Error("Maximum retry attempts reached");
}

export async function getLastSync(userId: string) {
    const admin = createAdminClient();

    const { data, error } = await admin
        .from("gmail_connections")
        .select("last_synced_at")
        .eq("user_id", userId)
        .single();

    if (error) {
        throw new Error("Failed to retrieve last sync time");
    }

    return data.last_synced_at;
}

export async function updateLastSync(
    userId: string,
    syncTime: string
) {
    const admin = createAdminClient();

    const { error } = await admin
        .from("gmail_connections")
        .update({
            last_synced_at: syncTime
        })
        .eq("user_id", userId);

    if (error) {
        throw new Error("Failed to update last sync time");
    }
}