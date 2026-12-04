"use client";

/** SweetAlert2 wrappers themed with the site's tokens (project convention: SweetAlert2 for alerts). */
let swalP: Promise<typeof import("sweetalert2").default> | null = null;
const swal = () => (swalP ??= import("sweetalert2").then((m) => m.default));

const base = {
  customClass: { popup: "th-swal", confirmButton: "th-btn th-btn-primary", cancelButton: "th-btn", denyButton: "th-btn th-btn-danger" },
  buttonsStyling: false,
  reverseButtons: true,
};

export async function toast(message: string, icon: "success" | "error" | "info" | "warning" = "success") {
  const S = await swal();
  S.fire({ ...base, toast: true, position: "bottom", timer: 2600, showConfirmButton: false, icon, title: message, customClass: { popup: "th-swal th-swal-toast" } });
}

export async function alertBox(title: string, text: string, icon: "success" | "error" | "info" | "warning" = "info") {
  const S = await swal();
  await S.fire({ ...base, title, text, icon, confirmButtonText: "OK" });
}

export async function confirmBox(title: string, text: string, confirmText = "Continue", danger = false): Promise<boolean> {
  const S = await swal();
  const r = await S.fire({
    ...base,
    title,
    text,
    icon: danger ? "warning" : "question",
    showCancelButton: true,
    confirmButtonText: confirmText,
    cancelButtonText: "Cancel",
    customClass: { ...base.customClass, confirmButton: danger ? "th-btn th-btn-danger" : "th-btn th-btn-primary" },
  });
  return r.isConfirmed;
}

/**
 * Two clear choices (no "Cancel"): resolves true for the first button, false
 * for the second, null when the dialog is dismissed (Esc / outside click).
 */
export async function choiceBox(opts: { title: string; html: string; yes: string; no: string; icon?: "question" | "info" }): Promise<boolean | null> {
  const S = await swal();
  const r = await S.fire({
    ...base,
    reverseButtons: false,
    title: opts.title,
    html: opts.html,
    icon: opts.icon ?? "question",
    showConfirmButton: true,
    showDenyButton: true,
    showCancelButton: false,
    confirmButtonText: opts.yes,
    denyButtonText: opts.no,
    focusConfirm: true,
    customClass: { ...base.customClass, popup: "th-swal th-swal-choice", denyButton: "th-btn", actions: "th-swal-choice-actions" },
  });
  if (r.isConfirmed) return true;
  if (r.isDenied) return false;
  return null;
}

/**
 * Asks for the current 6-digit authenticator code before a sensitive admin action (v2.7.0 step-up).
 * Resolves the code, or null when cancelled.
 */
export async function codePrompt(title: string, text: string): Promise<string | null> {
  const S = await swal();
  const r = await S.fire({
    ...base,
    title,
    text,
    icon: "warning",
    input: "text",
    inputAttributes: { inputmode: "numeric", autocomplete: "one-time-code", maxlength: "6", pattern: "\\d{6}", "aria-label": "6-digit code" },
    inputPlaceholder: "123456",
    showCancelButton: true,
    confirmButtonText: "Confirm",
    cancelButtonText: "Cancel",
    inputValidator: (v: string) => (/^\d{6}$/.test((v || "").trim()) ? null : "Enter the 6-digit code from your authenticator app"),
  });
  return r.isConfirmed ? String(r.value).trim() : null;
}
