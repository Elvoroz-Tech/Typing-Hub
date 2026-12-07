"use client";

/**
 * Admin panel shell. Since v2.10.0 the sections, the navbar and the router are built from the registry: every
 * src/components/admin/pages/*.tsx that exports `adminSections` is discovered by scripts/gen-system-map.mjs, so a new
 * admin page needs no change here. The address holds the place (#users, #promotions/placements …) so refresh and the
 * back button keep it. 2FA lock: until it is on, only Security is shown. Nothing on the public site changes.
 * v2.11.0: the search (with its category filter) lives in the top bar (AdminSearch); the sidebar keeps the lists.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Menu } from "lucide-react";
import { siteConfig } from "@/config/site";
import { api } from "@/lib/client/api";
import { AdminNav } from "./AdminNav";
import { AdminSearch } from "./AdminSearch";
import { adminSections } from "./registry";
import type { AdminMe } from "./types";

const readHash = (): string => (typeof window === "undefined" ? "overview" : decodeURIComponent(window.location.hash.slice(1)) || "overview");

export function AdminDashboard() {
  const router = useRouter();
  const [me, setMe] = useState<AdminMe | null>(null);
  const [hash, setHash] = useState("overview");
  const [menu, setMenu] = useState(false);
  const sections = useMemo(() => adminSections(), []);

  useEffect(() => {
    api<{ admin: AdminMe }>("/api/admin/auth/me").then((r) => (r.ok ? setMe(r.data.admin) : router.replace("/admin/login")));
    const sync = () => setHash(readHash());
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [router]);

  const go = useCallback((target: string) => {
    window.location.hash = target;
    setMenu(false);
    window.scrollTo({ top: 0 });
  }, []);

  if (!me) return <div className="th-auth"><div className="th-spinner" /></div>;
  const [pageId, ...sub] = hash.split("/");
  // 2FA is required: until it is on, the server refuses every admin action, so only Security is shown.
  const section = !me.mfa ? sections.find((s) => s.id === "security") : sections.find((s) => s.id === pageId) || sections.find((s) => s.id === "overview") || sections[0];
  const current = section ? (section.id === pageId ? hash : section.id) : hash;
  const initials = me.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const tab = section?.tabs?.find((t) => t.id === sub[0]);
  const host = typeof window === "undefined" ? "" : window.location.host;

  return (
    <div className="th-admin">
      <aside className="th-admin-side" data-open={menu} aria-label="Admin navigation">
        <div className="th-admin-brand"><span className="tya-logo" aria-hidden="true">{siteConfig.name[0]}</span><span>{siteConfig.name}<small>Admin panel</small></span></div>
        <AdminNav current={current} go={go} locked={!me.mfa} onNavigate={() => setMenu(false)} />
        <div className="th-admin-me">
          <span className="tya-avatar" aria-hidden="true">{initials}</span>
          <span className="tya-me-text"><strong>{me.name}</strong><br /><span className="tya-muted">{me.email}</span></span>
          <button className="th-icon-btn" aria-label="Sign out" title="Sign out" onClick={async () => { await api("/api/admin/auth/logout", { method: "POST" }); router.push("/admin/login"); }}><LogOut size={17} /></button>
        </div>
      </aside>
      {menu && <div className="tya-overlay" style={{ zIndex: 65 }} onClick={() => setMenu(false)} role="presentation" />}
      <main className="th-admin-main">
        <div className="tya-appbar">
          <button className="th-btn th-btn-sm tya-menu-btn" onClick={() => setMenu(true)} aria-label="Open menu"><Menu size={16} /></button>
          <div className="tya-crumbs">
            {section && section.group !== "Overview" && <><span>{section.group}</span><span aria-hidden="true">/</span></>}
            <strong>{section?.label || "Overview"}</strong>
            {tab && <><span aria-hidden="true">/</span><span>{tab.label}</span></>}
          </div>
          <AdminSearch go={go} locked={!me.mfa} />
          <div className="tya-appbar-right">
            <span className="tya-row tya-small tya-muted" title={host}><span className="tya-status-dot" aria-hidden="true" />{host.startsWith("staging.") ? "Staging" : host.includes("localhost") ? "Local" : "Live site"}</span>
            <a className="th-btn th-btn-sm th-btn-ghost" href="/" target="_blank" rel="noopener">Open site</a>
          </div>
        </div>
        {!me.mfa && <div className="tya-note tya-danger">Two-factor authentication is required. Set it up below — the rest of the panel unlocks as soon as it is on.</div>}
        {section?.render({ me, setMe, go, sub: section.id === pageId ? sub : [] })}
      </main>
    </div>
  );
}
