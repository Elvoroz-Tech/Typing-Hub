import type { Metadata } from "next";
import { Suspense } from "react";
import { SignupForm } from "@/components/auth/AuthForms";

export const metadata: Metadata = { title: "Create a free account", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <div className="th-auth">
      <Suspense fallback={<div className="th-auth-card" aria-busy="true" />}>
        <SignupForm />
      </Suspense>
    </div>
  );
}
