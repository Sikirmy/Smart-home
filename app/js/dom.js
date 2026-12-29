// Kleine Helfer: sicheres HTML und schonendes Aktualisieren der Seite.

const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
class Safe { constructor(s) { this.s = s; } toString() { return this.s; } }
const put = v => v instanceof Safe ? v.s : Array.isArray(v) ? v.map(put).join('') : v === null || v === undefined || v === false ? '' : esc(v);

// Alle eingesetzten Werte werden maskiert. Gerätenamen können so kein HTML einschleusen.
export const html = (parts, ...values) => new Safe(parts.reduce((out, p, i) => out + put(values[i - 1]) + p));

let held = null; // Regler, der gerade gezogen wird
addEventListener('pointerdown', e => { if (e.target.type === 'range') held = e.target; }, true);
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => setTimeout(() => { held = null; }, 600), true);

function patch(from, to) {
  if (from.nodeType !== to.nodeType || from.nodeName !== to.nodeName || from.dataset?.key !== to.dataset?.key) return from.replaceWith(to);
  if (from.nodeType === 3) { if (from.data !== to.data) from.data = to.data; return; }
  if (from === held) return;
  for (const { name } of [...from.attributes]) if (!to.hasAttribute(name)) from.removeAttribute(name);
  for (const { name, value } of [...to.attributes]) if (from.getAttribute(name) !== value) from.setAttribute(name, value);
  if (from.nodeName === 'INPUT') {
    if (from.type === 'checkbox') from.checked = to.hasAttribute('checked');
    else if (from.value !== to.getAttribute('value')) from.value = to.getAttribute('value');
  }
  children(from, to);
}

function children(from, to) {
  const a = [...from.childNodes], b = [...to.childNodes];
  b.forEach((n, i) => a[i] ? patch(a[i], n) : from.append(n));
  a.slice(b.length).forEach(n => n.remove());
}

// Ändert nur, was sich unterscheidet. Fokus, Regler und Übergänge bleiben erhalten.
export function render(el, content) {
  const t = document.createElement('template');
  t.innerHTML = String(content);
  children(el, t.content);
}
