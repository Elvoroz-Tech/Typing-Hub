import { test } from "node:test";
import assert from "node:assert/strict";

// The signing key is derived from these secrets (no database needed).
process.env.MONGODB_URI ||= "mongodb://localhost:27017/test";
process.env.JWT_SECRET ||= "test-jwt-secret-test-jwt-secret-test-jwt-secret";
process.env.JWT_REFRESH_SECRET ||= "test-refresh-secret-test-refresh-secret-xx";
process.env.CERT_SIGNING_SECRET ||= "test-cert-signing-secret-test-cert-signing-secret";

const { signCertificate, verifyCertificate, certPublicKey } = await import("../src/lib/server/certSign");
const { certPayload, securityHash, CERT_CODE_RE } = await import("../src/lib/shared/certificate/payload");
const { certificateSvg, nameLayout } = await import("../src/lib/shared/certificate/design");

const cert = {
  code: "TY-7KQ4M-X9PRA",
  name: "Asha Kumari Verma",
  kind: "exam",
  examName: "SSC CHSL",
  language: "english",
  netWpm: 41.6,
  accuracy: 97.4,
  durationSec: 600,
  passed: true,
  issuedAt: "2026-11-29T10:12:00.000Z",
};

test("a signed certificate verifies", () => {
  const sig = signCertificate(cert);
  assert.match(sig, /^[A-Za-z0-9_-]{86}$/, "Ed25519 signature is 64 bytes (86 base64url chars)");
  assert.equal(verifyCertificate(cert, sig), true);
});

test("changing ANY field breaks the signature", () => {
  const sig = signCertificate(cert);
  const edits: Partial<typeof cert>[] = [
    { name: "Asha Kumari Varma" },
    { netWpm: 51.6 },
    { netWpm: 41.7 },
    { accuracy: 99.4 },
    { durationSec: 900 },
    { passed: false },
    { examName: "SSC CGL" },
    { language: "hindi" },
    { kind: "practice" },
    { code: "TY-7KQ4M-X9PRB" },
    { issuedAt: "2026-11-29T10:12:01.000Z" },
  ];
  for (const e of edits) assert.equal(verifyCertificate({ ...cert, ...e }, sig), false, `edit ${JSON.stringify(e)} must fail`);
});

test("a forged / truncated / garbage signature never verifies", () => {
  const sig = signCertificate(cert);
  const flipped = (sig[0] === "A" ? "B" : "A") + sig.slice(1);
  assert.equal(verifyCertificate(cert, flipped), false);
  assert.equal(verifyCertificate(cert, sig.slice(0, 40)), false);
  assert.equal(verifyCertificate(cert, "not a signature"), false);
  assert.equal(verifyCertificate(cert, ""), false);
  assert.equal(verifyCertificate(cert, null), false);
});

test("signing is deterministic and the public key is stable", () => {
  assert.equal(signCertificate(cert), signCertificate(cert));
  const k = certPublicKey();
  assert.equal(k.algorithm, "Ed25519");
  assert.match(k.pem, /BEGIN PUBLIC KEY/);
  assert.match(k.fingerprint, /^([0-9A-F]{4} ){7}[0-9A-F]{4}$/);
});

test("payload normalises text and cannot be confused by separators", () => {
  assert.equal(certPayload({ ...cert, name: "A|B" }), certPayload({ ...cert, name: "A/B" }));
  assert.ok(certPayload(cert).startsWith("TY-CERT-1|TY-7KQ4M-X9PRA|Asha Kumari Verma|exam|SSC CHSL|english|41.6|97.4|600|pass|"));
});

test("certificate numbers and security hash format", () => {
  assert.ok(CERT_CODE_RE.test("TY-7KQ4M-X9PRA"));
  assert.ok(CERT_CODE_RE.test("TH-7KQ4M-X9PRA"), "legacy numbers still verify");
  assert.ok(!CERT_CODE_RE.test("TY-7KQ4M-X9PR0"), "no look-alike 0");
  assert.ok(!CERT_CODE_RE.test("TY-7KQ4M-X9PRA<script>"));
  assert.match(securityHash(signCertificate(cert)), /^[A-Z0-9]{4}(-[A-Z0-9]{4}){4}$/);
  assert.equal(securityHash(null), "LEGACY");
});

test("certificate artwork escapes the name (no HTML injection on the verify page)", () => {
  const evil = certificateSvg({ ...cert, name: `<script>alert(1)</script><img src=x onerror=alert(1)>`, sig: "x", verifyUrl: "https://typingyatra.online/verify/TY-7KQ4M-X9PRA", host: "typingyatra.online" });
  assert.ok(!evil.includes("<script>"));
  assert.ok(!evil.includes("<img"));
  assert.ok(evil.includes("&lt;script&gt;"));
});

test("artwork is unique per signature and carries the number", () => {
  const base = { ...cert, verifyUrl: "https://typingyatra.online/verify/TY-7KQ4M-X9PRA", host: "typingyatra.online" };
  const a = certificateSvg({ ...base, sig: signCertificate(cert) });
  const b = certificateSvg({ ...base, sig: signCertificate({ ...cert, netWpm: 50 }) });
  assert.notEqual(a, b, "guilloché pattern differs");
  assert.equal(a, certificateSvg({ ...base, sig: signCertificate(cert) }), "same certificate → same artwork");
  assert.ok(a.includes("TY-7KQ4M-X9PRA"));
  assert.ok(!certificateSvg({ ...base, sig: "x" }, { omitName: true }).includes(">Asha Kumari Verma</text>"), "PDF variant leaves the name to the native text engine");
});

test("long names shrink to fit; Hindi names use the Devanagari font", () => {
  assert.ok(nameLayout("A".repeat(60)).size < nameLayout("Asha").size);
  assert.equal(nameLayout("आशा कुमारी").deva, true);
});
