import { describe, it, expect, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("../lib/supabase/admin", () => ({
    createAdminClient: vi.fn()
}));

import { parseMessage } from "../lib/gmail";

describe("Gmail message parser", () => {
    it("correctly parses an email", () => {
        const message = {
            id: "123",
            threadId: "456",
            internalDate: "1700000000000",
            labelIds: ["UNREAD"],
            payload: {
                mimeType: "text/plain",
                headers: [
                    {
                        name: "From",
                        value: "John <john@gmail.com>"
                    },
                    {
                        name: "Subject",
                        value: "Test email"
                    }
                ],
                body: {
                    data: Buffer.from("Hello world")
                        .toString("base64url")
                }
            }
        };

        const result = parseMessage(message);

        expect(result.gmail_message_id).toBe("123");
        expect(result.gmail_thread_id).toBe("456");
        expect(result.sender_email).toBe("john@gmail.com");
        expect(result.subject).toBe("Test email");
        expect(result.body).toBe("Hello world");
        expect(result.is_read).toBe(false);
    });
});