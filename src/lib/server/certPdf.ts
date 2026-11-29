import "server-only";
import path from "node:path";
import PDFDocument from "pdfkit";
import SVGtoPDF from "svg-to-pdfkit";
import { certificateSvg, nameLayout, CERT_W, CERT_H, type CertArtInput } from "@/lib/shared/certificate/design";
import { certPayload } from "@/lib/shared/certificate/payload";

const NM = path.join(process.cwd(), "node_modules");
const FONTS = {
  serif: path.join(NM, "@fontsource/cormorant-garamond/files/cormorant-garamond-latin-700-normal.woff"),
  serifItalic: path.join(NM, "@fontsource/cormorant-garamond/files/cormorant-garamond-latin-600-italic.woff"),
  sans: path.join(NM, "@fontsource/lexend/files/lexend-latin-400-normal.woff"),
  sansBold: path.join(NM, "@fontsource/lexend/files/lexend-latin-600-normal.woff"),
  deva: path.join(NM, "@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-600-normal.woff"),
};

/** A4 landscape vector PDF of the certificate, with the signed data in its metadata. */
export async function certificatePdf(c: CertArtInput): Promise<Buffer> {
  const doc = new PDFDocument({
    size: "A4",
    layout: "landscape",
    margin: 0,
    info: {
      Title: `Typing Yatra certificate ${c.code}`,
      Author: "Typing Yatra (ELVOROZ)",
      Subject: `Certificate ${c.code} issued to ${c.name}. Verify at ${c.verifyUrl}`,
      Keywords: `typing certificate, ${c.code}, ed25519:${c.sig ?? "legacy"}`,
      Creator: "typingyatra.online",
      Producer: "Typing Yatra certificate service",
      CreationDate: new Date(c.issuedAt),
    },
  });
  doc.registerFont("TY-Serif", FONTS.serif);
  doc.registerFont("TY-SerifItalic", FONTS.serifItalic);
  doc.registerFont("TY-Sans", FONTS.sans);
  doc.registerFont("TY-SansBold", FONTS.sansBold);
  doc.registerFont("TY-Deva", FONTS.deva);
  // signed payload, for anyone who wants to check the signature offline
  (doc as unknown as { info: Record<string, unknown> }).info.TYCertificate = certPayload(c);
  (doc as unknown as { info: Record<string, unknown> }).info.TYSignature = c.sig ?? "";

  const chunks: Buffer[] = [];
  doc.on("data", (b: Buffer) => chunks.push(b));
  const done = new Promise<Buffer>((res, rej) => {
    doc.on("end", () => res(Buffer.concat(chunks)));
    doc.on("error", rej);
  });

  const scale = doc.page.width / CERT_W;
  SVGtoPDF(doc, certificateSvg(c, { omitName: true }), 0, 0, {
    width: CERT_W * scale,
    height: CERT_H * scale,
    assumePt: false,
    fontCallback: (family: string, bold: boolean, italic: boolean) => {
      const f = family.toLowerCase();
      if (f.includes("devanagari")) return "TY-Deva";
      if (f.includes("cormorant")) return italic ? "TY-SerifItalic" : "TY-Serif";
      return bold ? "TY-SansBold" : "TY-Sans";
    },
  });
  // The name is drawn with pdfkit's own text engine, which shapes Hindi and other
  // Indic scripts correctly (matras, conjuncts); the SVG renderer would not.
  const nl = nameLayout(c.name);
  doc
    .font(nl.deva ? "TY-Deva" : "TY-Serif")
    .fontSize(nl.size * scale)
    .fillColor("#1f2459")
    .text(c.name, 0, nl.y * scale, { width: doc.page.width, align: "center", lineBreak: false, baseline: "alphabetic" });
  doc.end();
  return done;
}
