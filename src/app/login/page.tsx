import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Leaf } from "lucide-react";
import { loginAction } from "@/actions/auth";
import { getSession } from "@/lib/auth";
import { BrandLink } from "@/components/brand-link";
import { SubmitButton } from "@/components/form-ui";
import { LogoLockup } from "@/components/logo";
import { Field, Input } from "@/components/ui";

export const metadata = { title: "Sign in" };

const DEMO = [
  { role: "Campus Admin", email: "admin@wastewise.demo", password: "admin123" },
  { role: "Mess Manager", email: "mess@wastewise.demo", password: "mess123" },
  { role: "Sustainability Manager", email: "waste@wastewise.demo", password: "waste123" },
];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const session = await getSession();
  if (session) redirect("/dashboard");
  const { error, next } = await searchParams;

  return (
    <div className="grid min-h-screen bg-[#f8f9f5] lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-brand-900 p-12 text-white lg:flex xl:p-16">
        <BrandLink className="relative z-10 inline-flex items-center"><LogoLockup variant="dark" animated={false} className="h-10 w-auto" /></BrandLink>
        <div className="relative z-10 max-w-xl">
          <div className="mb-8 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#b6cfb4]"><span className="h-1.5 w-1.5 rounded-full bg-[#a8c6a7]" /> A more considered approach</div>
          <h2 className="text-5xl font-medium leading-[1.1] tracking-[-0.045em] xl:text-6xl">Better decisions start <span className="font-normal italic text-[#b6cfb4]">at the table.</span></h2>
          <p className="mt-6 max-w-md text-sm leading-7 text-white/60">A clearer way to plan meals, understand demand and make the most of every resource.</p>
          <div className="mt-12 flex items-center gap-3 border-t border-white/15 pt-6 text-xs text-white/55"><Leaf className="h-4 w-4 text-[#aac7a9]" /> Plan smarter. Waste less. Recover value.</div>
        </div>
        <p className="relative z-10 text-[11px] text-white/40">WasteWise · Campus operations</p>
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-64 -right-52 h-[600px] w-[600px] rounded-full border border-white/5" /><div aria-hidden="true" className="pointer-events-none absolute -bottom-52 -right-40 h-[500px] w-[500px] rounded-full border border-white/5" />
      </div>
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[400px]">
          <div className="mb-12 lg:hidden"><BrandLink className="inline-flex"><LogoLockup variant="light" animated={false} className="h-10 w-auto" /></BrandLink></div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-brand-600">Welcome back</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-[-0.045em] text-ink-900">Sign in to your workspace.</h1>
          <p className="mt-3 text-sm leading-relaxed text-ink-500">Enter your details to continue to WasteWise.</p>
          {error && <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
          <form action={loginAction} className="mt-8 space-y-5">
            <input type="hidden" name="next" value={next ?? "/dashboard"} />
            <Field label="Email address"><Input name="email" type="email" required autoComplete="username" placeholder="admin@wastewise.demo" defaultValue="admin@wastewise.demo" /></Field>
            <Field label="Password"><Input name="password" type="password" required autoComplete="current-password" placeholder="••••••••" defaultValue="admin123" /></Field>
            <SubmitButton className="w-full" size="lg" pendingLabel="Signing in…">Continue to workspace <ArrowRight className="h-4 w-4" /></SubmitButton>
          </form>
          <div className="mt-9 rounded-2xl border border-ink-200 bg-white p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-ink-400">Demo access</p>
            <p className="mt-2 text-xs leading-relaxed text-ink-500">Explore the workspace with one of these demonstration accounts.</p>
            <div className="mt-4 space-y-3">{DEMO.map((d) => <div key={d.email} className="border-t border-ink-100 pt-3"><p className="text-xs font-semibold text-ink-700">{d.role}</p><code className="mt-1 block break-all text-[11px] text-ink-500">{d.email} / {d.password}</code></div>)}</div>
          </div>
          <p className="mt-6 text-xs text-ink-400"><Link href="/" className="hover:text-brand-700">← Back to home</Link></p>
        </div>
      </div>
    </div>
  );
}
