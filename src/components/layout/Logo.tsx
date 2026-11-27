import Link from "next/link";
import { siteConfig } from "@/config/site";

/** Wordmark: a key-cap glyph made from the name's first letter + the dynamic site name. */
export function Logo({ compact = false }: { compact?: boolean }) {
  const initial = siteConfig.name.trim().charAt(0).toUpperCase() || "T";
  return (
    <Link href="/" className="th-logo" aria-label={`${siteConfig.name} home`}>
      <span className="th-logo-cap" aria-hidden="true">
        {initial}
      </span>
      {!compact && <span className="th-logo-name">{siteConfig.name}</span>}
    </Link>
  );
}
