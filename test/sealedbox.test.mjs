import { describe, it, expect } from "vitest";
import nacl from "tweetnacl";
import { encryptSecret, openSealedBox } from "../src/cli/sealedbox.mjs";

describe("sealed box", () => {
  it("can be opened with the recipient key pair", () => {
    const kp = nacl.box.keyPair();
    const b64 = encryptSecret("sk-test-密钥", Buffer.from(kp.publicKey).toString("base64"));
    const sealed = new Uint8Array(Buffer.from(b64, "base64"));
    expect(sealed.length).toBe(32 + 16 + Buffer.byteLength("sk-test-密钥"));
    const plain = openSealedBox(sealed, kp.publicKey, kp.secretKey);
    expect(new TextDecoder().decode(plain)).toBe("sk-test-密钥");
  });
});
