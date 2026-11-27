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
