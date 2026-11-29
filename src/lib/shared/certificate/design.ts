import QRCode from "qrcode";
import { securityHash } from "./payload";

/**
 * Certificate artwork — one SVG used for the on-screen certificate AND the PDF.
 *
 * Anti-forgery features (all generated from the certificate's own data):
 *  - guilloché rosettes and background curves whose shape is seeded by the digital
 *    signature, so every certificate has a unique pattern that can be compared with
 *    the one on the public verify page;
 *  - personalised microtext (number + name) in the frame and across the background —
 *    it breaks up when a certificate is photocopied, scanned or edited;
 *  - a diagonal watermark, a holographic-style seal with the number in its ring text,
 *    a "digitally signed" stamp, a QR code that carries part of the signature, and the
 *    printed security hash.
 * The real proof is the Ed25519 signature checked on /verify/<number>.
 */
export interface CertArtInput {
  code: string;
  name: string;
  kind: string;
  examName?: string | null;
  language: string;
  netWpm: number;
  accuracy: number;
  durationSec: number;
  passed?: boolean | null;
  issuedAt: string | Date;
  sig?: string | null;
  verifyUrl: string;
  host: string;
}

/** Where and how the name is drawn (the PDF draws it natively for correct Indic shaping). */
export function nameLayout(name: string) {
  const deva = hasDeva(name);
  return { x: CERT_W / 2, y: 322, size: fit(name, 720, deva ? 50 : 62, deva ? 0.62 : 0.46), deva };
}

export const CERT_W = 1123;
export const CERT_H = 794;

const F_SERIF = "'Cormorant Garamond', 'Times New Roman', serif";
const F_SANS = "Lexend, 'Helvetica Neue', Arial, sans-serif";
const F_DEVA = "'Noto Sans Devanagari', 'Noto Sans', sans-serif";

const GOLD = "#a07a26";
const INK = "#1f2459";
const RED = "#b4233c";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const r2 = (n: number) => Math.round(n * 100) / 100;
const hasDeva = (s: string) => /[ऀ-ॿ]/.test(s);

/** Small deterministic PRNG seeded from a string (signature or number). */
function rng(seedStr: string) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) h = Math.imul(h ^ seedStr.charCodeAt(i), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hypotrochoid / epitrochoid curve — the classic banknote guilloché. */
function guilloche(cx: number, cy: number, R: number, r: number, d: number, turns: number, scale: number, steps = 900): string {
  let p = "";
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2 * turns;
    const x = (R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t);
    const y = (R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t);
    p += `${i ? "L" : "M"}${r2(cx + x * scale)} ${r2(cy + y * scale)}`;
  }
  return p;
}

function rosette(cx: number, cy: number, size: number, rand: () => number, stroke: string, op: number, width = 0.5) {
  // R prime and larger than r → always a full rosette with R lobes (never a triangle)
  const R = [11, 13, 17, 19][Math.floor(rand() * 4)]!;
  const r = 3 + Math.floor(rand() * 5);
  const d = r * (0.7 + rand() * 0.5);
  const s = size / (R - r + d);
  const turns = r / gcd(R, r);
  const out: string[] = [];
  for (let k = 0; k < 3; k++) out.push(`<path d="${guilloche(cx, cy, R, r, d * (1 - k * 0.22), turns, s * (1 - k * 0.12), 700)}" fill="none" stroke="${stroke}" stroke-opacity="${op}" stroke-width="${width}"/>`);
  return out.join("");
}
function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a;
}

/** Text laid out around a circle, one glyph at a time (works in browsers and the PDF renderer). */
function ringText(text: string, cx: number, cy: number, radius: number, size: number, fill: string, weight = 600) {
  const chars = [...text];
  const step = 360 / chars.length;
  return chars
    .map((ch, i) => {
      const a = -90 + i * step;
      const rad = (a * Math.PI) / 180;
      const x = cx + radius * Math.cos(rad);
      const y = cy + radius * Math.sin(rad);
      return `<text x="${r2(x)}" y="${r2(y)}" transform="rotate(${r2(a + 90)} ${r2(x)} ${r2(y)})" text-anchor="middle" font-family="${F_SANS}" font-size="${size}" font-weight="${weight}" fill="${fill}">${esc(ch)}</text>`;
    })
    .join("");
}

function starburst(cx: number, cy: number, rOut: number, rIn: number, points: number) {
  let d = "";
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 ? rIn : rOut;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    d += `${i ? "L" : "M"}${r2(cx + r * Math.cos(a))} ${r2(cy + r * Math.sin(a))}`;
  }
  return `${d}Z`;
}

function qrPath(text: string, x: number, y: number, size: number) {
  const q = QRCode.create(text, { errorCorrectionLevel: "M" });
  const n = q.modules.size;
  const cell = size / n;
  let d = "";
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) if (q.modules.get(r, c)) d += `M${r2(x + c * cell)} ${r2(y + r * cell)}h${r2(cell)}v${r2(cell)}h${r2(-cell)}z`;
  return d;
}

/** Fit a line of text into a width by shrinking the font size. */
function fit(text: string, max: number, size: number, perChar: number) {
  const est = [...text].length * size * perChar;
  return est > max ? Math.max(16, Math.floor((size * max) / est)) : size;
}

/** Simple word-wrap by an approximate character budget. */
function wrap(text: string, maxChars: number) {
  const out: string[] = [];
  let line = "";
  for (const w of text.split(" ")) {
    if ((line + " " + w).trim().length > maxChars && line) {
      out.push(line);
      line = w;
    } else line = (line + " " + w).trim();
  }
  if (line) out.push(line);
  return out;
}

const minutesLabel = (sec: number) => {
  const m = sec / 60;
  if (m < 1) return `${Math.round(sec)}-second`;
  return Number.isInteger(Math.round(m * 2) / 2) ? `${Math.round(m)}-minute` : `${(Math.round(m * 2) / 2).toFixed(1)}-minute`;
};

export function certificateSvg(c: CertArtInput, opts: { omitName?: boolean } = {}): string {
  const W = CERT_W;
  const H = CERT_H;
  const rand = rng(c.sig || c.code);
  const hash = securityHash(c.sig);
  const issued = new Date(c.issuedAt);
  const dateLong = issued.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
  const isExam = c.kind === "exam" && !!c.examName;
  const achievement = isExam && c.passed;
  const lang = c.language === "hindi" ? "Hindi" : c.language === "english" ? "English" : c.language[0]!.toUpperCase() + c.language.slice(1);
  const title2 = achievement ? "of Exam-Pace Achievement" : "of Typing Proficiency";
  const statement = isExam
    ? `has completed a ${minutesLabel(c.durationSec)} ${lang} typing test in the ${c.examName} pattern on Typing Yatra${achievement ? ", qualifying at the required exam speed" : ""}, with the results recorded below.`
    : `has completed a ${minutesLabel(c.durationSec)} ${lang} typing test on Typing Yatra, with the results recorded below.`;
  const nl = nameLayout(c.name);
  const nameFont = nl.deva ? F_DEVA : F_SERIF;
  // microprint uses a Latin font: include the name only when it is written in Latin letters
  const latinName = /^[\p{Script=Latin}\s.'-]+$/u.test(c.name) ? `${c.name.toUpperCase()} • ` : "";
  const micro = `TYPING YATRA • POWERED BY ELVOROZ • CERTIFICATE ${c.code} • ${latinName}`;
  const verifyWithSig = c.sig ? `${c.verifyUrl}?s=${c.sig.slice(0, 22)}` : c.verifyUrl;

  const parts: string[] = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Typing Yatra certificate ${esc(c.code)} for ${esc(c.name)}">`);
  parts.push(`<defs>
    <radialGradient id="ty-paper" cx="50%" cy="42%" r="75%"><stop offset="0" stop-color="#fffdf8"/><stop offset="0.7" stop-color="#fbf6ea"/><stop offset="1" stop-color="#f3ead4"/></radialGradient>
    <linearGradient id="ty-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7d5d17"/><stop offset="0.35" stop-color="#d9b85c"/><stop offset="0.55" stop-color="#f3dc8f"/><stop offset="0.8" stop-color="#b38a2e"/><stop offset="1" stop-color="#7a5a14"/></linearGradient>
    <linearGradient id="ty-holo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7eb3"/><stop offset="0.2" stop-color="#ffd36e"/><stop offset="0.4" stop-color="#7ef0c3"/><stop offset="0.6" stop-color="#7ec8ff"/><stop offset="0.8" stop-color="#b79cff"/><stop offset="1" stop-color="#ff7eb3"/></linearGradient>
    <linearGradient id="ty-ink" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2b2f7a"/><stop offset="1" stop-color="#4338ca"/></linearGradient>
  </defs>`);

  // paper + background guilloché
  parts.push(`<rect width="${W}" height="${H}" fill="url(#ty-paper)"/>`);
  for (let k = 0; k < 2; k++) parts.push(rosette(W / 2, H / 2 + 10, 360 - k * 90, rand, k ? "#3d4bb0" : GOLD, k ? 0.07 : 0.11, 0.55));
  // personalised microprint rows across the page (very faint)
  for (let i = 0; i < 15; i++) {
    const y = 70 + i * 46;
    parts.push(`<text x="40" y="${y}" font-family="${F_SANS}" font-size="5.2" fill="${INK}" fill-opacity="0.075" letter-spacing="0.6">${esc(micro.repeat(9))}</text>`);
  }
  // diagonal watermark
  parts.push(`<text x="${W / 2}" y="${H / 2 + 40}" text-anchor="middle" transform="rotate(-22 ${W / 2} ${H / 2})" font-family="${F_SERIF}" font-size="150" font-weight="700" fill="${INK}" fill-opacity="0.035" letter-spacing="14">TYPING YATRA</text>`);

  // frame: outer gold, microtext band, inner line
  parts.push(`<rect x="18" y="18" width="${W - 36}" height="${H - 36}" rx="6" fill="none" stroke="url(#ty-gold)" stroke-width="5"/>`);
  parts.push(`<rect x="27" y="27" width="${W - 54}" height="${H - 54}" rx="4" fill="none" stroke="${GOLD}" stroke-width="0.8"/>`);
  parts.push(`<rect x="38" y="38" width="${W - 76}" height="${H - 76}" rx="3" fill="none" stroke="${GOLD}" stroke-width="1.4"/>`);
  const band = micro.repeat(8);
  parts.push(`<text x="44" y="35.4" font-family="${F_SANS}" font-size="5.6" fill="${GOLD}" letter-spacing="0.5">${esc(band.slice(0, 260))}</text>`);
  parts.push(`<text x="44" y="${H - 30}" font-family="${F_SANS}" font-size="5.6" fill="${GOLD}" letter-spacing="0.5">${esc(band.slice(17, 277))}</text>`);
  parts.push(`<text x="0" y="0" transform="translate(35.4 ${H - 44}) rotate(-90)" font-family="${F_SANS}" font-size="5.6" fill="${GOLD}" letter-spacing="0.5">${esc(band.slice(5, 180))}</text>`);
  parts.push(`<text x="0" y="0" transform="translate(${W - 35.4} 44) rotate(90)" font-family="${F_SANS}" font-size="5.6" fill="${GOLD}" letter-spacing="0.5">${esc(band.slice(9, 184))}</text>`);
  // corner rosettes
  for (const [x, y] of [[62, 62], [W - 62, 62], [62, H - 62], [W - 62, H - 62]] as const) {
    parts.push(rosette(x, y, 30, rand, GOLD, 0.75, 0.6));
    parts.push(`<circle cx="${x}" cy="${y}" r="3" fill="${GOLD}"/>`);
  }

  // header: brand
  parts.push(`<g transform="translate(${W / 2 - 112} 66)">
    <rect width="38" height="38" rx="9" fill="url(#ty-ink)"/>
    <text x="19" y="27" text-anchor="middle" font-family="${F_SANS}" font-size="22" font-weight="700" fill="#fff">T</text>
    <text x="50" y="21" font-family="${F_SANS}" font-size="20" font-weight="700" fill="${INK}" letter-spacing="3.2">TYPING YATRA</text>
    <text x="51" y="35" font-family="${F_SANS}" font-size="9.2" fill="#6b6f8f" letter-spacing="1.6">POWERED BY  ELVOROZ</text>
  </g>`);
  parts.push(`<text x="${W - 104}" y="80" text-anchor="end" font-family="${F_SANS}" font-size="10" fill="#6b6f8f" letter-spacing="1">CERTIFICATE NO.</text>`);
  parts.push(`<text x="${W - 104}" y="97" text-anchor="end" font-family="${F_SANS}" font-size="14" font-weight="700" fill="${INK}" letter-spacing="1.4">${esc(c.code)}</text>`);
  parts.push(`<text x="104" y="80" font-family="${F_SANS}" font-size="10" fill="#6b6f8f" letter-spacing="1">ISSUED</text>`);
  parts.push(`<text x="104" y="97" font-family="${F_SANS}" font-size="14" font-weight="700" fill="${INK}">${esc(dateLong)}</text>`);

  // title
  parts.push(`<text x="${W / 2}" y="168" text-anchor="middle" font-family="${F_SERIF}" font-size="56" font-weight="700" fill="url(#ty-gold)" letter-spacing="12">CERTIFICATE</text>`);
  parts.push(`<text x="${W / 2}" y="200" text-anchor="middle" font-family="${F_SERIF}" font-size="25" font-style="italic" fill="${INK}">${esc(title2)}</text>`);
  // ornament
  parts.push(`<path d="M${W / 2 - 150} 220 H${W / 2 - 14} M${W / 2 + 14} 220 H${W / 2 + 150}" stroke="${GOLD}" stroke-width="1"/><path d="M${W / 2} 213 l7 7 -7 7 -7 -7z" fill="${GOLD}"/>`);

  // recipient
  parts.push(`<text x="${W / 2}" y="258" text-anchor="middle" font-family="${F_SANS}" font-size="14" fill="#5a5e7d" letter-spacing="2">THIS IS TO CERTIFY THAT</text>`);
  if (!opts.omitName) parts.push(`<text x="${nl.x}" y="${nl.y}" text-anchor="middle" font-family="${nameFont}" font-size="${nl.size}" font-weight="700" fill="${INK}">${esc(c.name)}</text>`);
  parts.push(`<path d="M${W / 2 - 300} 342 H${W / 2 + 300}" stroke="url(#ty-gold)" stroke-width="1.6"/>`);
  wrap(statement, 92).forEach((line, i) => parts.push(`<text x="${W / 2}" y="${372 + i * 21}" text-anchor="middle" font-family="${F_SANS}" font-size="14.5" fill="#3b3f5e">${esc(line)}</text>`));

  // stats medallions
  const stats: [string, string, string][] = [
    [String(Math.round(c.netWpm)), "WPM", "NET SPEED"],
    [`${(Math.round(c.accuracy * 10) / 10).toFixed(1)}`, "%", "ACCURACY"],
    [c.durationSec >= 60 ? String(Math.round(c.durationSec / 60)) : String(Math.round(c.durationSec)), c.durationSec >= 60 ? "MIN" : "SEC", "TEST LENGTH"],
  ];
  if (isExam) stats.push([achievement ? "PASS" : "—", achievement ? "EXAM PACE" : "PRACTICE", "RESULT"]);
  const sw = 150;
  const sx0 = W / 2 - (stats.length * sw) / 2 + sw / 2;
  stats.forEach(([v, u, l], i) => {
    const x = sx0 + i * sw;
    const y = 478;
    parts.push(`<circle cx="${x}" cy="${y}" r="43" fill="#fffaf0" stroke="url(#ty-gold)" stroke-width="2.2"/><circle cx="${x}" cy="${y}" r="37" fill="none" stroke="${GOLD}" stroke-width="0.6" stroke-dasharray="1.5 2.5"/>`);
    parts.push(`<text x="${x}" y="${y + 6}" text-anchor="middle" font-family="${F_SANS}" font-size="${v.length > 4 ? 18 : v.length > 3 ? 22 : 26}" font-weight="700" fill="${INK}">${esc(v)}</text>`);
    parts.push(`<text x="${x}" y="${y + 22}" text-anchor="middle" font-family="${F_SANS}" font-size="8.5" font-weight="600" fill="${GOLD}" letter-spacing="1">${esc(u)}</text>`);
    parts.push(`<text x="${x}" y="${y + 62}" text-anchor="middle" font-family="${F_SANS}" font-size="9.5" font-weight="600" fill="#5a5e7d" letter-spacing="1.6">${esc(l)}</text>`);
  });

  // signature block (left)
  const sy = 650;
  parts.push(`<path d="M100 ${sy - 8} c 10 -26 22 -44 30 -40 c 8 4 -6 34 -12 44 c 14 -22 30 -40 38 -34 c 6 6 -10 26 -4 28 c 8 2 14 -16 22 -16 c 8 0 2 14 10 14 c 10 0 14 -14 24 -14 c 8 0 4 12 12 12 c 12 0 26 -10 44 -14 M112 ${sy - 4} c 40 -6 90 -10 150 -14" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`);
  parts.push(`<path d="M92 ${sy} H300" stroke="${INK}" stroke-width="0.9"/>`);
  parts.push(`<text x="92" y="${sy + 18}" font-family="${F_SANS}" font-size="11.5" font-weight="700" fill="${INK}">Authorised signatory</text>`);
  parts.push(`<text x="92" y="${sy + 34}" font-family="${F_SANS}" font-size="10.5" fill="#5a5e7d">Typing Yatra · a product of ELVOROZ</text>`);

  // seal (centre bottom) with holographic sheen + ring text
  const cx = W / 2;
  const cy = 640;
  parts.push(`<path d="${starburst(cx, cy, 70, 62, 48)}" fill="url(#ty-gold)"/>`);
  parts.push(`<path d="${starburst(cx, cy, 70, 62, 48)}" fill="url(#ty-holo)" fill-opacity="0.28"/>`);
  parts.push(`<circle cx="${cx}" cy="${cy}" r="58" fill="none" stroke="#fff6d8" stroke-width="1.2"/>`);
  parts.push(`<circle cx="${cx}" cy="${cy}" r="56" fill="#9a7420"/>`);
  parts.push(rosette(cx, cy, 52, rand, "#ffe9a8", 0.55, 0.5));
  parts.push(`<circle cx="${cx}" cy="${cy}" r="35" fill="#8a6619" stroke="#ffe9a8" stroke-width="0.8"/>`);
  parts.push(ringText(`★ TYPING YATRA ★ VERIFIED ORIGINAL ★ ${c.code} `, cx, cy, 45, 7.4, "#fff3cf", 700));
  parts.push(`<text x="${cx}" y="${cy + 2}" text-anchor="middle" font-family="${F_SERIF}" font-size="26" font-weight="700" fill="#fff3cf">TY</text>`);
  parts.push(`<text x="${cx}" y="${cy + 17}" text-anchor="middle" font-family="${F_SANS}" font-size="8" font-weight="700" fill="#fff3cf" letter-spacing="1.5">${issued.getFullYear()}</text>`);

  // "digitally signed" rubber stamp (overlapping the seal like a real stamp)
  parts.push(`<g transform="rotate(-11 ${cx + 150} ${cy + 4})" opacity="0.82">
    <rect x="${cx + 82}" y="${cy - 26}" width="136" height="58" rx="8" fill="none" stroke="${RED}" stroke-width="2.6"/>
    <rect x="${cx + 87}" y="${cy - 21}" width="126" height="48" rx="5" fill="none" stroke="${RED}" stroke-width="0.9"/>
    <text x="${cx + 150}" y="${cy - 5}" text-anchor="middle" font-family="${F_SANS}" font-size="12" font-weight="700" fill="${RED}" letter-spacing="1.6">DIGITALLY</text>
    <text x="${cx + 150}" y="${cy + 10}" text-anchor="middle" font-family="${F_SANS}" font-size="12" font-weight="700" fill="${RED}" letter-spacing="1.6">SIGNED</text>
    <text x="${cx + 150}" y="${cy + 23}" text-anchor="middle" font-family="${F_SANS}" font-size="7" font-weight="600" fill="${RED}" letter-spacing="0.8">ED25519 · ${esc(issued.toISOString().slice(0, 10))}</text>
  </g>`);

  // QR (right) — carries the number and the first part of the signature
  const qs = 96;
  const qx = W - 92 - qs;
  const qy = 574;
  parts.push(`<rect x="${qx - 7}" y="${qy - 7}" width="${qs + 14}" height="${qs + 14}" rx="8" fill="#fff" stroke="${GOLD}" stroke-width="1"/>`);
  parts.push(`<path d="${qrPath(verifyWithSig, qx, qy, qs)}" fill="${INK}"/>`);
  parts.push(`<text x="${qx + qs / 2}" y="${qy + qs + 22}" text-anchor="middle" font-family="${F_SANS}" font-size="9.5" font-weight="600" fill="#5a5e7d" letter-spacing="1">SCAN TO VERIFY</text>`);

  // security footer
  parts.push(`<text x="${W / 2}" y="${H - 58}" text-anchor="middle" font-family="${F_SANS}" font-size="9.6" fill="#4a4e6d" letter-spacing="0.6">SECURITY HASH  ${esc(hash)}   ·   VERIFY AT  ${esc(`${c.host}/verify/${c.code}`)}</text>`);
  parts.push(`<text x="${W / 2}" y="${H - 45}" text-anchor="middle" font-family="${F_SANS}" font-size="7.6" fill="#7a7e98">Practice certificate for a typing test taken on ${esc(c.host)}. It is not an official government qualification. Only the record on the verify page is authoritative.</text>`);

  parts.push(`</svg>`);
  return parts.join("");
}
