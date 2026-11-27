"use client";

import { useEffect, useState } from "react";
import { Download, Smartphone } from "lucide-react";
import { canInstall, onInstallChange, promptInstall } from "./PwaManager";
import { useI18n } from "@/components/providers/I18nProvider";

/** "Install app" — Android/desktop Chrome show the native prompt; iPhone gets simple steps. */
export function InstallButton() {
  const { L } = useI18n();
  const [ok, setOk] = useState(false);
  const [ios, setIos] = useState(false);
  useEffect(() => {
    setOk(canInstall());
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent) && !(window.navigator as Navigator & { standalone?: boolean }).standalone);
    return onInstallChange(() => setOk(canInstall()));
  }, []);
  if (ok)
    return (
      <button className="th-btn th-btn-primary" onClick={() => void promptInstall()}>
        <Download size={17} aria-hidden="true" /> {L("Install app (works offline)", "ऐप इंस्टॉल करें (ऑफ़लाइन भी चलेगा)")}
      </button>
    );
  if (ios)
    return (
      <p className="th-small"><Smartphone size={15} aria-hidden="true" /> {L("iPhone: tap Share, then “Add to Home Screen”.", "iPhone: Share दबाएँ, फिर “Add to Home Screen”।")}</p>
    );
  return null;
}
