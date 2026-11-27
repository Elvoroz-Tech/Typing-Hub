"use client";

import Link from "next/link";
import { TOOLS_NAV } from "@/data/nav";
import { Icon } from "@/components/ui/Icon";
import { useI18n } from "@/components/providers/I18nProvider";
import { InstallButton } from "@/components/pwa/InstallButton";

/** Big, tappable tool cards — the "More" tab on phones. */
export function ToolsGrid() {
  const { L } = useI18n();
  return (
    <div className="th-tools-grid">
      {TOOLS_NAV.map((n) => (
        <Link key={n.href} href={n.href} className="th-tool-card">
          <Icon name={n.icon} size={26} />
          <strong>{L(n.label, n.hi)}</strong>
          <span>{L(n.desc, n.descHi)}</span>
        </Link>
      ))}
    </div>
  );
}

export function ToolsHeading() {
  const { L } = useI18n();
  return (
    <>
      <h1>{L("Tools", "टूल")}</h1>
      <p className="th-muted" style={{ maxWidth: "62ch" }}>
        {L("Free tools for exam day and for work. Nothing to install.", "परीक्षा के दिन और काम के लिए मुफ़्त टूल। कुछ भी इंस्टॉल नहीं करना।")}
      </p>
      <InstallButton />
    </>
  );
}
