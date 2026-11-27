import type { NextRequest } from "next/server";
import { route, readJson, ok, clientIp } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { enforce, LIMITS } from "@/lib/server/rateLimit";
import { sendEmail, templates } from "@/lib/server/email";
import { contactSchema } from "@/lib/shared/validators";
import { Enquiry } from "@/models/Enquiry";

export const POST = route(async (req: NextRequest) => {
  const ip = clientIp(req);
  await enforce(LIMITS.contact, ip);
  const body = await readJson(req, contactSchema);
  // Honeypot filled → pretend success, store nothing (bots learn nothing).
  if (body.website) return ok({ message: "Thanks! We'll get back to you soon." });
  await enforce(LIMITS.contact, `email:${body.email}`);
  await connectDB();
  await Enquiry().create({ name: body.name, email: body.email, subject: body.subject, message: body.message, ip });
  await sendEmail(body.email, templates.contactReceived(body.name));
  return ok({ message: "Thanks! We'll get back to you within 2 working days." });
});
