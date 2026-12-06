import { redirect } from "next/navigation";
import { flashUrl } from "@/lib/flash-url";

/** Append query params to a path and redirect (used for success/error feedback). */
export function flash(path: string, params: Record<string, string | undefined>): never {
  redirect(flashUrl(path, params));
}

export function success(path: string, message: string): never {
  return flash(path, { ok: message });
}

export function fail(path: string, message: string): never {
  return flash(path, { error: message });
}

/** Where a form should return to, defaulting to a sensible path. */
export function redirectTarget(formData: FormData, fallback: string): string {
  const t = String(formData.get("redirectTo") ?? "").trim();
  if (t.startsWith("/") && !t.startsWith("//") && !t.includes("\\")) return t;
  return fallback;
}
