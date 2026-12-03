import { createFileRoute } from "@tanstack/react-router";
import { addDays } from "date-fns";
import { PageTitle } from "@/components/family/AppShell";
import { ActivityCard, Avatar, Empty } from "@/components/family/ui";
import { MEMBERS, occurrencesBetween } from "@/lib/family";
import { useFamily } from "@/lib/store";
import { DemoPushSettings, PushSettings } from "@/components/family/PushSettings";

export const Route = createFileRoute("/familia")({
  head: () => ({
    meta: [
      { title: "Familia · Planificador familiar" },
      { name: "description", content: "Qué tiene que hacer cada miembro de la familia esta semana." },
      { property: "og:title", content: "Familia · Planificador familiar" },
      { property: "og:description", content: "Resumen por persona: Noelia, Jordi, Júlia y Nil." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Family,
});

function Family() {
  const { activities, demo } = useFamily();
  const now = new Date();
  const occ = occurrencesBetween(activities, now, addDays(now, 7)).filter((o) => !o.completed);
  return (
    <>
      <PageTitle title="La familia" sub="Lo que tiene cada uno en los próximos 7 días" />
      {demo ? <DemoPushSettings /> : <PushSettings />}
      <div className="grid gap-6 md:grid-cols-2">
        {MEMBERS.map((m) => {
          const mine = occ.filter((o) => o.activity.responsible === m.id || o.activity.participants.includes(m.id));
          return (
            <section key={m.id} id={m.id} className="scroll-mt-6">
              <div className="mb-3 flex items-center gap-3">
                <Avatar id={m.id} size="lg" />
                <div>
                  <h2 className="text-2xl">{m.name}</h2>
                  <p className="text-sm text-muted-foreground">{mine.length} pendientes</p>
                </div>
              </div>
              <div className="space-y-2">
                {mine.length ? mine.slice(0, 6).map((o) => <ActivityCard key={o.key} o={o} compact />) : <Empty text="Semana libre" />}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
