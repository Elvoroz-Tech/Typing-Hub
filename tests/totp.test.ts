import { test } from "node:test";
import assert from "node:assert/strict";
import QRCode from "qrcode";
import { newTotpSecret, verifyTotp, otpauthUrl } from "../src/lib/server/totp";

test("TOTP secrets use only the base32 alphabet (no 0, 1, 8, 9) and are 160 bits", () => {
  for (let i = 0; i < 200; i++) assert.match(newTotpSecret(), /^[A-Z2-7]{32}$/);
});

test("RFC 6238 SHA-1 vector, also when the key is typed in groups with spaces or in lower case", () => {
  // RFC 6238 appendix B: secret "12345678901234567890", T = 59 s → 94287082 (last 6 digits 287082)
  const b32 = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  assert.equal(verifyTotp(b32, "287082", 59_000), true);
  assert.equal(verifyTotp(b32.match(/.{1,4}/g)!.join(" "), "287082", 59_000), true);
  assert.equal(verifyTotp(b32.toLowerCase(), "287082", 59_000), true);
  assert.equal(verifyTotp(b32, "287083", 59_000), false);
});

test("the 2FA QR code is a PNG data URL of the otpauth link", async () => {
  const url = otpauthUrl(newTotpSecret(), "owner@example.com", "Typing Yatra Admin");
  assert.match(url, /^otpauth:\/\/totp\/Typing%20Yatra%20Admin%3Aowner%40example\.com\?secret=[A-Z2-7]{32}&issuer=Typing%20Yatra%20Admin&/);
  const qr = await QRCode.toDataURL(url, { errorCorrectionLevel: "M", margin: 2, width: 240 });
  assert.match(qr, /^data:image\/png;base64,/);
});
