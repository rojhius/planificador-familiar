import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Check, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { PageTitle } from "@/components/family/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { useFamily } from "@/lib/store";
import { demoShopping } from "@/lib/demo";

export const Route = createFileRoute("/compra")({
  head: () => ({
    meta: [
      { title: "Lista de la compra · Planificador familiar" },
      { name: "description", content: "Lista de la compra compartida en tiempo real entre Noelia y Jordi." },
      { property: "og:title", content: "Lista de la compra · Planificador familiar" },
      { property: "og:description", content: "Lo que falta en casa, sincronizado al momento." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: Shopping,
});

type Item = { id: string; name: string; done: boolean; created_at: string };
const QUICK = [
  "Leche", "Pan", "Fruta", "Huevos", "Pañales", "Toallitas", "Pienso perros", "Agua",
  "Tomate frito", "Tomates", "Garbanzos", "Masa pizza", "Mozzarella", "Atún", "Yogures",
  "Papel WC", "Macarrones", "Espaguetis", "Caldo pollo", "Caldo pescado", "Fideos", "Azúcar",
  "Babybel", "Galletas niños", "Queso rallado", "Jabón lavadora",
];

function Shopping() {
  const [items, setItems] = useState<Item[]>([]);
  const [text, setText] = useState("");
  const { demo } = useFamily();
  const update = (fn: (l: Item[]) => Item[]) => setItems((l) => { const next = fn(l); if (demo) demoShopping.save(next); return next; });

  useEffect(() => {
    if (demo) { setItems(demoShopping.load()); return; }
    const load = async () => {
      const { data, error } = await supabase.from("shopping_items").select("*").order("created_at");
      if (error) toast.error("No se pudo cargar la lista", { description: error.message });
      setItems(data ?? []);
    };
    void load();
    const ch = supabase
      .channel("shopping-sync")
      .on("postgres_changes", { event: "*", schema: "public", table: "shopping_items" }, () => void load())
      .subscribe();
    return () => void supabase.removeChannel(ch);
  }, [demo]);

  const add = async (name: string) => {
    const n = name.trim();
    if (!n) return;
    if (items.some((i) => !i.done && i.name.toLowerCase() === n.toLowerCase())) { toast("Ya está en la lista"); return; }
    setText("");
    if (demo) { update((l) => [...l, { id: crypto.randomUUID(), name: n, done: false, created_at: new Date().toISOString() }]); return; }
    const { data, error } = await supabase.from("shopping_items").insert({ name: n }).select().single();
    if (error) { toast.error("No se pudo añadir", { description: error.message }); return; }
    setItems((l) => (l.some((i) => i.id === data.id) ? l : [...l, data]));
  };
  const toggle = async (i: Item) => {
    update((l) => l.map((x) => (x.id === i.id ? { ...x, done: !x.done } : x)));
    if (demo) return;
    await supabase.from("shopping_items").update({ done: !i.done }).eq("id", i.id);
  };
  const remove = async (id: string) => {
    update((l) => l.filter((x) => x.id !== id));
    if (demo) return;
    await supabase.from("shopping_items").delete().eq("id", id);
  };
  const clearDone = async () => {
    const ids = items.filter((i) => i.done).map((i) => i.id);
    update((l) => l.filter((x) => !x.done));
    if (demo) return;
    if (ids.length) await supabase.from("shopping_items").delete().in("id", ids);
  };

  const pending = items.filter((i) => !i.done);
  const done = items.filter((i) => i.done);

  return (
    <>
      <PageTitle title="Lista de la compra" sub={`${pending.length} cosas por comprar`} />
      <form onSubmit={(e) => { e.preventDefault(); void add(text); }} className="mb-3 flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Añadir algo…"
          className="min-w-0 flex-1 rounded-full border bg-card px-4 py-3" aria-label="Nuevo artículo" />
        <button className="rounded-full bg-primary px-5 font-bold text-primary-foreground">Añadir</button>
      </form>
      <div className="mb-6 flex flex-wrap gap-2">
        {QUICK.map((q) => (
          <button key={q} type="button" className="chip" onClick={() => void add(q)}>+ {q}</button>
        ))}
      </div>
      <ul className="space-y-2">
        {pending.map((i) => <Row key={i.id} i={i} onToggle={toggle} onRemove={remove} />)}
      </ul>
      {pending.length === 0 && <p className="py-6 text-center text-muted-foreground">No falta nada. 🎉</p>}
      {done.length > 0 && (
        <div className="mt-8">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xl">Comprado</h2>
            <button onClick={() => void clearDone()} className="text-sm font-semibold text-primary">Vaciar comprados</button>
          </div>
          <ul className="space-y-2 opacity-60">
            {done.map((i) => <Row key={i.id} i={i} onToggle={toggle} onRemove={remove} />)}
          </ul>
        </div>
      )}
    </>
  );
}

function Row({ i, onToggle, onRemove }: { i: Item; onToggle: (i: Item) => void; onRemove: (id: string) => void }) {
  return (
    <li className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3">
      <button aria-label={i.done ? "Desmarcar" : "Marcar comprado"} onClick={() => onToggle(i)}
        className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-primary data-[on=true]:bg-primary data-[on=true]:text-primary-foreground"
        data-on={i.done}>
        {i.done && <Check className="h-4 w-4" />}
      </button>
      <span className={`flex-1 font-semibold ${i.done ? "line-through" : ""}`}>{i.name}</span>
      <button aria-label="Borrar" onClick={() => onRemove(i.id)} className="p-1 text-muted-foreground hover:text-destructive">
        <Trash2 className="h-4 w-4" />
      </button>
    </li>
  );
}
