import "server-only";
import { createHash, createPrivateKey, createPublicKey, hkdfSync, sign, verify, type KeyObject } from "node:crypto";
import { env } from "./env";
import { certPayload, type CertSigned } from "@/lib/shared/certificate/payload";

/**
 * Certificate signatures — Ed25519 (public-key) signatures, so anyone can check a
 * certificate with the published public key and nobody without the server secret
 * can make a valid one. The key pair is derived from CERT_SIGNING_SECRET (or
 * JWT_SECRET) with HKDF, so there is no extra key file to manage.
 */
const PKCS8_ED25519_PREFIX = Buffer.from("302e020100300506032b657004220420", "hex");

let keys: { priv: KeyObject; pub: KeyObject; pem: string; raw: Buffer; fingerprint: string } | null = null;

function load() {
  if (keys) return keys;
  const e = env();
  const secret = e.CERT_SIGNING_SECRET || e.JWT_SECRET;
  const seed = Buffer.from(hkdfSync("sha256", secret, "typingyatra.online/certificates", "ed25519-signing-key-v1", 32));
  const priv = createPrivateKey({ key: Buffer.concat([PKCS8_ED25519_PREFIX, seed]), format: "der", type: "pkcs8" });
  const pub = createPublicKey(priv);
  const der = pub.export({ format: "der", type: "spki" }) as Buffer;
  const raw = der.subarray(der.length - 32);
  const fp = createHash("sha256").update(raw).digest("hex").toUpperCase();
  keys = { priv, pub, pem: pub.export({ format: "pem", type: "spki" }) as string, raw, fingerprint: fp.slice(0, 32).match(/.{4}/g)!.join(" ") };
  return keys;
}

export function signCertificate(c: CertSigned): string {
  return sign(null, Buffer.from(certPayload(c), "utf8"), load().priv).toString("base64url");
}

export function verifyCertificate(c: CertSigned, sig: string | null | undefined): boolean {
  if (!sig) return false;
  try {
    return verify(null, Buffer.from(certPayload(c), "utf8"), load().pub, Buffer.from(sig, "base64url"));
  } catch {
    return false;
  }
}

export function certPublicKey() {
  const k = load();
  return { pem: k.pem, raw: k.raw.toString("base64url"), fingerprint: k.fingerprint, algorithm: "Ed25519" };
}
