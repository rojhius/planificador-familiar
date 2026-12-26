export const USER = "usuario@planificadorfamiliar.com";
export const PIN = "87324";
export const SESSION_KEY = "jec.planificador.personal.v1";
let sessionMemory = false;
export function isBridgeFrame(win: Window): boolean {
  try { return win.self !== win.top && win.parent.location.origin === win.location.origin && new URLSearchParams(win.location.search).get("bridge") === "1" && win.frameElement?.getAttribute("aria-hidden") === "true"; }
  catch { return false; }
}
export function matchesAccess(user: unknown, pin: unknown): boolean {
  return String(user ?? "").trim().toLowerCase() === USER && String(pin ?? "").trim() === PIN;
}
export function hasPersonalSession(): boolean {
  if (typeof window === "undefined") return false;
  try { return window.sessionStorage.getItem(SESSION_KEY) === "open" || sessionMemory; }
  catch { return sessionMemory; }
}
export function grantPersonalAccess(user: unknown, pin: unknown): boolean {
  if (!matchesAccess(user, pin)) return false;
  sessionMemory = true;
  try { window.sessionStorage.setItem(SESSION_KEY, "open"); } catch { /* session-only memory fallback */ }
  return true;
}
export function clearPersonalAccess() {
  sessionMemory = false;
  try { window.sessionStorage.removeItem(SESSION_KEY); } catch { /* unavailable */ }
}
export function hasLocalAccess(): boolean {
  return typeof window !== "undefined" && (hasPersonalSession() || isBridgeFrame(window));
}
