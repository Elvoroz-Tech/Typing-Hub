import type { Metadata } from "next";
import { ProfileClient } from "@/components/user/ProfileClient";
import { MyCertificates } from "@/components/certificates/MyCertificates";

export const metadata: Metadata = { title: "Profile & settings", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <div className="th-container th-dash">
      <div className="th-dash-head"><h1>Profile & settings</h1></div>
      <ProfileClient />
      <MyCertificates />
    </div>
  );
}
