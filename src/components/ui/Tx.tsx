"use client";

import { useI18n } from "@/components/providers/I18nProvider";

/**
 * Bilingual text for server-rendered pages: <Tx en="Exams" hi="परीक्षाएँ" />.
 * SSR outputs English (SEO); the browser swaps to Hindi when chosen.
 */
export function Tx({ en, hi }: { en: string; hi: string }) {
  const { L } = useI18n();
  return <>{L(en, hi)}</>;
}
