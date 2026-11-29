import { route, ok } from "@/lib/server/http";
import { certPublicKey } from "@/lib/server/certSign";

/**
 * The public key that signs every Typing Yatra certificate (Ed25519).
 * Anyone can check a certificate offline: verify the signature over the
 * payload stored in the PDF metadata ("TYCertificate") with this key.
 */
export const GET = route(async () => ok({ ...certPublicKey(), payloadFormat: "TY-CERT-1|code|name|kind|examName|language|netWpm|accuracy|durationSec|passed|issuedAt" }));
