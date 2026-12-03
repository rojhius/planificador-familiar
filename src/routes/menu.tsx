import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { addDays, addWeeks, format, isToday, startOfWeek } from "date-fns";
import { es } from "date-fns/locale";
import { ChevronLeft, ChevronRight, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { PageTitle } from "@/components/family/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { useFamily } from "@/lib/store";
import { demoMeals, demoShopping } from "@/lib/demo";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/menu")({
  head: () => ({
    meta: [
      { title: "Menú semanal · Planificador familiar" },
      { name: "description", content: "Planifica las comidas y cenas de la semana en familia." },
      { property: "og:title", content: "Menú semanal · Planificador familiar" },
      { property: "og:description", content: "Comidas y cenas de lunes a domingo, compartidas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: Menu,
});

const MEALS = [
  { id: "comida", label: "Comida" },
  { id: "cena", label: "Cena" },
] as const;

function Menu() {
  const [week, setWeek] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [plan, setPlan] = useState<Record<string, string>>({});
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const from = format(days[0]!, "yyyy-MM-dd");
  const to = format(days[6]!, "yyyy-MM-dd");
  const { demo } = useFamily();

  useEffect(() => {
    if (demo) { setPlan(demoMeals.load()); return; }
    const load = async () => {
      const { data, error } = await supabase.from("meal_plan").select("id,text").gte("id", from).lte("id", `${to}~`);
      if (error) toast.error("No se pudo cargar el menú", { description: error.message });
      setPlan(Object.fromEntries((data ?? []).map((r) => [r.id, r.text])));
    };
    void load();
    const ch = supabase
      .channel(`meals-${from}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "meal_plan" }, (p) => {
        const r = p.new as { id?: string; text?: string };
        if (r.id) setPlan((s) => ({ ...s, [r.id!]: r.text ?? "" }));
      })
      .subscribe();
    return () => void supabase.removeChannel(ch);
  }, [demo, from, to]);

  const saveMeal = async (id: string, text: string) => {
    if (demo) { demoMeals.set(id, text); return; }
    const { error } = await supabase.from("meal_plan").upsert({ id, text, updated_at: new Date().toISOString() });
    if (error) toast.error("No se pudo guardar", { description: error.message });
  };

  const [missing, setMissing] = useState<{ title: string; text: string } | null>(null);
  const toShopping = async (text: string) => {
    const names = text.split(/[,\n+]| y /).map((s) => s.trim()).filter(Boolean);
    if (!names.length) return false;
    if (demo) { demoShopping.add(names); toast.success(`Añadido a la compra: ${names.join(", ")}`); return true; }
    const { error } = await supabase.from("shopping_items").insert(names.map((name) => ({ name })));
    if (error) { toast.error("No se pudo añadir", { description: error.message }); return false; }
    toast.success(`Añadido a la compra: ${names.join(", ")}`);
    return true;
  };

  return (
    <>
      <PageTitle title="Menú semanal" sub={`${format(days[0]!, "d MMM", { locale: es })} – ${format(days[6]!, "d MMM", { locale: es })}`}>
        <div className="flex gap-2">
          <button aria-label="Semana anterior" onClick={() => setWeek((w) => addWeeks(w, -1))} className="rounded-full border bg-card p-2"><ChevronLeft className="h-5 w-5" /></button>
          <button onClick={() => setWeek(startOfWeek(new Date(), { weekStartsOn: 1 }))} className="rounded-full border bg-card px-4 text-sm font-semibold">Esta semana</button>
          <button aria-label="Semana siguiente" onClick={() => setWeek((w) => addWeeks(w, 1))} className="rounded-full border bg-card p-2"><ChevronRight className="h-5 w-5" /></button>
        </div>
      </PageTitle>
      <div className="space-y-3">
        {days.map((d) => {
          const key = format(d, "yyyy-MM-dd");
          return (
            <section key={key} className={`rounded-2xl border bg-card p-4 ${isToday(d) ? "border-primary" : ""}`}>
              <h2 className="mb-2 text-xl capitalize">{format(d, "EEEE d", { locale: es })}{isToday(d) && <span className="ml-2 text-sm text-primary">hoy</span>}</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {MEALS.map((m) => {
                  const id = `${key}:${m.id}`;
                  const val = plan[id] ?? "";
                  return (
                    <label key={id} className="block">
                      <span className="mb-1 flex items-center justify-between text-sm font-semibold text-muted-foreground">
                        {m.label}
                        <button type="button" onClick={(e) => { e.preventDefault(); setMissing({ title: `${m.label} · ${format(d, "EEEE d", { locale: es })}${val.trim() ? ` · ${val.trim()}` : ""}`, text: "" }); }} className="flex items-center gap-1 text-xs text-primary">
                          <ShoppingCart className="h-3.5 w-3.5" /> ¿Qué falta?
                        </button>
                      </span>
                      <input value={val} placeholder="¿Qué comemos?" aria-label={`${m.label} ${key}`}
                        onChange={(e) => setPlan((s) => ({ ...s, [id]: e.target.value }))}
                        onBlur={(e) => void saveMeal(id, e.target.value)}
                        className="w-full rounded-xl border bg-background px-3 py-2" />
                    </label>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      <Dialog open={!!missing} onOpenChange={(o) => !o && setMissing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Qué falta?</DialogTitle>
            <DialogDescription className="capitalize-first">{missing?.title}</DialogDescription>
          </DialogHeader>
          <form onSubmit={async (e) => { e.preventDefault(); if (missing && (await toShopping(missing.text))) setMissing(null); }} className="space-y-3">
            <textarea autoFocus rows={4} value={missing?.text ?? ""} onChange={(e) => setMissing((s) => s && { ...s, text: e.target.value })}
              placeholder="Escribe los ingredientes, uno por línea o separados por comas" aria-label="Ingredientes que faltan"
              className="w-full rounded-xl border bg-background px-3 py-2" />
            <button disabled={!missing?.text.trim()} className="w-full rounded-full bg-primary py-3 font-bold text-primary-foreground disabled:opacity-50">Añadir a la compra</button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
