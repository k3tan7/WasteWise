import Link from "next/link";
import { ArrowRight, Clock3, Scale, Trash2 } from "lucide-react";
import { prisma } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { collectStation, recordStationReading, setStationStatus } from "@/actions/station";
import { Badge, Card, Field, Input, LinkButton, ProgressBar, Select, Table, Td, Th, Tr } from "@/components/ui";
import { ConfirmButton, Flash, Modal, SubmitButton } from "@/components/form-ui";
import { fmtDate, kg, num } from "@/lib/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "WasteWise Station" };

const statusVariant: Record<string, string> = { ONLINE: "success", IDLE: "neutral", MAINTENANCE: "warning" };
const categoryLabel: Record<string, string> = { FOOD: "Food", RECYCLABLE: "Recyclable", REJECT: "Reject" };

export default async function StationPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireRole(["ADMIN", "MESS_MANAGER", "WASTE_MANAGER"]);
  const sp = await searchParams;
  const [stations, recentReadings, settings] = await Promise.all([
    prisma.station.findMany({ orderBy: { name: "asc" } }),
    prisma.wasteRecord.findMany({ where: { source: "STATION" }, orderBy: { createdAt: "desc" }, take: 10 }),
    getSettings(),
  ]);
  const total = stations.reduce((sum, station) => sum + station.currentWeightKg, 0);
  const nearingCapacity = stations.filter((station) => station.capacityKg > 0 && station.currentWeightKg / station.capacityKg >= 0.85).length;

  return <div className="space-y-7">
    <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-brand-600">Waste &amp; impact / Collection</p>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.045em] text-ink-900 sm:text-[36px]">WasteWise Station<span className="text-brand-500">.</span></h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-500">Monitor collection levels and record waste at each dining hall.</p>
      </div>
      <LinkButton href="/waste" variant="secondary">View waste records <ArrowRight className="h-3.5 w-3.5" /></LinkButton>
    </header>

    <Flash error={sp.error} ok={sp.ok} />
    {settings.demo_mode === "true" && <div className="rounded-xl border border-[#e8dfc9] bg-[#fcfaf4] px-4 py-3 text-xs leading-relaxed text-[#806b45]"><strong>Demo workspace.</strong> Station figures include simulated data and are not live sensor measurements.</div>}

    <section aria-label="Collection overview" className="grid gap-3 sm:grid-cols-3">
      <Card className="p-5"><p className="text-xs font-medium text-ink-500">Currently at stations</p><p className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-ink-900">{num(total, 1)} <span className="text-sm font-normal text-ink-400">kg</span></p><p className="mt-1 text-xs text-ink-400">Since the last collection</p></Card>
      <Card className="p-5"><p className="text-xs font-medium text-ink-500">Collection stations</p><p className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-ink-900">{stations.length}</p><p className="mt-1 text-xs text-ink-400">Across both dining halls</p></Card>
      <Card className="p-5"><p className="text-xs font-medium text-ink-500">Near capacity</p><p className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-ink-900">{nearingCapacity}</p><p className="mt-1 text-xs text-ink-400">Stations at 85% or above</p></Card>
    </section>

    <section aria-labelledby="stations-heading">
      <div className="mb-4"><h2 id="stations-heading" className="text-lg font-semibold tracking-tight text-ink-900">Collection stations</h2><p className="mt-1 text-xs text-ink-500">Weights reflect what remains at each station until it is collected.</p></div>
      {stations.length === 0 ? <Card className="p-8 text-center text-sm text-ink-500">No collection stations have been set up yet.</Card> : <div className="grid gap-4 xl:grid-cols-2">
        {stations.map((s) => {
          const fill = s.capacityKg > 0 ? s.currentWeightKg / s.capacityKg * 100 : null;
          return <Card key={s.id} className="flex flex-col overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink-100 px-5 py-5 sm:px-6">
              <div className="flex min-w-0 items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Scale className="h-5 w-5" /></span><div><h3 className="text-base font-semibold tracking-tight text-ink-900">{s.location}</h3><p className="mt-1 text-xs text-ink-500">{s.name}</p></div></div>
              <Badge variant={statusVariant[s.status]}>{s.status === "ONLINE" ? "Active" : s.status === "MAINTENANCE" ? "Maintenance" : "Idle"}</Badge>
            </div>
            <div className="flex-1 space-y-5 p-5 sm:p-6">
              <div><div className="flex items-end justify-between gap-4"><div><p className="text-xs text-ink-500">Current weight</p><p className="mt-1 text-3xl font-semibold tracking-[-0.04em] text-ink-900">{num(s.currentWeightKg, 1)} <span className="text-sm font-normal text-ink-400">kg</span></p></div><p className="pb-1 text-right text-xs text-ink-500">{fill === null ? "Capacity not set" : `${num(fill, 0)}% of ${num(s.capacityKg, 0)} kg capacity`}</p></div>{fill !== null && <div className="mt-3"><ProgressBar value={fill} tone={fill >= 85 ? "danger" : fill >= 60 ? "warning" : "brand"} /></div>}</div>
              <div className="grid grid-cols-3 divide-x divide-ink-200 rounded-xl bg-ink-50/80 py-3">{[["Food", s.organicKg], ["Recyclable", s.recyclableKg], ["Reject", s.rejectKg]].map(([label, value]) => <div key={label} className="px-3 sm:px-4"><p className="text-[11px] text-ink-500">{label}</p><p className="mt-1 text-sm font-semibold tabular-nums text-ink-800">{num(value as number, 1)} <span className="font-normal text-ink-400">kg</span></p></div>)}</div>
              <p className="flex items-center gap-1.5 text-xs text-ink-500"><Clock3 className="h-3.5 w-3.5" /> Last collection: {s.lastCollectionAt ? fmtDate(s.lastCollectionAt, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "Not recorded"}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-ink-100 bg-ink-50/40 px-5 py-4 sm:px-6">
              <Modal trigger={<><Scale className="h-4 w-4" /> Record weight</>} title={`Record weight · ${s.location}`} description="Enter the additional waste weighed since the previous reading. These weights will be added to this station's current total.">
                <form action={recordStationReading} className="space-y-5"><input type="hidden" name="redirectTo" value="/station" /><input type="hidden" name="stationId" value={s.id} />
                  <div className="grid gap-3 sm:grid-cols-3"><Field label="Food waste (kg)"><Input name="organicKg" type="number" min="0" step="0.1" defaultValue="0" required /></Field><Field label="Recyclable (kg)"><Input name="recyclableKg" type="number" min="0" step="0.1" defaultValue="0" required /></Field><Field label="Reject (kg)"><Input name="rejectKg" type="number" min="0" step="0.1" defaultValue="0" required /></Field></div>
                  <p className="text-xs leading-relaxed text-ink-500">The reading will also appear in the waste records for {s.location}.</p><SubmitButton className="w-full sm:w-auto">Save reading</SubmitButton>
                </form>
              </Modal>
              <form action={collectStation}><input type="hidden" name="redirectTo" value="/station" /><input type="hidden" name="stationId" value={s.id} /><ConfirmButton variant="secondary" size="md" message={`Mark ${s.location} as collected? Its current station weights will be reset to zero.`}><Trash2 className="h-4 w-4" /> Mark collected</ConfirmButton></form>
              <form action={setStationStatus} className="flex items-center gap-1.5 sm:ml-auto"><input type="hidden" name="redirectTo" value="/station" /><input type="hidden" name="stationId" value={s.id} /><Select aria-label={`Status for ${s.location}`} name="status" defaultValue={s.status} className="h-9 min-h-9 w-32 text-xs"><option value="ONLINE">Active</option><option value="IDLE">Idle</option><option value="MAINTENANCE">Maintenance</option></Select><SubmitButton variant="ghost" size="sm">Update</SubmitButton></form>
            </div>
          </Card>;
        })}
      </div>}
      <p className="mt-3 text-xs leading-relaxed text-ink-400">Station status is set by an operator; it does not indicate a live device connection.</p>
    </section>

    <section aria-labelledby="readings-heading"><Card><div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-2 pt-5 sm:px-6"><div><h2 id="readings-heading" className="text-base font-semibold text-ink-900">Recent station readings</h2><p className="mt-1 text-xs text-ink-500">The latest individual waste entries from the stations.</p></div><Link href="/waste" className="text-xs font-medium text-brand-700 hover:underline">All waste records ↗</Link></div>
      <Table><thead><tr><Th>Recorded</Th><Th>Dining hall</Th><Th>Category</Th><Th className="text-right">Weight</Th></tr></thead><tbody>{recentReadings.length === 0 ? <Tr><Td colSpan={4} className="py-8 text-center text-sm text-ink-400">No station readings have been recorded yet.</Td></Tr> : recentReadings.map((r) => <Tr key={r.id}><Td className="whitespace-nowrap text-xs text-ink-500">{fmtDate(r.createdAt, { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })}</Td><Td className="text-xs font-medium">{r.location}</Td><Td><Badge variant={r.category === "FOOD" ? "success" : r.category === "RECYCLABLE" ? "info" : "neutral"}>{categoryLabel[r.category] ?? r.category}</Badge></Td><Td className="text-right font-medium tabular-nums">{kg(r.weightKg)}</Td></Tr>)}</tbody></Table>
    </Card></section>
  </div>;
}
