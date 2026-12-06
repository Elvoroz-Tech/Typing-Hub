import type { ComponentType, ReactNode } from "react";

/**
 * Admin section registry types (v2.10.0).
 *
 * Every file in src/components/admin/pages/ that exports `adminSections` is picked up AUTOMATICALLY by
 * scripts/gen-system-map.mjs (runs before `npm run dev` / `npm run build`, and `npm run system-map`), so a new admin
 * page appears in the navbar, the router (#id in the address) and the System map without editing any list.
 *
 *   export const adminSections: AdminSection[] = [
 *     { id: "reports", label: "Reports", group: "Content", icon: BarChart3, description: "…", render: () => <ReportsPage /> },
 *   ];
 */
export interface AdminMe { id: string; name: string; email: string; role: string; mfa: boolean }

export interface AdminCtx {
  me: AdminMe;
  setMe: (m: AdminMe) => void;
  /** Open a section: go("users") or a deep link go("advertising/placements"). */
  go: (target: string) => void;
  /** Address parts after the section id (#advertising/placements/site.top-banner → ["placements", "site.top-banner"]). */
  sub: string[];
}

export interface AdminSection {
  /** Unique, used in the address (#id). Lower-case letters, digits and dashes. */
  id: string;
  label: string;
  /** Navbar group; new group names are added automatically (known ones keep their order, see ADMIN_GROUPS). */
  group: string;
  icon: ComponentType<{ size?: number }>;
  /** One line for search and the System map. */
  description: string;
  keywords?: string[];
  /** Sort inside the group (lower first, default 50). */
  order?: number;
  /** Shown only when this returns true (feature flags). */
  when?: () => boolean;
  /** Small counter next to the label, loaded from an admin endpoint. */
  badge?: { url: string; pick: (data: Record<string, unknown>) => number };
  /** Inner tabs, so the navbar search and the System map can deep-link (#id/tab). */
  tabs?: { id: string; label: string }[];
  render: (ctx: AdminCtx) => ReactNode;
}

/** Known groups in display order. Any other group name a section uses is appended after these. */
export const ADMIN_GROUPS = ["Overview", "Insights", "People", "Money", "Growth", "Content", "Inbox & security", "System"] as const;
