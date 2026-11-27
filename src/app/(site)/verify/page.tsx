import type { Metadata } from "next";
import { VerifyForm } from "@/components/certificates/VerifyForm";

export const metadata: Metadata = {
  title: "Verify a Typing Practice Certificate",
  description: "Enter a certificate number to check that a typing practice certificate is genuine.",
  alternates: { canonical: "/verify" },
};

export default function VerifyIndex() {
  return (
    <div className="th-container th-page">
      <h1>Verify certificate · प्रमाणपत्र सत्यापन</h1>
      <VerifyForm />
    </div>
  );
}
