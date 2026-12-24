"use client";

import { useCallback, useEffect, useState } from "react";
import { ARCADE_PREFS_EVENT, getArcadePrefs, setArcadePrefs, type ArcadePrefs } from "@/lib/client/arcadePrefs";

/** Live arcade settings (graphics, sound, music); every open game reacts to a change at once. */
export function useArcadePrefs(): [ArcadePrefs, (patch: Partial<ArcadePrefs>) => void] {
  const [p, setP] = useState<ArcadePrefs>(getArcadePrefs);
  useEffect(() => {
    const read = () => setP(getArcadePrefs());
    read();
    window.addEventListener(ARCADE_PREFS_EVENT, read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener(ARCADE_PREFS_EVENT, read);
      window.removeEventListener("storage", read);
    };
  }, []);
  return [p, useCallback((patch) => setArcadePrefs(patch), [])];
}
