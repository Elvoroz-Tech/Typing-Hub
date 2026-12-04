import "server-only";
import { siteConfig } from "@/config/site";
import { env } from "./env";

/**
 * Email sending. Sent directly from the request (no queue) — fine at this
 * scale and required on serverless. Providers:
 *   EMAIL_PROVIDER=twilio   → Twilio Email API (POST https://comms.twilio.com/v1/Emails,
 *                             HTTP Basic auth with TWILIO_EMAIL_API_KEY : TWILIO_EMAIL_API_SECRET)
 *   EMAIL_PROVIDER=console  → logs to the server console (local dev only)
 * Failures never throw to the caller; they return false.
 */

const TWILIO_EMAIL_URL = "https://comms.twilio.com/v1/Emails";
const TWILIO_TIMEOUT_MS = 10_000;

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function contactLine() {
  let c: string = siteConfig.supportEmail;
  try {
    c = env().CONTACT_EMAIL || c;
  } catch {
    /* env not valid yet (e.g. build-time) — fall back to the public support address */
  }
  return c ? `<br><br>Questions? Write to <a href="mailto:${esc(c)}" style="color:#a5b4fc">${esc(c)}</a>.` : "";
}

function layout(title: string, bodyHtml: string) {
  const name = esc(siteConfig.name);
  return `<!doctype html><html><body style="margin:0;background:#0b0d14;font-family:Segoe UI,Arial,sans-serif;color:#e7e9f3">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" style="max-width:520px;background:#141826;border-radius:16px;padding:32px;border:1px solid #262c44">
<tr><td style="font-size:20px;font-weight:700;color:#a5b4fc;padding-bottom:16px">${name}</td></tr>
<tr><td style="font-size:18px;font-weight:600;padding-bottom:12px">${esc(title)}</td></tr>
<tr><td style="font-size:15px;line-height:1.6;color:#c3c8dc">${bodyHtml}</td></tr>
<tr><td style="font-size:12px;color:#7b82a0;padding-top:24px">You received this email because of activity on your ${name} account. If this wasn't you, you can ignore it — your account is safe.${contactLine()}</td></tr>
</table></td></tr></table></body></html>`;
}

const codeBlock = (code: string) =>
  `<div style="font-size:32px;letter-spacing:10px;font-weight:700;color:#fff;background:#1d2235;border-radius:12px;padding:16px;text-align:center;margin:16px 0">${esc(code)}</div>`;

export const templates = {
  verifyEmail: (name: string, otp: string) => ({
    subject: `${siteConfig.name}: your verification code is ${otp}`,
    html: layout("Verify your email", `Hi ${esc(name)},<br>Use this code to verify your email. It expires in 10 minutes.${codeBlock(otp)}`),
    text: `Your ${siteConfig.name} verification code is ${otp}. It expires in 10 minutes.`,
  }),
  resetPassword: (name: string, otp: string) => ({
    subject: `${siteConfig.name}: password reset code`,
    html: layout("Reset your password", `Hi ${esc(name)},<br>Use this code to reset your password. It expires in 10 minutes.${codeBlock(otp)}`),
    text: `Your ${siteConfig.name} password reset code is ${otp}. It expires in 10 minutes.`,
  }),
  passwordChanged: (name: string) => ({
    subject: `${siteConfig.name}: your password was changed`,
    html: layout("Password changed", `Hi ${esc(name)},<br>Your password was just changed and all other devices were signed out. If this wasn't you, reset your password immediately.`),
    text: `Your ${siteConfig.name} password was changed. If this wasn't you, reset it immediately.`,
  }),
  adminInvite: (link: string, role: string) => ({
    subject: `You're invited to the ${siteConfig.name} admin panel`,
    html: layout("Admin invitation", `You've been invited as <b>${esc(role)}</b>. This link expires in 48 hours.<br><br><a href="${esc(link)}" style="color:#a5b4fc">Accept invitation</a>`),
    text: `You've been invited as ${role}. Accept: ${link} (expires in 48 hours)`,
  }),
  /** Security notice to every admin (v2.7.0): new admin, admin removed, 2FA off, prices changed. */
  adminNotice: (title: string, lines: string[]) => ({
    subject: `[${siteConfig.name} admin] ${title}`,
    html: layout(title, lines.map((l) => esc(l)).join("<br>") + "<br><br>If you did not expect this, sign in to the admin panel, check Admins and the audit log, and change your password."),
    text: `${title}\n\n${lines.join("\n")}\n\nIf you did not expect this, sign in to the admin panel, check Admins and the audit log, and change your password.`,
  }),
  contactReceived: (name: string) => ({
    subject: `We got your message — ${siteConfig.name}`,
    html: layout("Thanks for reaching out", `Hi ${esc(name)},<br>We received your message and will reply within 2 working days.`),
    text: `Hi ${name}, we received your message and will reply within 2 working days.`,
  }),
};

export async function sendEmail(to: string, msg: { subject: string; html: string; text: string }): Promise<boolean> {
  const e = env();
  const fromAddress = e.EMAIL_FROM || siteConfig.supportEmail;
  const fromName = e.EMAIL_FROM_NAME || siteConfig.name;
  const contact = e.CONTACT_EMAIL || siteConfig.supportEmail;
  const text = contact ? `${msg.text}\n\nQuestions? Write to ${contact}.` : msg.text;
  try {
    const twilioReady = !!(e.TWILIO_EMAIL_API_KEY && e.TWILIO_EMAIL_API_SECRET);
    // Local dev without keys: fall through to the console printer instead of failing sign-up / OTP flows.
    if (e.EMAIL_PROVIDER === "twilio" && (twilioReady || e.NODE_ENV === "production")) {
      if (!twilioReady) {
        console.error("[email] EMAIL_PROVIDER=twilio but TWILIO_EMAIL_API_KEY / TWILIO_EMAIL_API_SECRET are missing");
        return false;
      }
      const auth = Buffer.from(`${e.TWILIO_EMAIL_API_KEY}:${e.TWILIO_EMAIL_API_SECRET}`).toString("base64");
      const res = await fetch(TWILIO_EMAIL_URL, {
        method: "POST",
        headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: { address: fromAddress, name: fromName },
          to: [{ address: to }],
          content: { subject: msg.subject, html: msg.html, text },
        }),
        signal: AbortSignal.timeout(TWILIO_TIMEOUT_MS),
      });
      // The Email API is asynchronous: 202 Accepted = queued for delivery.
      if (res.ok) return true;
      const detail = await res.text().catch(() => "");
      console.error(`[email] twilio responded ${res.status}`, detail.slice(0, 300));
      return false;
    }
    // console provider (dev) — never log in production
    if (e.NODE_ENV !== "production") {
      console.info(`[email:console] to=${to} subject="${msg.subject}"\n${text}`);
      return true;
    }
    console.error("[email] no provider configured in production (set EMAIL_PROVIDER=twilio)");
    return false;
  } catch (err) {
    console.error("[email] send failed", (err as Error)?.message);
    return false;
  }
}
