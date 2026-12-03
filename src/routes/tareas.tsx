import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { addDays, format } from "date-fns";
import { PageTitle } from "@/components/family/AppShell";
import { ActivityCard, dayLabel, Empty } from "@/components/family/ui";
import { CATEGORIES, MEMBERS, occurrencesBetween, type CategoryId, type MemberId } from "@/lib/family";
import { useFamily } from "@/lib/store";

export const Route = createFileRoute("/tareas")({
  head: () => ({
    meta: [
      { title: "Tareas · Planificador familiar" },
      { name: "description", content: "Lista de tareas pendientes de la familia con filtros por persona, fecha, categoría y estado." },
      { property: "og:title", content: "Tareas · Planificador familiar" },
      { property: "og:description", content: "Tareas pendientes de la familia." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Tasks,
});

const RANGES = { 7: "7 días", 30: "30 días", 90: "3 meses" } as const;

function Tasks() {
  const { activities } = useFamily();
  const [who, setWho] = useState<MemberId | "all">("all");
  const [cat, setCat] = useState<CategoryId | "all">("all");
  const [status, setStatus] = useState<"pending" | "done" | "all">("pending");
  const [days, setDays] = useState<7 | 30 | 90>(30);

  const today = new Date();
  const list = occurrencesBetween(activities, addDays(today, -7), addDays(today, days))
    .filter((o) => (status === "all" ? true : status === "done" ? o.completed : !o.completed))
    .filter((o) => status !== "pending" || o.date >= format(addDays(today, -7), "yyyy-MM-dd"))
    .filter((o) => who === "all" || o.activity.responsible === who || o.activity.participants.includes(who))
    .filter((o) => cat === "all" || o.activity.category === cat)
    .filter((o) => status === "done" || o.date >= format(today, "yyyy-MM-dd") || !o.completed);

  const groups = list.reduce<Record<string, typeof list>>((acc, o) => ((acc[o.date] ??= []).push(o), acc), {});

  return (
    <>
      <PageTitle title="Tareas" sub={`${list.length} ${status === "done" ? "completadas" : "en la lista"}`} />
      <div className="card-soft mb-6 space-y-3 p-4">
        <Row label="Persona">
          <Chip on={who === "all"} onClick={() => setWho("all")}>Todos</Chip>
          {MEMBERS.map((m) => <Chip key={m.id} on={who === m.id} onClick={() => setWho(m.id)}>{m.name}</Chip>)}
        </Row>
        <Row label="Categoría">
          <Chip on={cat === "all"} onClick={() => setCat("all")}>Todas</Chip>
          {CATEGORIES.map((c) => <Chip key={c.id} on={cat === c.id} onClick={() => setCat(c.id)}>{c.emoji} {c.name}</Chip>)}
        </Row>
        <div className="flex flex-wrap gap-6">
          <Row label="Estado">
            <Chip on={status === "pending"} onClick={() => setStatus("pending")}>Pendientes</Chip>
            <Chip on={status === "done"} onClick={() => setStatus("done")}>Completadas</Chip>
            <Chip on={status === "all"} onClick={() => setStatus("all")}>Todas</Chip>
          </Row>
          <Row label="Próximos">
            {([7, 30, 90] as const).map((d) => <Chip key={d} on={days === d} onClick={() => setDays(d)}>{RANGES[d]}</Chip>)}
          </Row>
        </div>
      </div>
      <div className="space-y-6">
        {Object.keys(groups).length ? Object.entries(groups).map(([date, items]) => (
          <section key={date}>
            <h2 className="mb-2 text-lg capitalize">{dayLabel(date)}</h2>
            <div className="space-y-2">{items.map((o) => <ActivityCard key={o.key} o={o} showDate={false} />)}</div>
          </section>
        )) : <Empty text="No hay tareas con estos filtros" />}
      </div>
    </>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}
function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button data-on={on} onClick={onClick} className="chip">{children}</button>;
}
