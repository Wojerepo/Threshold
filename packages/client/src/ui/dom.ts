/** Tiny DOM helpers. Every setter remembers its last value so per-frame updates only touch the DOM on change. */
export type Child = Node | string | number | null | undefined | false | Child[];
type Props = Record<string, unknown> & { class?: string; html?: string };

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props) for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = String(v);
    else if (k === 'html') el.innerHTML = String(v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'value') (el as unknown as { value: string }).value = String(v);
    else if (k === 'checked' || k === 'disabled') (el as unknown as Record<string, boolean>)[k] = !!v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  add(el, kids);
  return el;
}
export function add(el: Element, kids: Child): void {
  if (kids === null || kids === undefined || kids === false) return;
  if (Array.isArray(kids)) { for (const k of kids) add(el, k); return; }
  el.append(kids instanceof Node ? kids : document.createTextNode(String(kids)));
}
export const clear = (el: Element, ...kids: Child[]) => { el.replaceChildren(); add(el, kids); };
/** Static, trusted markup only (icons and drawings authored in this folder). */
export function svg(markup: string, viewBox: string, cls = ''): SVGSVGElement {
  const t = document.createElement('template');
  t.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" class="${cls}" aria-hidden="true">${markup}</svg>`;
  return t.content.firstElementChild as SVGSVGElement;
}

type Memo = Element & { __m?: Record<string, unknown> };
function changed(el: Element, key: string, v: unknown): boolean {
  const m = ((el as Memo).__m ??= {});
  if (m[key] === v) return false;
  m[key] = v; return true;
}
export const txt = (el: Element, s: string) => { if (changed(el, 't', s)) el.textContent = s; };
export const cls = (el: Element, name: string, on: boolean) => { if (changed(el, `c:${name}`, on)) el.classList.toggle(name, on); };
export const sty = (el: HTMLElement | SVGElement, prop: string, v: string) => { if (changed(el, `s:${prop}`, v)) el.style.setProperty(prop, v); };
export const show = (el: HTMLElement, on: boolean) => { if (changed(el, 'show', on)) el.hidden = !on; };
export const attr = (el: Element, k: string, v: string) => { if (changed(el, `a:${k}`, v)) el.setAttribute(k, v); };

export const btn = (label: Child, onclick: (e: MouseEvent) => void, o: { class?: string; disabled?: boolean; title?: string } = {}) =>
  h('button', { type: 'button', class: `btn ${o.class ?? ''}`, disabled: o.disabled, title: o.title, onclick }, label);
/** Escape anything that came from content, a save or the host before it goes into markup. */
export const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
