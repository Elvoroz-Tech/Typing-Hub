import { SiteFooter } from "@/components/layout/SiteFooter";
import { AdSlot } from "@/components/ads/AdSlot";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <AdSlot id="site.before-footer" className="th-adslot-global" />
      <SiteFooter />
    </>
  );
}
