import { describe, it, expect, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("../lib/supabase/admin", () => ({
    createAdminClient: vi.fn()
}));

import { withRetry } from "../lib/gmail";

describe("Gmail retry handling", () => {
    it("returns a successful result", async () => {
        const operation = vi.fn().mockResolvedValue("success");

        const result = await withRetry(operation);

        expect(result).toBe("success");
        expect(operation).toHaveBeenCalledTimes(1);
    });

    it("retries after a rate limit error", async () => {
        const operation = vi.fn()
            .mockRejectedValueOnce({
                response: { status: 429 }
            })
            .mockResolvedValue("success");

        const result = await withRetry(operation);

        expect(result).toBe("success");
        expect(operation).toHaveBeenCalledTimes(2);
    });

    it("detects revoked Gmail tokens", async () => {
    const operation = vi.fn().mockRejectedValue({
        response: {
            status: 400,
            data: {
                error: "invalid_grant"
            }
        }
    });

    await expect(withRetry(operation)).rejects.toThrow(
        "Gmail authentication expired. Please reconnect Gmail."
    );

        expect(operation).toHaveBeenCalledTimes(1);
    });

    it("does not retry permanent errors", async () => {
    const operation = vi.fn().mockRejectedValue({
        response: {
            status: 403,
            data: {
                error: {
                    errors: [
                        { reason: "insufficientPermissions" }
                    ]
                }
            }
        }
    });

    await expect(withRetry(operation)).rejects.toBeDefined();

        expect(operation).toHaveBeenCalledTimes(1);
    });
});