"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="th-container th-page th-page-narrow" style={{ textAlign: "center", padding: "5rem 1rem" }}>
      <h1>Something went wrong</h1>
      <p className="th-muted">The page hit an unexpected error. Your saved progress is safe.</p>
      {error.digest && <p className="th-faint th-small">Reference: {error.digest}</p>}
      <button className="th-btn th-btn-primary" onClick={reset}>Try again</button>
    </div>
  );
}
