import { ImageResponse } from "next/og";
import { siteConfig } from "@/config/site";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

/** App icon generated from the site name's first letter — renames update it automatically. */
export default function Icon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#3146c9", borderRadius: 112, color: "#fff", fontSize: 320, fontWeight: 800, boxShadow: "inset 0 -36px 0 rgba(0,0,0,0.22)" }}>
        {siteConfig.name.charAt(0).toUpperCase()}
      </div>
    ),
    size,
  );
}
