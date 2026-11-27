import Link from "next/link";
import { SiteFooter } from "@/components/layout/SiteFooter";

export default function NotFound() {
  return (
    <>
      <div className="th-container th-page th-page-narrow" style={{ textAlign: "center", padding: "5rem 1rem" }}>
        <p className="th-results-big-val" aria-hidden="true">404</p>
        <h1>This page isn’t here</h1>
        <p className="th-muted">The link may be old or mistyped. Try searching for your exam, or start a quick test.</p>
        <div className="th-results-actions" style={{ justifyContent: "center" }}>
          <Link className="th-btn th-btn-primary" href="/">Take a typing test</Link>
          <Link className="th-btn" href="/exams">Browse exams</Link>
        </div>
      </div>
      <SiteFooter />
    </>
  );
}
