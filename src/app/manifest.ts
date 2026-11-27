import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: siteConfig.name,
    short_name: siteConfig.shortName,
    description: siteConfig.tagline,
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    lang: "en-IN",
    categories: ["education", "productivity"],
    shortcuts: [
      { name: "Exam typing tests", short_name: "Exams", url: "/exams" },
      { name: "Keyboard check", short_name: "Keyboard", url: "/keyboard-check" },
      { name: "Steno dictation", short_name: "Steno", url: "/steno" },
      { name: "Hindi keyboard", short_name: "Hindi", url: "/hindi-keyboard" },
    ],
    background_color: "#121a30",
    theme_color: "#3146c9",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
