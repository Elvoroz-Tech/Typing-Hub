import type { NextRequest } from "next/server";
import { route, ok, fail, HttpError } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { env } from "@/lib/server/env";
import { requireUser } from "@/lib/server/auth";
import { enforce, LIMITS } from "@/lib/server/rateLimit";
import { User, publicUser } from "@/models/User";

const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED = { "image/jpeg": [0xff, 0xd8, 0xff], "image/png": [0x89, 0x50, 0x4e, 0x47], "image/webp": [0x52, 0x49, 0x46, 0x46] } as const;

/** Avatar upload → Cloudinary. Checks size, declared type AND magic bytes. */
export const POST = route(async (req: NextRequest) => {
  const me = await requireUser();
  await enforce(LIMITS.upload, String(me._id));
  const e = env();
  if (!e.CLOUDINARY_CLOUD_NAME || !e.CLOUDINARY_API_KEY || !e.CLOUDINARY_API_SECRET) return fail(503, "Avatar uploads are not configured.");
  if (Number(req.headers.get("content-length") || 0) > MAX_BYTES + 64 * 1024) throw new HttpError(413, "Image must be under 2 MB");
  const form = await req.formData();
  const file = form.get("avatar");
  if (!(file instanceof File)) return fail(400, "Choose an image to upload.");
  if (file.size > MAX_BYTES) return fail(413, "Image must be under 2 MB.");
  const sig = ALLOWED[file.type as keyof typeof ALLOWED];
  if (!sig) return fail(415, "Use a JPG, PNG or WebP image.");
  const buf = Buffer.from(await file.arrayBuffer());
  if (!sig.every((b, i) => buf[i] === b)) return fail(415, "That file isn't a valid image.");

  const { v2: cloudinary } = await import("cloudinary");
  cloudinary.config({ cloud_name: e.CLOUDINARY_CLOUD_NAME, api_key: e.CLOUDINARY_API_KEY, api_secret: e.CLOUDINARY_API_SECRET, secure: true });
  const uploaded = await new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
    cloudinary.uploader
      .upload_stream(
        { folder: "typingyatra/avatars", public_id: String(me._id), overwrite: true, transformation: [{ width: 256, height: 256, crop: "fill", gravity: "face" }], resource_type: "image" },
        (err, res) => (err || !res ? reject(err) : resolve(res)),
      )
      .end(buf);
  });
  await connectDB();
  const u = await User().findByIdAndUpdate(me._id, { $set: { avatar: { data: uploaded.secure_url, publicId: uploaded.public_id } } }, { new: true }).lean();
  return ok({ message: "Avatar updated.", user: publicUser(u!) });
});
