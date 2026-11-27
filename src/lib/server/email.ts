import "server-only";
import { siteConfig } from "@/config/site";
import { env } from "./env";

/**
 * Email sending. Sent directly from the request (no queue) — fine at this
 * scale and required on serverless. Providers:
 *   EMAIL_PROVIDER=sendgrid  → SendGrid API (free tier: 100/day)
 *   EMAIL_PROVIDER=smtp      → any SMTP server (e.g. Brevo/Gmail free tiers)
 *   EMAIL_PROVIDER=console   → logs to the server console (local dev)
 * Failures never throw to the caller; they return false.
 */

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function layout(title: string, bodyHtml: string) {
  const name = esc(siteConfig.name);
  return `<!doctype html><html><body style="margin:0;background:#0b0d14;font-family:Segoe UI,Arial,sans-serif;color:#e7e9f3">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" style="max-width:520px;background:#141826;border-radius:16px;padding:32px;border:1px solid #262c44">
<tr><td style="font-size:20px;font-weight:700;color:#a5b4fc;padding-bottom:16px">${name}</td></tr>
<tr><td style="font-size:18px;font-weight:600;padding-bottom:12px">${esc(title)}</td></tr>
<tr><td style="font-size:15px;line-height:1.6;color:#c3c8dc">${bodyHtml}</td></tr>
<tr><td style="font-size:12px;color:#7b82a0;padding-top:24px">You received this email because of activity on your ${name} account. If this wasn't you, you can ignore it — your account is safe.</td></tr>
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
  contactReceived: (name: string) => ({
    subject: `We got your message — ${siteConfig.name}`,
    html: layout("Thanks for reaching out", `Hi ${esc(name)},<br>We received your message and will reply within 2 working days.`),
    text: `Hi ${name}, we received your message and will reply within 2 working days.`,
  }),
};

export async function sendEmail(to: string, msg: { subject: string; html: string; text: string }): Promise<boolean> {
  const e = env();
  const from = e.EMAIL_FROM || siteConfig.supportEmail;
  try {
    if (e.EMAIL_PROVIDER === "sendgrid" && e.SENDGRID_API_KEY) {
      const sg = (await import("@sendgrid/mail")).default;
      sg.setApiKey(e.SENDGRID_API_KEY);
      await sg.send({ to, from: { email: from, name: siteConfig.name }, ...msg });
      return true;
    }
    if (e.EMAIL_PROVIDER === "smtp" && e.SMTP_HOST) {
      const nodemailer = (await import("nodemailer")).default;
      const t = nodemailer.createTransport({
        host: e.SMTP_HOST,
        port: e.SMTP_PORT || 587,
        secure: (e.SMTP_PORT || 587) === 465,
        auth: e.SMTP_USER ? { user: e.SMTP_USER, pass: e.SMTP_PASS } : undefined,
      });
      await t.sendMail({ to, from: `"${siteConfig.name}" <${from}>`, ...msg });
      return true;
    }
    // console provider (dev) — never log in production
    if (e.NODE_ENV !== "production") {
      console.info(`[email:console] to=${to} subject="${msg.subject}"\n${msg.text}`);
      return true;
    }
    console.error("[email] no provider configured in production");
    return false;
  } catch (err) {
    console.error("[email] send failed", (err as Error)?.message);
    return false;
  }
}
