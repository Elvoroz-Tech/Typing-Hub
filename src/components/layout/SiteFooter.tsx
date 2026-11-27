import Link from "next/link";
import { FOOTER_NAV } from "@/data/nav";
import { siteConfig } from "@/config/site";
import { Logo } from "./Logo";
import { Tx } from "@/components/ui/Tx";

export function SiteFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="th-footer">
      <div className="th-container th-footer-grid">
        <div className="th-footer-brand">
          <Logo />
          <p className="th-muted">
            <Tx en="Free typing practice built around the real rules of Indian government typing tests — in English, Hindi and regional languages." hi="भारतीय सरकारी टाइपिंग परीक्षाओं के असली नियमों पर बना मुफ़्त टाइपिंग अभ्यास — अंग्रेज़ी, हिंदी और क्षेत्रीय भाषाओं में।" />
          </p>
          <p className="th-faint th-footer-small">
            <Tx en="Exam figures are practice presets. Always confirm speed, duration and mistake rules in your official notification." hi="परीक्षा के आँकड़े अभ्यास के लिए हैं। गति, समय और गलती के नियम हमेशा आधिकारिक अधिसूचना में देखें।" />
          </p>
          <a className="th-footer-maker" href={siteConfig.publisher.url} rel="noopener" aria-label={`A product of ${siteConfig.publisher.name}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={siteConfig.publisher.logos.mark} alt="" width={34} height={20} loading="lazy" />
            <span>
              <Tx en="A product of" hi="एक उत्पाद" /> <b>{siteConfig.publisher.name.toUpperCase()}</b>
            </span>
          </a>
        </div>
        {FOOTER_NAV.map((col) => (
          <nav key={col.title} className="th-footer-col" aria-label={col.title}>
            <h2 className="th-footer-title">{col.titleHi ? <Tx en={col.title} hi={col.titleHi} /> : col.title}</h2>
            <ul>
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href}>{l.hi ? <Tx en={l.label} hi={l.hi} /> : l.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="th-container th-footer-bottom">
        <span>
          © {year} {siteConfig.name}. A product of{" "}
          <a className="th-byline" href={siteConfig.publisher.url} rel="noopener">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={siteConfig.publisher.logos.mark} alt="" width={28} height={17} loading="lazy" />
            <span>{siteConfig.publisher.name}</span>
          </a>
          .
        </span>
        <span>
          Job hunting after your exam? See{" "}
          <a href={siteConfig.partner.url} rel="noopener">
            {siteConfig.partner.name}
          </a>
          , our hiring platform with verified work history.
        </span>
      </div>
    </footer>
  );
}
