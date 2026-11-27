import type { Metadata } from "next";
import { Suspense } from "react";
import { VerifyForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Verify your email", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <div className="th-auth">
      <Suspense fallback={<div className="th-auth-card" aria-busy="true" />}>
        <VerifyForm />
      </Suspense>
    </div>
  );
}
