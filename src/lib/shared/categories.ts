/**
 * Reservation categories and category-wise mistake allowances.
 *
 * Several recruiting bodies allow a higher error percentage for reserved
 * categories (e.g. SSC skill tests: UR/EWS 7%, OBC/SC/ST/PwBD/ESM 10% for
 * LDC/JSA typing; DEO 5% / 7%). Exams declare this with an
 * `allowanceByCategory` map in src/data/exams.ts; exams without one apply
 * their single `errorAllowancePct` to everybody.
 */

export const CATEGORIES = ["UR", "EWS", "OBC", "SC", "ST", "PwBD", "ESM"] as const;
export type Category = (typeof CATEGORIES)[number];

export type CategoryAllowance = Partial<Record<Category, number>>;

/** SSC-style split: UR & EWS get `general`, everyone else `reserved`. */
export const sscSplit = (general: number, reserved: number): CategoryAllowance => ({
  UR: general,
  EWS: general,
  OBC: reserved,
  SC: reserved,
  ST: reserved,
  PwBD: reserved,
  ESM: reserved,
});

export function allowanceFor(exam: { errorAllowancePct: number | null; allowanceByCategory?: CategoryAllowance }, cat: Category | null | undefined): number | null {
  if (exam.allowanceByCategory && cat && exam.allowanceByCategory[cat] != null) return exam.allowanceByCategory[cat]!;
  if (exam.allowanceByCategory && !cat && exam.allowanceByCategory.UR != null) return exam.allowanceByCategory.UR;
  return exam.errorAllowancePct;
}

/** True when this exam actually has different limits per category. */
export const hasCategorySplit = (exam: { allowanceByCategory?: CategoryAllowance }) =>
  !!exam.allowanceByCategory && new Set(Object.values(exam.allowanceByCategory)).size > 1;
