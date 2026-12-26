import { useEffect, useRef, useState, type FormEvent } from "react";
import { grantPersonalAccess, PIN, USER } from "@/lib/personal-access";

export function PersonalAccess({ onEnter }: { onEnter: () => void }) {
  const [error, setError] = useState(false);
  const [ready, setReady] = useState(false);
  const userRef = useRef<HTMLInputElement>(null);
  const pinRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.has("usuario") || url.searchParams.has("clave")) {
      url.searchParams.delete("usuario"); url.searchParams.delete("clave");
      window.history.replaceState(window.history.state, "", url);
    }
    setReady(true);
  }, []);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!ready) return;
    if (!grantPersonalAccess(userRef.current?.value, pinRef.current?.value)) {
      setError(true);
      const input = pinRef.current;
      input?.focus(); input?.select();
      return;
    }
    setError(false); onEnter();
  }
  return (<main id="pf-welcome" aria-labelledby="pf-title"><div className="pf-shell"><section className="pf-intro"><div className="pf-brand"><img src="/icon-192.png" width="53" height="53" alt="" />Planificador familiar</div><h1 id="pf-title">Cada día, <span>mejor organizado.</span></h1><p className="pf-lead">La agenda de casa, los compromisos de cada miembro de la familia y todo lo pendiente, reunidos en un espacio pensado para compartir.</p><div className="pf-feature"><i aria-hidden="true">📅</i><div><strong>Agenda y recordatorios</strong><span>Consulta las citas y prepara la semana.</span></div></div><div className="pf-feature"><i aria-hidden="true">✓</i><div><strong>Tareas y responsabilidades</strong><span>Organiza qué hacer y quién se encarga.</span></div></div><div className="pf-feature"><i aria-hidden="true">🛒</i><div><strong>Compra y menú semanal</strong><span>Ten a mano lo que falta y planifica las comidas.</span></div></div></section><section className="pf-panel" aria-labelledby="pf-access-title"><p className="pf-eyebrow">Zona personal</p><h2 id="pf-access-title">Tu espacio familiar</h2><p className="pf-sub">Introduce la clave para entrar al planificador.</p><form id="pf-access-form" method="post" noValidate onSubmit={submit}><label htmlFor="pf-user">Usuario</label><input id="pf-user" ref={userRef} disabled={!ready} type="email" defaultValue={USER} autoComplete="off" required /><label htmlFor="pf-pin">Clave de acceso</label><input id="pf-pin" ref={pinRef} disabled={!ready} type="password" inputMode="numeric" onInput={() => setError(false)} aria-invalid={error} autoComplete="off" maxLength={5} pattern="[0-9]{5}" aria-describedby="pf-hint pf-error" required /><p className="pf-hint" id="pf-hint">* Clave de acceso: {PIN}</p>{error && <p id="pf-error" role="alert">Usuario o clave de acceso incorrectos.</p>}<button className="pf-enter" type="submit" disabled={!ready}>Entrar en mi planificador</button></form><p className="pf-note">Acceso de demostración. La familia y los registros de ejemplo son ficticios; no introduzcas datos personales reales. Tus cambios se guardan en este navegador. No es una cuenta ni un servicio de autenticación real.</p></section></div></main>);
}
