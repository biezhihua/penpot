import { sha256 } from "./sha256.ts";

/** Short routing identifier for a Penpot session. */
export class SessionId {
    private static readonly ALPHABET = "abcdefghijklmnopqrstuvwxyz234567";

    public static async forSession(penpotUserSessionId: string): Promise<string> {
        const input = new TextEncoder().encode(penpotUserSessionId);
        // crypto.subtle is restricted to secure contexts; Penpot instances served
        // over plain HTTP on a LAN fall back to the bundled implementation.
        const subtle = globalThis.crypto?.subtle;
        const digest =
            subtle && typeof subtle.digest === "function"
                ? new Uint8Array(await subtle.digest("SHA-256", input))
                : sha256(input);
        return SessionId.encode(digest);
    }

    protected static encode(bytes: Uint8Array): string {
        let result = "";
        for (let bit = 0; bit < 50; bit += 5) {
            const byte = Math.floor(bit / 8);
            const offset = bit % 8;
            const value = ((bytes[byte] << 8) | bytes[byte + 1]) >> (11 - offset);
            result += SessionId.ALPHABET[value & 31];
        }
        return result;
    }
}
