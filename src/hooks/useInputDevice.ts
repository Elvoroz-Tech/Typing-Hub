"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Detects whether the user is typing on a real (USB / Bluetooth / OTG)
 * keyboard or a phone's on-screen keyboard.
 *  - Physical keyboards send keydown with a real `code` (KeyA, Space …).
 *  - Android on-screen keyboards send key "Unidentified" / keyCode 229.
 */
export type InputDevice = "physical" | "touch" | "unknown";

export function useInputDevice(active = true) {
  const [device, setDevice] = useState<InputDevice>("unknown");
  const [coarse, setCoarse] = useState(false);
  const counts = useRef({ phys: 0, virt: 0 });

  useEffect(() => {
    setCoarse(window.matchMedia?.("(pointer: coarse)").matches ?? false);
  }, []);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Unidentified" || e.keyCode === 229 || !e.code) counts.current.virt++;
      else if (/^(Key|Digit|Space)/.test(e.code)) counts.current.phys++;
      const { phys, virt } = counts.current;
      if (phys + virt >= 8) setDevice(phys >= virt ? "physical" : "touch");
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [active]);

  return { device, coarse, likelyPhoneOnly: coarse && device !== "physical" };
}
