"use server";

import { redirect } from "next/navigation";
import { authenticate, createSession, destroySession, type SessionUser } from "@/lib/auth";

/**
 * Turn a server-side sign-in failure into something the login form can show.
 * A misconfigured deployment (no AUTH_SECRET, unreachable database) used to
 * surface as an opaque 500, which looks exactly like "login is broken".
 */
function signInErrorMessage(error: unknown): string {
  const message = error instanceof Error ? `${error.message} ${error.name}` : String(error);
  if (/AUTH_SECRET/i.test(message)) {
    return "This deployment has no AUTH_SECRET. Add a 32+ character AUTH_SECRET to the environment variables and redeploy.";
  }
  if (/unable to open|no such table|does not exist|P100[013]|P1012|P2021|P2022|sqlite|database/i.test(message)) {
    const hint = /no such table/i.test(message)
      ? "schema missing"
      : /unable to open/i.test(message)
        ? "SQLite file missing or unreadable"
        : "datasource error";
    return `The demo database is not reachable from this deployment (${hint}). Check DEPLOYMENT.md for setup details.`;
  }
  return "Sign-in failed because of a server error. Check the deployment logs for details.";
}

/** Only same-origin paths may be used as a post-login destination. */
function safeNext(next: string): string {
  return next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
}

export async function loginAction(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const next = safeNext(String(formData.get("next") ?? "/dashboard"));

  if (!email || !password) {
    redirect(`/login?error=${encodeURIComponent("Enter both email and password.")}`);
  }

  let user: SessionUser | null = null;
  try {
    user = await authenticate(email, password);
  } catch (error) {
    console.error("[login] authentication failed:", error);
    redirect(`/login?error=${encodeURIComponent(signInErrorMessage(error))}&next=${encodeURIComponent(next)}`);
  }

  if (!user) {
    redirect(`/login?error=${encodeURIComponent("Invalid credentials. Try a demo account below.")}`);
  }

  try {
    await createSession(user);
  } catch (error) {
    console.error("[login] session creation failed:", error);
    redirect(`/login?error=${encodeURIComponent(signInErrorMessage(error))}`);
  }

  redirect(next);
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}
