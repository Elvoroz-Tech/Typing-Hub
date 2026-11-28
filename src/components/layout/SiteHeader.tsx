"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Search, Sun, Moon, LogIn, LogOut, User, BarChart3, Settings, CreditCard, ChevronDown, Languages } from "lucide-react";
import { Logo } from "./Logo";
import { CommandPalette } from "./CommandPalette";
import { Icon } from "@/components/ui/Icon";
import { PRIMARY_NAV, TOOLS_NAV } from "@/data/nav";
import { useI18n, hasChosenUiLang } from "@/components/providers/I18nProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { useAuth } from "@/components/providers/AuthProvider";
import { features } from "@/config/site";
import { levelFromXp } from "@/lib/shared/progress";
import { choiceBox, toast } from "@/lib/client/alerts";
import { applyTypingLanguage, getTypingLang } from "@/lib/client/typingLang";
import type { UiLang } from "@/i18n/dict";

/**
 * After the interface language changes, offer to switch the TYPING language too.
 * Hindi → "type in Hindi as well?" (Remington GAIL). English → only asked when
 * typing is currently Hindi ("switch typing back to English?").
 */
async function offerTypingLanguage(next: UiLang) {
  if (next === "hi") {
    const yes = await choiceBox({
      title: "टाइपिंग की भाषा भी हिंदी करें?",
      html:
        '<p lang="hi" style="margin:0 0 .6rem">आपने वेबसाइट की भाषा <strong>हिंदी</strong> चुनी है। क्या आप सभी टाइपिंग टेस्ट, परीक्षा अभ्यास, दैनिक चुनौती और खेल भी <strong>हिंदी में</strong> करना चाहेंगे?</p>' +
        '<p style="margin:0 0 .6rem;font-size:.9em;opacity:.8">You have switched the website to Hindi. Would you also like all typing tests, exam practice and games to use Hindi?</p>' +
        '<p lang="hi" style="margin:0;font-size:.85em;opacity:.75">कीबोर्ड लेआउट: <strong>रेमिंगटन (GAIL)</strong> — अधिकांश सरकारी टाइपिंग परीक्षाओं में यही प्रयोग होता है। इसे आप हर टेस्ट की सेटिंग में कभी भी बदल सकते हैं।</p>',
      yes: "हाँ, टाइपिंग भी हिंदी में",
      no: "नहीं, टाइपिंग अंग्रेज़ी में रखें",
    });
    if (yes === null) return;
    applyTypingLanguage(yes ? "hindi" : "english");
    void toast(yes ? "टाइपिंग की भाषा अब हिंदी (रेमिंगटन GAIL) है।" : "टाइपिंग अंग्रेज़ी में रहेगी।", "success");
    return;
  }
  if (getTypingLang() !== "hindi") return;
  const back = await choiceBox({
    title: "Switch typing to English too?",
    html: '<p style="margin:0">Your typing tests and games are currently set to <strong>Hindi</strong>. Would you like to type in <strong>English</strong> as well?</p>',
    yes: "Yes, type in English",
    no: "No, keep Hindi typing",
  });
  if (back === null) return;
  applyTypingLanguage(back ? "english" : "hindi");
  if (back) void toast("Typing language is now English.", "success");
}

export function SiteHeader() {
  const path = usePathname();
  const { resolved, toggle } = useTheme();
  const { user, loading, logout } = useAuth();
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [langPrompt, setLangPrompt] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLDivElement>(null);
  const { t, lang, setLang, L } = useI18n();

  // First visit: offer the Hindi interface once (most users are more comfortable in Hindi).
  useEffect(() => {
    // Never interrupt typing: skip test pages and any page where a box is focused.
    const typingPage = /^\/(exams\/|steno|10-key|daily|drills|games\/|text-expander|hindi-keyboard|keyboard-check|read)/.test(window.location.pathname);
    if (!hasChosenUiLang() && !typingPage) {
      let id = 0;
      const tryShow = () => {
        // Wait while the Elvoroz door intro is on screen.
        if (document.documentElement.hasAttribute("data-th-intro")) {
          id = window.setTimeout(tryShow, 1000);
          return;
        }
        const el = document.activeElement;
        if (!(el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement)) setLangPrompt(true);
      };
      id = window.setTimeout(tryShow, 1500);
      return () => window.clearTimeout(id);
    }
  }, []);
  useEffect(() => {
    if (!moreOpen) return;
    const close = (e: MouseEvent) => !moreRef.current?.contains(e.target as Node) && setMoreOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [moreOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typingTarget = (e.target as HTMLElement)?.closest("input, textarea, [contenteditable='true']");
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === "/" && !typingTarget) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenuOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  useEffect(() => {
    setMenuOpen(false);
    setMoreOpen(false);
  }, [path]);

  const isActive = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const lvl = user ? levelFromXp(user.xp) : null;

  return (
    <>
      <header className="th-header">
        <div className="th-header-inner">
          <Logo />
          <nav className="th-header-nav" aria-label="Main">
            {PRIMARY_NAV.map((n) => (
              <Link key={n.href} href={n.href} className="th-header-link" aria-current={isActive(n.href) ? "page" : undefined}>
                <Icon name={n.icon} size={17} />
                {t(n.key)}
              </Link>
            ))}
            <div className="th-more" ref={moreRef}>
              <button className="th-header-link" onClick={() => setMoreOpen((o) => !o)} aria-expanded={moreOpen} aria-haspopup="menu">
                {t("nav.more")} <ChevronDown size={15} aria-hidden="true" />
              </button>
              {moreOpen && (
                <div className="th-more-pop" role="menu">
                  {TOOLS_NAV.map((n) => (
                    <Link key={n.href} role="menuitem" href={n.href} className="th-more-item">
                      <Icon name={n.icon} size={18} />
                      <span>
                        <strong>{L(n.label, n.hi)}</strong>
                        <small>{L(n.desc, n.descHi)}</small>
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </nav>
          {/* Search bar: icon only (no placeholder text / shortcut hint). Ctrl/⌘+K and "/" still open it. */}
          <button className="th-header-search" onClick={() => setSearchOpen(true)} aria-label={t("header.search")} title={t("header.search")} aria-keyshortcuts="Control+K /">
            <Search size={17} aria-hidden="true" />
          </button>
          <div className="th-header-actions">
            <button className="th-icon-btn th-header-search-mobile" onClick={() => setSearchOpen(true)} aria-label="Search">
              <Search size={19} />
            </button>
            <button
              className="th-lang-btn"
              onClick={() => {
                const next: UiLang = lang === "hi" ? "en" : "hi";
                setLang(next);
                void offerTypingLanguage(next);
              }}
              aria-label={t("lang.switchLabel")}
              title={t("lang.switchLabel")}
            >
              <Languages size={16} aria-hidden="true" /> <span>{t("lang.switch")}</span>
            </button>
            <button className="th-icon-btn" onClick={toggle} aria-label={resolved === "dark" ? "Switch to light theme" : "Switch to dark theme"}>
              {resolved === "dark" ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            {loading ? (
              <span className="th-header-skel" aria-hidden="true" />
            ) : user ? (
              <div className="th-usermenu" ref={menuRef}>
                <button className="th-usermenu-btn" onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen} aria-haspopup="menu">
                  {user.avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={user.avatar} alt="" className="th-avatar" width={32} height={32} />
                  ) : (
                    <span className="th-avatar th-avatar-initial">{user.name.charAt(0).toUpperCase()}</span>
                  )}
                  <span className="th-usermenu-lvl">Lv {lvl?.level}</span>
                </button>
                {menuOpen && (
                  <div className="th-usermenu-pop" role="menu">
                    <div className="th-usermenu-head">
                      <strong>{user.name}</strong>
                      <span className="th-faint">{user.email}</span>
                      {lvl && (
                        <div className="th-xpbar" aria-label={`Level ${lvl.level}, ${lvl.intoLevel} of ${lvl.needed} XP`}>
                          <span style={{ width: `${Math.round((lvl.intoLevel / lvl.needed) * 100)}%` }} />
                        </div>
                      )}
                    </div>
                    <Link role="menuitem" href="/user/analytics" className="th-usermenu-item"><BarChart3 size={16} /> My progress</Link>
                    <Link role="menuitem" href="/user/profile" className="th-usermenu-item"><Settings size={16} /> Profile & settings</Link>
                    {features.paidPlans && (
                      <Link role="menuitem" href="/user/subscription" className="th-usermenu-item"><CreditCard size={16} /> Plan & billing</Link>
                    )}
                    <button role="menuitem" className="th-usermenu-item" onClick={() => logout()}><LogOut size={16} /> Sign out</button>
                  </div>
                )}
              </div>
            ) : (
              <Link href="/user/auth/login" className="th-btn th-btn-primary th-btn-sm th-header-signin">
                <LogIn size={16} aria-hidden="true" /> <span>{t("header.login")}</span>
              </Link>
            )}
          </div>
        </div>
      </header>
      {langPrompt && (
        <div className="th-langprompt" role="dialog" aria-label={t("lang.prompt")}>
          <p lang="hi">क्या आप यह वेबसाइट हिंदी में देखना चाहेंगे? <span className="th-faint">/ View this website in Hindi?</span></p>
          <div className="th-langprompt-actions">
            <button className="th-btn th-btn-primary" onClick={() => { setLang("hi"); setLangPrompt(false); void offerTypingLanguage("hi"); }}>हाँ, हिंदी में</button>
            <button className="th-btn" onClick={() => { setLang("en"); setLangPrompt(false); }}>Keep English</button>
          </div>
        </div>
      )}
      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
      <MobileTabBar isActive={isActive} signedIn={!!user} />
    </>
  );
}

/** Bottom tab bar on phones — replaces the old desktop sidebar on small screens. */
function MobileTabBar({ isActive, signedIn }: { isActive: (h: string) => boolean; signedIn: boolean }) {
  const { t, L } = useI18n();
  const items = [
    ...PRIMARY_NAV.filter((n) => n.href !== "/drills").map((n) => ({ ...n, label: t(n.key) })),
    { href: "/tools", label: t("nav.more"), icon: "Grip" },
    { href: signedIn ? "/user/analytics" : "/user/auth/login", label: signedIn ? L("Me", "मैं") : t("header.login"), icon: "User" },
  ];
  return (
    <nav className="th-tabbar" aria-label="Main">
      {items.map((n) => (
        <Link key={n.href} href={n.href} className="th-tabbar-link" aria-current={isActive(n.href) ? "page" : undefined}>
          {n.icon === "User" ? <User size={21} aria-hidden="true" /> : <Icon name={n.icon} size={21} />}
          <span>{n.label}</span>
        </Link>
      ))}
    </nav>
  );
}
