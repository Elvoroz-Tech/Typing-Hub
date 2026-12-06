"use client";

import { usePathname } from "next/navigation";
import { SiteHeader } from "./SiteHeader";
import { A11yFab } from "@/components/a11y/A11yFab";
import { installSeenStore } from "@/lib/client/seen";
import { PwaManager } from "@/components/pwa/PwaManager";
import { AdsProvider } from "@/components/ads/AdsProvider";
import { TopBannerSlot, FloatingAdSlots } from "@/components/ads/GlobalAdSlots";
import { VisitTracker } from "@/components/analytics/VisitTracker";

// Register the "already seen sentences" memory before any passage is generated.
installSeenStore();

/** Public pages get header + tab bar; the admin panel has its own shell. */
export function AppChrome({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const admin = path.startsWith("/admin");
  // Ads (v2.10.0): one provider for every slot; site-wide placements are off until an admin turns them on.
  return (
    <AdsProvider>
      <a href="#main" className="th-skip">Skip to content</a>
      {!admin && <SiteHeader />}
      <main id="main" className="th-main">
        {!admin && <TopBannerSlot />}
        {children}
      </main>
      {!admin && <FloatingAdSlots />}
      <A11yFab />
      <PwaManager />
      {!admin && <VisitTracker />}
    </AdsProvider>
  );
}
