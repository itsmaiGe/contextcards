// libsodium crypto_box_seal, used by GitHub to accept repository secrets.
// sealed = ephemeral_pk || box(msg, nonce = blake2b(ephemeral_pk || recipient_pk, 24), recipient_pk, ephemeral_sk)
import nacl from "tweetnacl";
import blake from "blakejs";

function nonceFor(epk, pk) {
  const both = new Uint8Array(epk.length + pk.length);
  both.set(epk);
  both.set(pk, epk.length);
  return blake.blake2b(both, undefined, 24);
}

export function sealBox(message, recipientPublicKey) {
  const msg = typeof message === "string" ? new TextEncoder().encode(message) : message;
  const eph = nacl.box.keyPair();
  const boxed = nacl.box(msg, nonceFor(eph.publicKey, recipientPublicKey), recipientPublicKey, eph.secretKey);
  const out = new Uint8Array(eph.publicKey.length + boxed.length);
  out.set(eph.publicKey);
  out.set(boxed, eph.publicKey.length);
  return out;
}

export function openSealedBox(sealed, recipientPublicKey, recipientSecretKey) {
  const epk = sealed.slice(0, 32);
  return nacl.box.open(sealed.slice(32), nonceFor(epk, recipientPublicKey), epk, recipientSecretKey);
}

/** GitHub gives the public key as base64; returns the base64 sealed value. */
export function encryptSecret(value, publicKeyBase64) {
  const pk = new Uint8Array(Buffer.from(publicKeyBase64, "base64"));
  return Buffer.from(sealBox(value, pk)).toString("base64");
}
