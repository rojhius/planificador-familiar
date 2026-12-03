import { Link } from "@tanstack/react-router";
import { CalendarDays, Home, ListChecks, LogOut, Plus, ShoppingCart, UtensilsCrossed, Users } from "lucide-react";
import type { ReactNode } from "react";
import { useFamily } from "@/lib/store";
import { ActivityEditor } from "./ActivityEditor";

const NAV = [
  { to: "/", label: "Inicio", icon: Home },
  { to: "/calendario", label: "Calendario", icon: CalendarDays },
  { to: "/tareas", label: "Tareas", icon: ListChecks },
  { to: "/compra", label: "Compra", icon: ShoppingCart },
  { to: "/menu", label: "Menú", icon: UtensilsCrossed },
  { to: "/familia", label: "Familia", icon: Users },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { openEditor, signOut } = useFamily();
  return (
    <div className="min-h-screen md:flex">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r bg-card/60 p-5 md:flex">
        <Link to="/" className="mb-8 block">
          <p className="font-display text-2xl leading-none">Planificador</p>
          <p className="font-display text-2xl italic leading-tight text-primary">familiar</p>
        </Link>
        <button onClick={() => openEditor()} className="mb-6 flex items-center justify-center gap-2 rounded-full bg-primary py-3 font-bold text-primary-foreground shadow-fab transition hover:-translate-y-0.5">
          <Plus className="h-5 w-5" /> Añadir
        </button>
        <nav className="space-y-1">
          {NAV.map(({ to, label, icon: I }) => (
            <Link key={to} to={to} activeOptions={{ exact: to === "/" }}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 font-semibold text-muted-foreground transition hover:bg-muted data-[status=active]:bg-accent data-[status=active]:text-accent-foreground">
              <I className="h-5 w-5" /> {label}
            </Link>
          ))}
        </nav>
        <button onClick={() => signOut()} className="mt-auto flex items-center gap-2 px-3 text-sm font-semibold text-muted-foreground hover:text-foreground">
          <LogOut className="h-4 w-4" /> Cerrar sesión
        </button>
      </aside>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-5 md:px-8 md:pb-10 md:pt-8">
        <button onClick={() => signOut()} aria-label="Cerrar sesión" className="float-right ml-2 p-1 text-muted-foreground md:hidden">
          <LogOut className="h-5 w-5" />
        </button>
        {children}
      </main>

      <button aria-label="Añadir actividad" onClick={() => openEditor()}
        className="fixed bottom-20 right-4 z-30 grid h-14 w-14 place-items-center rounded-full bg-primary text-primary-foreground shadow-fab md:hidden">
        <Plus className="h-7 w-7" />
      </button>
      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-6 border-t bg-card/95 backdrop-blur md:hidden">
        {NAV.map(({ to, label, icon: I }) => (
          <Link key={to} to={to} activeOptions={{ exact: to === "/" }}
            className="flex flex-col items-center gap-0.5 py-2.5 text-[10px] font-semibold text-muted-foreground data-[status=active]:text-primary">
            <I className="h-5 w-5" /> {label}
          </Link>
        ))}
      </nav>
      <ActivityEditor />
    </div>
  );
}

export function PageTitle({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-3xl md:text-4xl">{title}</h1>
        {sub && <p className="mt-1 text-muted-foreground first-letter:uppercase">{sub}</p>}
      </div>
      {children}
    </div>
  );
}
