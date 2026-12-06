import type { NextRequest } from "next/server";
import { route, ok, fail, HttpError } from "@/lib/server/http";
import { env } from "@/lib/server/env";
import { requireAdmin } from "@/lib/server/auth";
import { enforce, LIMITS } from "@/lib/server/rateLimit";
import { audit } from "@/lib/server/audit";

const IMAGE_MAX = 5 * 1024 * 1024;
const VIDEO_MAX = 40 * 1024 * 1024;

/** Checks the real file type from its first bytes (the declared type alone can lie). */
function sniff(buf: Buffer): { kind: "image" | "video"; type: string } | null {
  const at = (i: number, bytes: number[]) => bytes.every((b, k) => buf[i + k] === b);
  if (at(0, [0xff, 0xd8, 0xff])) return { kind: "image", type: "jpeg" };
  if (at(0, [0x89, 0x50, 0x4e, 0x47])) return { kind: "image", type: "png" };
  if (at(0, [0x47, 0x49, 0x46, 0x38])) return { kind: "image", type: "gif" };
  if (at(0, [0x52, 0x49, 0x46, 0x46]) && at(8, [0x57, 0x45, 0x42, 0x50])) return { kind: "image", type: "webp" };
  if (at(4, [0x66, 0x74, 0x79, 0x70])) return { kind: "video", type: "mp4" };
  if (at(0, [0x1a, 0x45, 0xdf, 0xa3])) return { kind: "video", type: "webm" };
  return null;
}

/**
 * Upload an ad image (JPG/PNG/WebP/GIF, 5 MB) or video (MP4/WebM, 40 MB) to Cloudinary (the same account as avatars).
 * Answers 503 when Cloudinary isn't configured — admins can still paste an https:// address.
 */
export const POST = route(async (req: NextRequest) => {
  const me = await requireAdmin();
  await enforce(LIMITS.adUpload, String(me._id));
  const e = env();
  if (!e.CLOUDINARY_CLOUD_NAME || !e.CLOUDINARY_API_KEY || !e.CLOUDINARY_API_SECRET) {
    return fail(503, "Uploads need Cloudinary (CLOUDINARY_* in .env). Paste an https:// address of the image or video instead.");
  }
  if (Number(req.headers.get("content-length") || 0) > VIDEO_MAX + 256 * 1024) throw new HttpError(413, "Files must be under 40 MB.");
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return fail(400, "Choose a file to upload.");
  const buf = Buffer.from(await file.arrayBuffer());
  const t = sniff(buf);
  if (!t) return fail(415, "Use a JPG, PNG, WebP or GIF image, or an MP4 / WebM video.");
  if (t.kind === "image" && buf.length > IMAGE_MAX) return fail(413, "Images must be under 5 MB.");
  if (t.kind === "video" && buf.length > VIDEO_MAX) return fail(413, "Videos must be under 40 MB.");

  const { v2: cloudinary } = await import("cloudinary");
  cloudinary.config({ cloud_name: e.CLOUDINARY_CLOUD_NAME, api_key: e.CLOUDINARY_API_KEY, api_secret: e.CLOUDINARY_API_SECRET, secure: true });
  const uploaded = await new Promise<{ secure_url: string; public_id: string; width?: number; height?: number; duration?: number }>((resolve, reject) => {
    cloudinary.uploader
      .upload_stream({ folder: "typingyatra/campaigns", resource_type: t.kind, overwrite: false }, (err, res) => (err || !res ? reject(err) : resolve(res)))
      .end(buf);
  });
  await audit(req, "admin.ad_media_uploaded", { id: me._id, kind: "admin" }, { kind: t.kind, type: t.type, bytes: buf.length, id: uploaded.public_id });
  return ok({ url: uploaded.secure_url, kind: t.kind, width: uploaded.width, height: uploaded.height, duration: uploaded.duration });
});
