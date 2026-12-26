import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  addDays, addMonths, addWeeks, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, isToday,
  startOfMonth, startOfWeek,
} from "date-fns";
import { es } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageTitle } from "@/components/family/AppShell";
import { ActivityCard, catBg, Empty, ParticipantAvatars, ParticipantTiles } from "@/components/family/ui";
import { category, occurrencesBetween } from "@/lib/family";
import { useFamily } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/calendario")({
  head: () => ({
    meta: [
      { title: "Calendario · Planificador familiar" },
      { name: "description", content: "Calendario familiar compartido con vistas mensual, semanal y diaria." },
      { property: "og:title", content: "Calendario · Planificador familiar" },
      { property: "og:description", content: "Calendario familiar compartido." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CalendarPage,
});

type View = "mes" | "semana" | "dia";
const wk = { weekStartsOn: 1 as const, locale: es };

function CalendarPage() {
  const { activities, openEditor, demo, ready } = useFamily();
  const [view, setView] = useState<View>("mes");
  const [cursor, setCursor] = useState(new Date());
  const opened = useRef<string | null>(null);
  useEffect(() => {
    if(!demo || !ready || typeof window === "undefined") return;
    const id = new URLSearchParams(window.location.search).get("activity");
    if(!id || opened.current===id) return;
    const activity=activities.find(a=>a.id===id);
    if(!activity)return;
    opened.current=id; setCursor(new Date(activity.date+"T12:00:00")); setView("dia"); openEditor(activity);
  }, [activities, demo, ready, openEditor]);

  const range =
    view === "mes"
      ? { from: startOfWeek(startOfMonth(cursor), wk), to: endOfWeek(endOfMonth(cursor), wk) }
      : view === "semana"
        ? { from: startOfWeek(cursor, wk), to: endOfWeek(cursor, wk) }
        : { from: cursor, to: cursor };
  const days = eachDayOfInterval({ start: range.from, end: range.to });
  const occ = occurrencesBetween(activities, range.from, range.to);
  const byDay = (d: Date) => occ.filter((o) => o.date === format(d, "yyyy-MM-dd"));

  const move = (n: number) =>
    setCursor((c) => (view === "mes" ? addMonths(c, n) : view === "semana" ? addWeeks(c, n) : addDays(c, n)));
  const title =
    view === "mes" ? format(cursor, "MMMM yyyy", { locale: es })
      : view === "semana" ? `${format(range.from, "d MMM", { locale: es })} – ${format(range.to, "d MMM", { locale: es })}`
        : format(cursor, "EEEE d 'de' MMMM", { locale: es });

  return (
    <>
      <PageTitle title="Calendario" sub={title}>
        <div className="flex items-center gap-2">
          <div className="flex rounded-full border bg-card p-1">
            {(["mes", "semana", "dia"] as View[]).map((v) => (
              <button key={v} onClick={() => setView(v)} data-on={view === v}
                className="rounded-full px-3 py-1 text-sm font-semibold capitalize text-muted-foreground data-[on=true]:bg-primary data-[on=true]:text-primary-foreground">
                {v === "dia" ? "Día" : v}
              </button>
            ))}
          </div>
          <button aria-label="Anterior" onClick={() => move(-1)} className="rounded-full border bg-card p-2 hover:bg-muted"><ChevronLeft className="h-4 w-4" /></button>
          <button onClick={() => setCursor(new Date())} className="rounded-full border bg-card px-3 py-1.5 text-sm font-semibold hover:bg-muted">Hoy</button>
          <button aria-label="Siguiente" onClick={() => move(1)} className="rounded-full border bg-card p-2 hover:bg-muted"><ChevronRight className="h-4 w-4" /></button>
        </div>
      </PageTitle>

      {view === "mes" && (
        <div className="card-soft overflow-hidden">
          <div className="grid grid-cols-7 border-b bg-muted/50 text-center text-xs font-bold uppercase text-muted-foreground">
            {["L", "M", "X", "J", "V", "S", "D"].map((d) => <div key={d} className="py-2">{d}</div>)}
          </div>
          <div className="grid grid-cols-7">
            {days.map((d) => {
              const list = byDay(d);
              return (
                <button key={d.toISOString()} onClick={() => { setCursor(d); setView("dia"); }}
                  className={cn("min-h-20 border-b border-r p-1 text-left align-top transition hover:bg-muted/60 md:min-h-28 md:p-1.5", !isSameMonth(d, cursor) && "opacity-40")}>
                  <span className={cn("inline-grid h-6 w-6 place-items-center rounded-full text-xs font-bold", isToday(d) && "bg-primary text-primary-foreground")}>
                    {format(d, "d")}
                  </span>
                  <div className="mt-1 space-y-0.5">
                    {list.slice(0, 3).map((o) => (
                      <div key={o.key} title={o.activity.title} className={cn("min-w-0 space-y-0.5 text-[11px]", o.completed && "opacity-60")}>
                        <div className="flex min-w-0 items-center gap-1">
                          <span className={cn("h-2 w-2 shrink-0 rounded-full", catBg[o.activity.category])} />
                          <span className={cn("hidden truncate sm:inline", o.completed && "line-through")}>{o.activity.start} {o.activity.title}</span>
                        </div>
                        <ParticipantTiles participants={o.activity.participants} />
                      </div>
                    ))}
                    {list.length > 3 && <p className="text-[10px] text-muted-foreground">+{list.length - 3}</p>}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {view === "semana" && (
        <div className="grid gap-3 md:grid-cols-7">
          {days.map((d) => (
            <div key={d.toISOString()} className={cn("card-soft p-2", isToday(d) && "ring-2 ring-primary")}>
              <button onClick={() => openEditor(undefined, format(d, "yyyy-MM-dd"))} className="mb-2 w-full text-left">
                <p className="text-xs font-bold uppercase text-muted-foreground">{format(d, "EEE", { locale: es })}</p>
                <p className="font-display text-2xl">{format(d, "d")}</p>
              </button>
              <div className="space-y-1.5">
                {byDay(d).map((o) => (
                  <button key={o.key} onClick={() => openEditor(o.activity)}
                    className={cn("w-full rounded-lg bg-muted p-1.5 text-left text-xs", o.completed && "line-through opacity-60")}>
                    <span className={cn("mr-1 inline-block h-2 w-2 rounded-full", catBg[o.activity.category])} />
                    <b>{o.activity.start ?? "Día"}</b> {category(o.activity.category).emoji} {o.activity.title}
                    <span className="mt-1 block"><ParticipantAvatars participants={o.activity.participants} size="md" /></span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {view === "dia" && (
        <div className="space-y-2.5">
          {byDay(cursor).length ? byDay(cursor).map((o) => <ActivityCard key={o.key} o={o} showDate={false} participantsOnly participantSize="lg" />) : <Empty text="No hay nada este día" />}
          <button onClick={() => openEditor(undefined, format(cursor, "yyyy-MM-dd"))} className="w-full rounded-xl border border-dashed p-3 text-sm font-semibold text-primary hover:bg-muted">
            + Añadir actividad este día
          </button>
        </div>
      )}
    </>
  );
}
