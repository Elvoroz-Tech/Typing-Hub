import { z } from "zod";

export const EXAM_EVENT_TYPES = ["notification", "application-open", "application-close", "admit-card", "exam-date", "result", "other"] as const;

export const eventSchema = z.object({
  examId: z.string().trim().min(1).max(80).regex(/^[a-z0-9_-]+$/i),
  examName: z.string().trim().min(2).max(120),
  eventType: z.enum(EXAM_EVENT_TYPES),
  eventDate: z.coerce.date(),
  description: z.string().trim().max(300).optional().default(""),
  officialLink: z.string().trim().url().max(500).refine((u) => /^https:\/\//.test(u), "Must be an https link").optional().or(z.literal("")),
  isActive: z.boolean().optional().default(true),
});
