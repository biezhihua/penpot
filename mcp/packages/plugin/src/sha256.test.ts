import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";
import { sha256 } from "./sha256.ts";

function hex(bytes: Uint8Array): string {
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

test("matches the standard SHA-256 test vectors", () => {
    const encoder = new TextEncoder();
    assert.equal(
        hex(sha256(encoder.encode("abc"))),
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );
    assert.equal(
        hex(sha256(encoder.encode(""))),
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    );
    assert.equal(
        hex(sha256(encoder.encode("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq"))),
        "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1"
    );
});

test("matches node's crypto digest for session-like inputs", () => {
    const encoder = new TextEncoder();
    for (const value of ["tab-1", "tab-2", "a7457b7c-cf45-80d4-8008-ba5b1d08e6c8"]) {
        const expected = createHash("sha256").update(value).digest("hex");
        assert.equal(hex(sha256(encoder.encode(value))), expected);
    }
});
