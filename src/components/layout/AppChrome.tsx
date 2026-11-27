"use client";

import { usePathname } from "next/navigation";
import { SiteHeader } from "./SiteHeader";
import { A11yFab } from "@/components/a11y/A11yFab";
import { installSeenStore } from "@/lib/client/seen";
import { PwaManager } from "@/components/pwa/PwaManager";

// Register the "already seen sentences" memory before any passage is generated.
installSeenStore();

/** Public pages get header + tab bar; the admin panel has its own shell. */
export function AppChrome({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const admin = path.startsWith("/admin");
  return (
    <>
      <a href="#main" className="th-skip">Skip to content</a>
      {!admin && <SiteHeader />}
      <main id="main" className="th-main">{children}</main>
      <A11yFab />
      <PwaManager />
    </>
  );
}
