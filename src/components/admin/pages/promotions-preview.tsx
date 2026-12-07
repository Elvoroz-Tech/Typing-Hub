"use client";

/**
 * Realistic ad preview for the ad editor (v2.11.0). Instead of a lone card, the ad is shown inside a mock page of
 * this site at the REAL device width (desktop 1280 px / 1600 px for side rails, tablet 820 px, phone 390 px), scaled
 * down to fit — so sizes in px (Design → Image / video size) look exactly as visitors will see them.
 *
 * "All places" shows one mock per kind of place the ad uses (in the page, side rails, top banner, sticky bar,
 * floating card, full-screen); each can be opened large. Uses neutral class names (tya-pv-*, creative tya-cv-*) so
 * ad blockers can't hide it.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Monitor, Tablet, Smartphone, Sun, Moon, Play, RotateCcw, Maximize2, LayoutGrid } from "lucide-react";
import { AD_PLACEMENTS, PLACEMENT_TYPE_LABEL, type PlacementDef, type PlacementType } from "@/data/adPlacements";
import type { PlacementConfig } from "@/lib/shared/ads/schema";
import { AdCreative, type CreativeAd, type CreativeVariant } from "@/components/ads/AdCreative";

type Device = "desktop" | "tablet" | "mobile";
type Theme = "light" | "dark";
const ORDER: PlacementType[] = ["inline", "rail", "banner", "sticky", "floating", "interstitial"];
const KIND_TITLE: Record<PlacementType, string> = {
  inline: "In the page",
  rail: "Side rails",
  banner: "Top banner",
  sticky: "Sticky bottom bar",
  floating: "Floating corner card",
  interstitial: "Full-screen",
};
const WIDTH: Record<Device, number> = { desktop: 1280, tablet: 820, mobile: 390 };
const HEIGHT: Record<Device, number> = { desktop: 760, tablet: 980, mobile: 760 };
const CONTENT_MAX = 1216; // --th-max (76rem)

export interface FullTiming { seconds: number; skipAfter: number | null; ring: boolean }

export function AdPreview({
  ad, placementIds, configs, timing, source, onMediaError, onMediaSize, frameRef,
}: {
  ad: CreativeAd & { label: string };
  /** Chosen placement ids ("*" = all). */
  placementIds: string[];
  configs: { id: string; config: PlacementConfig }[];
  timing: FullTiming;
  source: string;
  onMediaError: () => void;
  onMediaSize: (w: number, h: number) => void;
  frameRef?: React.Ref<HTMLDivElement>;
}) {
  const all = placementIds.includes("*");
  const chosen = all ? AD_PLACEMENTS : AD_PLACEMENTS.filter((p) => placementIds.includes(p.id));
  const kinds = ORDER.filter((t) => (chosen.length ? chosen : AD_PLACEMENTS).some((p) => p.type === t));
  const [view, setView] = useState<"all" | PlacementType>("all");
  const [device, setDevice] = useState<Device>("desktop");
  const [theme, setTheme] = useState<Theme>("light");
  useEffect(() => {
    if (view !== "all" && !kinds.includes(view)) setView("all");
  }, [kinds.join(","), view]); // eslint-disable-line react-hooks/exhaustive-deps

  // Home-page places first: that's where most visitors see an ad.
  const placesOf = (t: PlacementType) => (chosen.length ? chosen : AD_PLACEMENTS).filter((p) => p.type === t).sort((x, y) => Number(!x.id.startsWith("home.")) - Number(!y.id.startsWith("home.")));
  const cfgOf = (p?: PlacementDef) => (p ? configs.find((c) => c.id === p.id)?.config : undefined);
  const shown = view === "all" ? kinds : [view];

  return (
    <div className="tya-pv">
      <div className="tya-pv-tools">
        <div className="tya-pv-tabs" role="tablist" aria-label="Preview place">
          <button type="button" role="tab" aria-selected={view === "all"} onClick={() => setView("all")}><LayoutGrid size={13} /> All places</button>
          {kinds.map((t) => (
            <button type="button" role="tab" key={t} aria-selected={view === t} onClick={() => setView(t)}>{KIND_TITLE[t]}</button>
          ))}
        </div>
        <div className="tya-pv-row">
          <div className="tya-pv-seg" role="group" aria-label="Device">
            {([["desktop", Monitor], ["tablet", Tablet], ["mobile", Smartphone]] as const).map(([d, I]) => (
              <button type="button" key={d} aria-pressed={device === d} aria-label={d} title={d === "mobile" ? "Phone (390 px)" : d === "tablet" ? "Tablet (820 px)" : "Desktop (1280 px)"} onClick={() => setDevice(d)}><I size={14} /></button>
            ))}
          </div>
          <div className="tya-pv-seg" role="group" aria-label="Page colours">
            <button type="button" aria-pressed={theme === "light"} aria-label="Light page" title="Light page" onClick={() => setTheme("light")}><Sun size={14} /></button>
            <button type="button" aria-pressed={theme === "dark"} aria-label="Dark page" title="Dark page" onClick={() => setTheme("dark")}><Moon size={14} /></button>
          </div>
        </div>
      </div>
      {!chosen.length && <p className="tya-pv-note">No place chosen yet — showing every kind of place. Pick places in “Where it shows”.</p>}

      <div ref={frameRef} className={`tya-pv-list${view === "all" ? " is-all" : ""}`}>
        {shown.map((t, i) => {
          const places = placesOf(t);
          const first = places[0];
          return (
            <figure key={t} className="tya-pv-item">
              <figcaption>
                <span>
                  <strong>{KIND_TITLE[t]}</strong>
                  <small>{first ? first.label : PLACEMENT_TYPE_LABEL[t]}{places.length > 1 ? ` + ${places.length - 1} more` : ""}</small>
                </span>
                {view === "all" && <button type="button" className="tya-pv-open" onClick={() => setView(t)}><Maximize2 size={13} /> Open</button>}
              </figcaption>
              <Mock
                type={t}
                device={t === "rail" ? "desktop" : device}
                theme={theme}
                ad={ad}
                cfg={cfgOf(first)}
                placement={first?.id || "preview"}
                source={source}
                timing={timing}
                onMediaError={onMediaError}
                onMediaSize={i === 0 ? onMediaSize : undefined}
              />
              {t === "rail" && device !== "desktop" && <p className="tya-pv-note">Side rails only appear on wide screens (about 1540 px and wider), never on tablets or phones — shown on desktop.</p>}
            </figure>
          );
        })}
      </div>
    </div>
  );
}

/** One mock page with the ad in its place, at real width, scaled to fit. */
function Mock({ type, device, theme, ad, cfg, placement, source, timing, onMediaError, onMediaSize }: {
  type: PlacementType; device: Device; theme: Theme; ad: CreativeAd & { label: string }; cfg?: PlacementConfig; placement: string; source: string;
  timing: FullTiming; onMediaError: () => void; onMediaSize?: (w: number, h: number) => void;
}) {
  const width = type === "rail" ? 1600 : WIDTH[device];
  // Ads in the page flow: the mock grows with the ad (no cut-off). Ads fixed to the screen: one screen high.
  const height = type === "inline" || type === "banner" ? undefined : HEIGHT[device];
  const phone = device === "mobile";
  const creative = (variant: CreativeVariant, cb = true) => (
    <AdCreative ad={ad} variant={variant} placement={placement} source={source} preview classBase="tya-cv" onMediaError={onMediaError} onMediaSize={cb ? onMediaSize : undefined} />
  );
  const tag = <span className="tya-cv-tag">{ad.label}</span>;
  const content = Math.min(CONTENT_MAX, width);
  const railW = Math.min(300, Math.floor((width - CONTENT_MAX) / 2 - 24));

  let page: ReactNode;
  if (type === "inline") {
    page = (
      <Column>
        <Intro phone={phone} />
        <TypingBox phone={phone} />
        <div className="tya-promo-frame tya-pv-slot" style={{ maxWidth: cfg?.maxWidth || 1100, textAlign: cfg?.align || "center" }}>
          {tag}
          {creative("card")}
        </div>
        <Cards phone={phone} />
      </Column>
    );
  } else if (type === "banner") {
    page = (
      <>
        <div className="tya-promo-frame tya-pv-slot tya-pv-banner" style={{ maxWidth: cfg?.maxWidth || 1200 }}>
          {tag}
          {creative("banner")}
        </div>
        <Column><Intro phone={phone} /><TypingBox phone={phone} /></Column>
      </>
    );
  } else if (type === "rail") {
    page = (
      <>
        <Column><Intro phone={false} /><TypingBox phone={false} /><Cards phone={false} /></Column>
        {railW >= 120 && (["left", "right"] as const).map((side, i) => (
          <div key={side} className="tya-promo-frame tya-pv-rail" style={{ width: railW, [side]: 12 } as CSSProperties}>
            {tag}
            {creative("rail", i === 0)}
          </div>
        ))}
      </>
    );
  } else if (type === "sticky") {
    page = (
      <>
        <Column><Intro phone={phone} /><TypingBox phone={phone} /><Cards phone={phone} /></Column>
        <div className="tya-promo-frame tya-pv-sticky" style={phone ? { left: 12, right: 76, bottom: 76 } : { width: Math.min(760, width - 104), left: "50%", translate: "-50% 0", bottom: 12 }}>
          {creative("sticky")}
        </div>
      </>
    );
  } else if (type === "floating") {
    page = (
      <>
        <Column><Intro phone={phone} /><TypingBox phone={phone} /><Cards phone={phone} /></Column>
        <div className="tya-promo-frame tya-pv-float" style={{ width: Math.min(300, width - 32), left: 16, bottom: phone ? 80 : 16 }}>
          <span className="tya-cv-tag tya-pv-floattag">{ad.label}</span>
          {creative("floating")}
        </div>
      </>
    );
  } else {
    page = (
      <>
        <Column><Intro phone={phone} /><TypingBox phone={phone} /></Column>
        <div className="tya-pv-dim">
          <div className="tya-promo-frame" style={{ width: Math.min(640, width - 32) }}>
            <FullScreenMock ad={ad} timing={timing} source={source} placement={placement} onMediaError={onMediaError} onMediaSize={onMediaSize} />
          </div>
        </div>
      </>
    );
  }

  return (
    <Scaled width={width} height={height} device={device}>
      <div className={`tya-pv-page is-${theme}${phone ? " is-phone" : ""}${height ? "" : " is-auto"}`} style={{ width, height }} data-content={content}>
        <Header phone={phone} />
        <div className="tya-pv-body">{page}</div>
        {phone && <div className="tya-pv-tabbar">{Array.from({ length: 5 }, (_, i) => <span key={i}><i /><b /></span>)}</div>}
      </div>
    </Scaled>
  );
}

/** Renders children at their real pixel width and scales them down to the space available. */
function Scaled({ width, height, device, children }: { width: number; height?: number; device: Device; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);
  const [auto, setAuto] = useState(600);
  useLayoutEffect(() => {
    const el = outer.current;
    const box = inner.current;
    if (!el || !box) return;
    const fit = () => {
      setScale(Math.min(1, Math.max(0.1, el.clientWidth / width)));
      setAuto(Math.min(2400, Math.max(320, box.scrollHeight)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    ro.observe(box);
    return () => ro.disconnect();
  }, [width]);
  const h = height ?? auto;
  return (
    <div className={`tya-pv-device is-${device}`}>
      {device !== "mobile" && <div className="tya-pv-chrome" aria-hidden="true"><i /><i /><i /><span>{width} px wide</span></div>}
      <div ref={outer} className="tya-pv-screen" style={{ height: Math.round(h * scale) }}>
        <div ref={inner} style={{ width, height, transform: `scale(${scale})`, transformOrigin: "top left" }}>{children}</div>
      </div>
      {device === "mobile" && <div className="tya-pv-phonecap" aria-hidden="true">{width} px phone</div>}
    </div>
  );
}

// ── page skeleton pieces (look like this site, no real content) ──
function Header({ phone }: { phone: boolean }) {
  return (
    <div className="tya-pv-head">
      <span className="tya-pv-logo">T</span>
      <span className="tya-pv-brand" />
      {!phone && <span className="tya-pv-nav">{[52, 60, 48, 46, 56].map((w, i) => <i key={i} style={{ width: w }} />)}</span>}
      <span className="tya-pv-headright">{!phone && <i className="tya-pv-search" />}<i className="tya-pv-btn" /></span>
    </div>
  );
}
function Column({ children }: { children: ReactNode }) {
  return <div className="tya-pv-col">{children}</div>;
}
function Intro({ phone }: { phone: boolean }) {
  return (
    <div className="tya-pv-intro">
      <i style={{ width: phone ? "90%" : "58%", height: phone ? 22 : 34 }} />
      {!phone && <i style={{ width: "40%", height: 34 }} />}
      <b style={{ width: phone ? "100%" : "62%" }} />
      <b style={{ width: phone ? "75%" : "48%" }} />
      <span className="tya-pv-chips">{Array.from({ length: phone ? 4 : 7 }, (_, i) => <em key={i} />)}</span>
    </div>
  );
}
function TypingBox({ phone }: { phone: boolean }) {
  return (
    <div className="tya-pv-test">
      <div className="tya-pv-test-bar">{[70, 90, 64, 80].map((w, i) => <em key={i} style={{ width: w }} />)}</div>
      <div className="tya-pv-test-text">{[100, 96, 99, 70].map((w, i) => <b key={i} style={{ width: `${w}%` }} />)}</div>
      {!phone && <div className="tya-pv-keys">{Array.from({ length: 30 }, (_, i) => <span key={i} />)}</div>}
    </div>
  );
}
function Cards({ phone }: { phone: boolean }) {
  return (
    <div className="tya-pv-cards" style={{ gridTemplateColumns: `repeat(${phone ? 2 : 4}, 1fr)` }}>
      {Array.from({ length: phone ? 4 : 8 }, (_, i) => <span key={i}><b /><i /></span>)}
    </div>
  );
}

/** Full-screen ad as visitors see it, with a playable countdown. */
export function FullScreenMock({ ad, timing, source, placement = "preview", onMediaError, onMediaSize }: {
  ad: CreativeAd & { label: string }; timing: FullTiming; source: string; placement?: string; onMediaError: () => void; onMediaSize?: (w: number, h: number) => void;
}) {
  const [left, setLeft] = useState(timing.seconds);
  const [playing, setPlaying] = useState(false);
  useEffect(() => { setLeft(timing.seconds); setPlaying(false); }, [timing.seconds, timing.skipAfter]);
  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(() => setLeft((l) => { if (l <= 1) { setPlaying(false); return 0; } return l - 1; }), 1000);
    return () => window.clearInterval(t);
  }, [playing]);
  const elapsed = timing.seconds - left;
  const canSkip = left === 0 || (timing.skipAfter !== null && elapsed >= timing.skipAfter);
  return (
    <div className="tya-st-full">
      <div className="tya-st-full-top">
        <span className="tya-cv-tag" style={{ margin: 0 }}>{ad.label}</span>
        {timing.ring && <span className="tya-st-ring" style={{ ["--p" as string]: `${(elapsed / timing.seconds) * 100}%` }}>{left}</span>}
      </div>
      <AdCreative ad={ad} variant="full" placement={placement} source={source} preview classBase="tya-cv" onMediaError={onMediaError} onMediaSize={onMediaSize} />
      <div className="tya-st-full-foot">
        <span className="tya-small tya-muted">{left === 0 ? "Thanks for supporting free practice." : timing.skipAfter === null ? `Continues in ${left}s` : canSkip ? "" : `You can skip in ${timing.skipAfter - elapsed}s`}</span>
        <span className="tya-st-row">
          <button type="button" className="th-btn th-btn-sm" onClick={() => { if (left === 0) setLeft(timing.seconds); setPlaying((p) => !p); }}>{playing ? "Pause" : left === 0 ? <><RotateCcw size={13} /> Replay</> : <><Play size={13} /> Play</>}</button>
          <button type="button" className="th-btn th-btn-primary th-btn-sm" disabled={!canSkip}>{left === 0 ? "Continue" : canSkip ? "Skip ad" : `Wait ${left}s`}</button>
        </span>
      </div>
    </div>
  );
}
