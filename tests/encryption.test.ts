import { describe, it, expect, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { encryptToken, decryptToken } from "../lib/gmail/encryption";

describe("Gmail token encryption", () => {
    it("encrypts and decrypts a token", () => {
        process.env.GMAIL_TOKEN_ENCRYPTION_KEY = "a".repeat(64);

        const token = "test-refresh-token";
        const encrypted = encryptToken(token);
        const decrypted = decryptToken(encrypted);

        expect(encrypted).not.toBe(token);
        expect(decrypted).toBe(token);
    });
});