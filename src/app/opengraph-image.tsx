import { ImageResponse } from "next/og";
import { siteConfig } from "@/config/site";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = `${siteConfig.name} — typing practice for government exams`;

export default function OG() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "linear-gradient(135deg, #121a30 0%, #2235a8 100%)", color: "#fff" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <div style={{ width: 88, height: 88, borderRadius: 22, background: "#f2a93b", color: "#2b1d05", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 56, fontWeight: 800 }}>
            {siteConfig.name.charAt(0).toUpperCase()}
          </div>
          <div style={{ fontSize: 52, fontWeight: 800 }}>{siteConfig.name}</div>
        </div>
        <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.1, maxWidth: 1000 }}>Practice the typing test you’re actually sitting.</div>
        <div style={{ fontSize: 30, opacity: 0.85 }}>SSC · RRB · High Courts · CPCT · State exams — English & Hindi</div>
      </div>
    ),
    size,
  );
}
