"use client";

/**
 * Admin panel shell (v2.8.0 redesign): grouped sidebar, page in the URL (#users, #payments … — refresh and the back
 * button keep your place), mobile menu, 2FA lock. Pages live in ./pages/*; shared table/filter/pager kit in ./ui.
 * Nothing on the public site changes.
 */
import { useCallback, useEffect, useState, type ComponentType } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard, CalendarDays, Users, Mail, UserPlus, ShieldCheck, LogOut, Sparkles, FileText, Award, School,
  Crown, CreditCard, Ticket, Gift, ScrollText, Menu,
} from "lucide-react";
import { features, siteConfig } from "@/config/site";
import { api } from "@/lib/client/api";
import { OverviewPage } from "./pages/overview";
import { UsersPage, GrantsPage } from "./pages/people";
import { SubscriptionsPage, PaymentsPage, CodesPage } from "./pages/money";
import { CalendarPage, EnquiriesPage, PassagesPage, CertificatesPage } from "./pages/content";
import { SecurityPage, AdminsPage, AuditPage, AiPage, InstitutesPage, type AdminMe } from "./pages/system";

type PageId =
  | "overview" | "users" | "grants" | "admins" | "subscriptions" | "payments" | "codes"
  | "calendar" | "passages" | "certificates" | "ai" | "institutes" | "enquiries" | "audit" | "security";

interface NavItem { id: PageId; label: string; icon: ComponentType<{ size?: number }> }

function nav(): { label: string; items: NavItem[] }[] {
  return [
    { label: "", items: [{ id: "overview", label: "Overview", icon: LayoutDashboard }] },
    {
      label: "People",
      items: [
        { id: "users", label: "Members", icon: Users },
        ...(features.paidPlans ? [{ id: "grants" as PageId, label: "Free access", icon: Gift }] : []),
        { id: "admins", label: "Admins", icon: UserPlus },
      ],
    },
    ...(features.paidPlans
      ? [{
          label: "Money",
          items: [
            { id: "subscriptions" as PageId, label: "Subscriptions", icon: Crown },
            { id: "payments" as PageId, label: "Payments", icon: CreditCard },
            { id: "codes" as PageId, label: "Codes", icon: Ticket },
          ],
        }]
      : []),
    {
      label: "Content",
      items: [
        { id: "calendar", label: "Exam calendar", icon: CalendarDays },
        { id: "passages", label: "Passages", icon: FileText },
        { id: "certificates", label: "Certificates", icon: Award },
        { id: "ai", label: "AI status", icon: Sparkles },
        ...(features.institutes ? [{ id: "institutes" as PageId, label: "Institutes", icon: School }] : []),
      ],
    },
    {
      label: "Inbox & security",
      items: [
        { id: "enquiries", label: "Enquiries", icon: Mail },
        { id: "audit", label: "Audit log", icon: ScrollText },
        { id: "security", label: "Security", icon: ShieldCheck },
      ],
    },
  ];
}

const readHash = (): PageId => (typeof window === "undefined" ? "overview" : ((window.location.hash.slice(1) || "overview") as PageId));

export function AdminDashboard() {
  const router = useRouter();
  const [me, setMe] = useState<AdminMe | null>(null);
  const [page, setPage] = useState<PageId>("overview");
  const [menu, setMenu] = useState(false);
  const [newEnquiries, setNewEnquiries] = useState(0);
  const groups = nav();
  const allowed = new Set(groups.flatMap((g) => g.items.map((i) => i.id)));

  useEffect(() => {
    api<{ admin: AdminMe }>("/api/admin/auth/me").then((r) => (r.ok ? setMe(r.data.admin) : router.replace("/admin/login")));
    const sync = () => setPage(readHash());
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [router]);

  useEffect(() => {
    if (!me?.mfa) return;
    api<{ counts: Record<string, number> }>("/api/admin/enquiries?limit=10").then((r) => r.ok && setNewEnquiries(r.data.counts?.new || 0));
  }, [me?.mfa, page]);

  const go = useCallback((p: string) => {
    window.location.hash = p;
    setMenu(false);
    window.scrollTo({ top: 0 });
  }, []);

  if (!me) return <div className="th-auth"><div className="th-spinner" /></div>;
  // 2FA is required: until it is on, the server refuses every admin action, so only Security is shown.
  const current: PageId = !me.mfa ? "security" : allowed.has(page) ? page : "overview";
  const initials = me.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const crumbGroup = groups.find((g) => g.items.some((i) => i.id === current));
  const crumb = { group: crumbGroup?.label || "", label: crumbGroup?.items.find((i) => i.id === current)?.label || "Overview" };
  const host = typeof window === "undefined" ? "" : window.location.host;

  return (
    <div className="th-admin">
      <aside className="th-admin-side" data-open={menu} aria-label="Admin navigation">
        <div className="th-admin-brand"><span className="tya-logo" aria-hidden="true">{siteConfig.name[0]}</span><span>{siteConfig.name}<small>Admin panel</small></span></div>
        {groups.map((g) => {
          const items = me.mfa ? g.items : g.items.filter((i) => i.id === "security");
          if (!items.length) return null;
          return (
            <nav key={g.label || "main"} className="tya-nav-group" aria-label={g.label || "Main"}>
              {g.label && <div className="tya-nav-label">{g.label}</div>}
              {items.map((i) => (
                <button key={i.id} className="th-admin-link" aria-current={current === i.id ? "page" : undefined} onClick={() => go(i.id)}>
                  <i.icon size={17} /> <span>{i.label}</span>
                  {i.id === "enquiries" && newEnquiries > 0 && <span className="tya-count">{newEnquiries}</span>}
                </button>
              ))}
            </nav>
          );
        })}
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
          <div className="tya-crumbs">{crumb.group && <><span>{crumb.group}</span><span aria-hidden="true">/</span></>}<strong>{crumb.label}</strong></div>
          <div className="tya-appbar-right">
            <span className="tya-row tya-small tya-muted" title={host}><span className="tya-status-dot" aria-hidden="true" />{host.startsWith("staging.") ? "Staging" : host.includes("localhost") ? "Local" : "Live site"}</span>
            <a className="th-btn th-btn-sm th-btn-ghost" href="/" target="_blank" rel="noopener">Open site</a>
          </div>
        </div>
        {!me.mfa && <div className="tya-note tya-danger">Two-factor authentication is required. Set it up below — the rest of the panel unlocks as soon as it is on.</div>}
        {current === "overview" && <OverviewPage go={go} name={me.name} />}
        {current === "users" && <UsersPage />}
        {current === "grants" && <GrantsPage />}
        {current === "admins" && <AdminsPage />}
        {current === "subscriptions" && <SubscriptionsPage />}
        {current === "payments" && <PaymentsPage />}
        {current === "codes" && <CodesPage />}
        {current === "calendar" && <CalendarPage />}
        {current === "passages" && <PassagesPage />}
        {current === "certificates" && <CertificatesPage />}
        {current === "ai" && <AiPage />}
        {current === "institutes" && <InstitutesPage />}
        {current === "enquiries" && <EnquiriesPage />}
        {current === "audit" && <AuditPage />}
        {current === "security" && <SecurityPage me={me} onChange={(m) => setMe({ ...me, mfa: m })} />}
      </main>
    </div>
  );
}
