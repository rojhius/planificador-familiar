import { createFileRoute, Link } from "@tanstack/react-router";
import { addDays, endOfMonth, format } from "date-fns";
import { es } from "date-fns/locale";
import { Bell } from "lucide-react";
import { PageTitle } from "@/components/family/AppShell";
import { ActivityCard, Avatar, Empty } from "@/components/family/ui";
import { MEMBERS, occurrencesBetween, reminderLabel, reminderTime, type Occurrence, type Reminder } from "@/lib/family";
import { useFamily } from "@/lib/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Inicio · Planificador familiar" },
      { name: "description", content: "Próximas actividades, tareas y recordatorios de la familia." },
      { property: "og:title", content: "Planificador familiar" },
      { property: "og:description", content: "La organización familiar en un único espacio." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { activities, ready } = useFamily();
  const now = new Date();
  const todayStr = format(now, "yyyy-MM-dd");
  const occ = occurrencesBetween(activities, now, addDays(endOfMonth(now), 1));
  const monthEnd = format(endOfMonth(now), "yyyy-MM-dd");
  const upcoming = occ.filter((o) => !o.completed && o.date <= monthEnd);
  const todays = occ.filter((o) => o.date === todayStr);
  const reminders = todays
    .flatMap((o): { o: Occurrence; r: Reminder; t: Date }[] => o.activity.reminders.filter((r) => r.type !== "at").map((r) => ({ o, r, t: reminderTime(r, o.date, o.activity.start) })))
    .concat(
      occ.filter((o) => o.date === format(addDays(now, 1), "yyyy-MM-dd"))
        .flatMap((o) => o.activity.reminders.filter((r) => r.type === "dayBefore").map((r) => ({ o, r, t: reminderTime(r, o.date, o.activity.start) }))),
    )
    .concat(occ.flatMap((o) => o.activity.reminders.filter((r) => r.type === "at" && r.at.startsWith(todayStr))
      .map((r) => ({ o, r, t: reminderTime(r, o.date, o.activity.start) }))).filter((x, i, all) => all.findIndex((y) => y.o.activity.id === x.o.activity.id && y.r === x.r) === i))
    .filter((x) => !x.o.completed)
    .sort((a, b) => a.t.getTime() - b.t.getTime());

  if (!ready) return null;
  return (
    <>
      <PageTitle title="Hola, familia" sub={format(now, "EEEE d 'de' MMMM", { locale: es })} />

      <section className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {MEMBERS.map((m) => {
          const mine = occ.filter((o) => !o.completed && o.date <= monthEnd &&
            (o.activity.responsible === m.id || o.activity.participants.includes(m.id)));
          return (
            <Link key={m.id} to="/familia" hash={m.id} className="card-soft flex items-center gap-3 p-3 transition hover:-translate-y-0.5">
              <Avatar id={m.id} size="lg" />
              <div className="min-w-0">
                <p className="truncate font-bold">{m.name}</p>
                <p className="text-sm text-muted-foreground">{mine.length} este mes</p>
              </div>
            </Link>
          );
        })}
      </section>

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <section>
          <h2 className="mb-3 text-xl">Este mes</h2>
          <div className="space-y-2.5">
            {upcoming.length ? upcoming.map((o) => <ActivityCard key={o.key} o={o} />) : <Empty text="Nada pendiente este mes 🎉" />}
          </div>
        </section>
        <aside className="space-y-8">
          <section>
            <h2 className="mb-3 text-xl">Recordatorios</h2>
            <div className="card-soft divide-y">
              {reminders.length ? reminders.map(({ o, r, t }) => (
                <div key={o.key + JSON.stringify(r)} className="flex items-center gap-3 p-3 text-sm">
                  <span className="grid h-8 w-8 place-items-center rounded-full bg-accent text-accent-foreground"><Bell className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{o.activity.title}</p>
                    <p className="text-muted-foreground">{format(t, "HH:mm")} · {reminderLabel(r)}</p>
                  </div>
                </div>
              )) : <p className="p-4 text-sm text-muted-foreground">Sin avisos para hoy.</p>}
            </div>
          </section>
          <section>
            <h2 className="mb-3 text-xl">Hoy</h2>
            <div className="space-y-2">
              {todays.length ? todays.map((o) => <ActivityCard key={o.key} o={o} showDate={false} compact />) : <Empty text="Día tranquilo" />}
            </div>
          </section>
        </aside>
      </div>
    </>
  );
}
