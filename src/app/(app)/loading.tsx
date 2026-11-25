import { LogoMark } from "@/components/logo";

export default function AppLoading() {
  return (
    <div
      className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-ink-500"
      role="status"
      aria-live="polite"
    >
      <div className="relative flex items-center justify-center">
        <span className="absolute h-16 w-16 animate-ping rounded-full bg-emerald-500/15" />
        <LogoMark animated={true} className="h-12 w-auto animate-pulse text-ink-800" />
      </div>
      <div className="flex items-center gap-2 text-xs font-medium text-ink-600">
        <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
        <span>Loading WasteWise campus data…</span>
      </div>
    </div>
  );
}
