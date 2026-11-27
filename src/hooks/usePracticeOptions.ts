"use client";

import { useCallback, useEffect, useState } from "react";
import { DEFAULT_OPTIONS, PRESETS, type PracticeOptions, type PresetId } from "@/lib/shared/examOptions";
import { lsGet, lsSet } from "@/lib/client/storage";
import type { Category } from "@/lib/shared/categories";
import { useAuth } from "@/components/providers/AuthProvider";
import { api } from "@/lib/client/api";

const KEY = "th.practice.options.v1";
const CAT_KEY = "th.category.v1";

/** Practice options remembered per browser (and per scope, e.g. "exam" vs "home"). */
export function usePracticeOptions(scope: "exam" | "home" | "steno" = "exam", initial?: Partial<PracticeOptions>) {
  const [opts, setOpts] = useState<PracticeOptions>({ ...DEFAULT_OPTIONS, ...initial });
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const saved = lsGet<Partial<PracticeOptions>>(`${KEY}.${scope}`, {});
    setOpts((o) => ({ ...o, ...saved }));
    setReady(true);
  }, [scope]);
  useEffect(() => {
    if (ready) lsSet(`${KEY}.${scope}`, opts);
  }, [opts, ready, scope]);
  const update = useCallback((patch: Partial<PracticeOptions>) => setOpts((o) => ({ ...o, ...patch })), []);
  const applyPreset = useCallback((p: PresetId) => {
    if (p !== "custom") setOpts((o) => ({ ...o, ...PRESETS[p] }));
  }, []);
  return { opts, update, applyPreset, ready };
}

/** The user's reservation category — stored only in this browser (and profile if signed in). */
export function useCategory() {
  const { user } = useAuth();
  const [cat, setCat] = useState<Category | null>(null);
  useEffect(() => {
    const fromProfile = (user?.preferences?.category ?? null) as Category | null;
    setCat(fromProfile ?? lsGet<Category | null>(CAT_KEY, null));
  }, [user?.preferences?.category]);
  const save = useCallback(
    (c: Category | null) => {
      setCat(c);
      lsSet(CAT_KEY, c);
      if (user) void api("/api/user/profile/preferences", { method: "PATCH", body: { category: c } });
    },
    [user],
  );
  return { category: cat, setCategory: save };
}
