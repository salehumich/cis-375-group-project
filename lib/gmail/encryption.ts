import "server-only";
import { randomBytes, createCipheriv, createDecipheriv } from "node:crypto";

export function encryptToken(token: string) {
    const key = Buffer.from(
        process.env.GMAIL_TOKEN_ENCRYPTION_KEY!,
        "hex"
    );

    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);

    const encrypted = Buffer.concat([
        cipher.update(token, "utf8"),
        cipher.final()
    ]);

    const authTag = cipher.getAuthTag();

    return Buffer.concat([
        iv,
        authTag,
        encrypted
    ]).toString("base64");
}

export function decryptToken(encryptedToken: string) {
    const key = Buffer.from(
        process.env.GMAIL_TOKEN_ENCRYPTION_KEY!,
        "hex"
    );

    const data = Buffer.from(encryptedToken, "base64");

    const iv = data.subarray(0, 12);
    const authTag = data.subarray(12, 28);
    const encrypted = data.subarray(28);

    const decipher = createDecipheriv("aes-256-gcm", key, iv);

    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([
        decipher.update(encrypted),
        decipher.final()
    ]);

    return decrypted.toString("utf8");
}