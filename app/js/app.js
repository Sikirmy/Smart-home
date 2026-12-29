import { HomeAssistant, LoginNeeded, hasLogin, startLogin, finishLogin } from './ha.js';
import { DemoHome } from './demo.js';
import { buildModel, openness, gone, dead, can, nameOf, domainOf, BRANDS } from './model.js';
import { TEMPLATES, DAYS, PREFIX, toConfig, newId, templateOf } from './automations.js';
import { html, render } from './dom.js';

const $ = id => document.getElementById(id);
const main = $('main'), dialog = $('dialog'), toastBox = $('toast');
const onlyDemo = document.querySelector('meta[name=smarthome-mode]')?.content === 'demo';
let ha, m;

/* ---------- Kleinteile ---------- */

const ICONS = {
  haus: '<path d="M3 11 12 4l9 7M6 9.5V20h12V9.5M10 20v-6h4v6"/>',
  sicherheit: '<path d="M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6z"/><path d="m9 12 2 2 4-4"/>',
  automatik: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l3 2M9 2.5h6"/>',
  geraete: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  back: '<path d="m15 5-7 7 7 7"/>', up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="1.5"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
};
const raw = s => html([s]); // nur für feste Texte aus dieser Datei
const icon = n => raw(`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`);
const de = (n, digits = 1) => Number(n).toLocaleString('de-DE', { maximumFractionDigits: digits });
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const ids = (list, service) => list.filter(s => !dead(s) && (!service || can(s, service))).map(s => s.entity_id);
const isOn = s => s.state === 'on';

function ago(iso) {
  const min = Math.round((Date.now() - new Date(iso)) / 60000);
  if (!Number.isFinite(min)) return 'noch nie';
  if (min < 1) return 'gerade eben';
  if (min < 60) return `vor ${min} Min.`;
  if (min < 1440) return `vor ${Math.round(min / 60)} Std.`;
  return `vor ${count(Math.round(min / 1440), 'Tag', 'Tagen')}`;
}

function toast(text, bad) {
  toastBox.textContent = text;
  toastBox.className = bad ? 'show bad' : 'show';
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { toastBox.className = ''; }, bad ? 7000 : 3000);
}

async function run(job, done) {
  try { await job(); if (done) toast(done); return true; }
  catch (e) { toast(`Hat nicht geklappt: ${e.message}`, true); return false; }
}
const call = (domain, service, data, target, done) => run(() => ha.call(domain, service, data, target), done);

/* ---------- Ansichten ---------- */

const head = (title, sub, back) => html`<header class="head">
  ${back && html`<a class="round" href="#${back}" aria-label="Zurück">${icon('back')}</a>`}
  <div><h1>${title}</h1>${sub && html`<p>${sub}</p>`}</div></header>`;

function roomSummary(r) {
  const on = r.lights.filter(isOn).length, open = openness(r.covers), out = [];
  if (r.lights.length) out.push(on ? count(on, 'Lampe an', 'Lampen an') : 'Licht aus');
  if (open !== null) out.push(open === 0 ? 'Rollladen zu' : open === 100 ? 'Rollladen offen' : `Rollladen ${open} %`);
  return out.join(', ');
}

function windowTile(r) {
  const on = r.lights.filter(isOn), open = openness(r.covers), temp = r.climates.find(c => c.attributes.current_temperature != null);
  const glow = on.length ? Math.max(0.55, Math.max(...on.map(l => (l.attributes.brightness ?? 255) / 255))) : 0;
  return html`<a class="room" data-key="${r.id}" href="#raum-${r.id}">
    <span class="window" aria-hidden="true"><i class="light" style="opacity:${glow}"></i><i class="bars"></i>
      <i class="shutter" style="transform:translateY(${open === null ? -101 : -open * 1.01}%)"></i></span>
    <b>${r.name}${temp && html`<em>${de(temp.attributes.current_temperature)}°</em>`}</b>
    <small>${roomSummary(r) || 'Heizung'}</small></a>`;
}

const SCENES = [
  { id: 'morgen', name: 'Guten Morgen', covers: 'open', temp: 21 },
  { id: 'nacht', name: 'Gute Nacht', lights: 'off', covers: 'close', temp: 17 },
  { id: 'weg', name: 'Haus verlassen', lights: 'off', temp: 18 },
  { id: 'urlaub', name: 'Urlaub', lights: 'off', temp: 15 },
];

function viewHaus() {
  const on = m.lights.filter(isOn).length, running = m.valves.filter(v => v.state === 'open').length;
  return html`${head('Zuhause', on ? count(on, 'Lampe ist an', 'Lampen sind an') : 'Alle Lampen sind aus')}
    <div class="scenes" role="group" aria-label="Szenen">${SCENES.map(s => html`<button data-act="scene" data-id="${s.id}">${s.name}</button>`)}</div>
    ${m.house.length ? html`<section class="house ${m.night ? 'night' : ''}" aria-label="Räume"><div class="roof" aria-hidden="true"></div>
      <div class="wall">${m.house.map(windowTile)}</div>
      ${m.garden.map(g => html`<a class="garden" data-key="${g.id}" href="#raum-${g.id}"><b>${g.name}</b>
        <span>${running ? count(running, 'Ventil läuft', 'Ventile laufen') : 'Bewässerung aus'}</span></a>`)}</section>`
    : m.garden.length ? m.garden.map(g => html`<a class="row" href="#raum-${g.id}"><b>${g.name}</b></a>`)
    : html`<div class="empty"><h2>Noch keine Geräte</h2><p>Richte deine Geräte in Home Assistant ein und ordne ihnen Räume zu. Sie erscheinen dann hier von selbst.</p><a class="button" href="#geraete">Geräte ansehen</a></div>`}
    ${(m.covers.length || m.lights.length) && html`<div class="all">
      ${m.covers.length && html`<div class="group"><span>Alle Rollläden</span>${coverButtons('all')}</div>`}
      ${m.lights.length && html`<button class="button" data-act="alloff" ${on ? '' : raw('disabled')}>Alle Lampen aus</button>`}</div>`}`;
}

const coverButtons = (id, off, s) => html`<span class="trio">
  ${[['open_cover', 'up', 'Hoch'], ['stop_cover', 'stop', 'Stopp'], ['close_cover', 'down', 'Runter']].map(([sv, i, l]) =>
    html`<button data-act="cover" data-id="${id}" data-service="${sv}" aria-label="${l}" ${(off || (s && !can(s, sv))) && raw('disabled')}>${icon(i)}</button>`)}</span>`;

const COLORS = [
  ['Warm', '#ffd08a', { color_temp_kelvin: 2700 }], ['Neutral', '#fff1dc', { color_temp_kelvin: 4000 }], ['Kühl', '#dcebff', { color_temp_kelvin: 6000 }],
  ['Rot', '#ff4b3a', { rgb_color: [255, 60, 40] }], ['Gelb', '#ffc400', { rgb_color: [255, 190, 0] }], ['Grün', '#46c45a', { rgb_color: [60, 220, 80] }],
  ['Blau', '#3f7dff', { rgb_color: [40, 100, 255] }], ['Rosa', '#ff6fb1', { rgb_color: [255, 90, 170] }],
];

const off = () => html`<p class="offline">Nicht erreichbar. Prüfe Strom, Batterie und Verbindung.</p>`;

function lightCard(s) {
  const a = s.attributes, modes = a.supported_color_modes || [], pct = Math.max(1, Math.round((a.brightness ?? 255) / 2.55));
  const colors = COLORS.filter(c => c[2].rgb_color ? modes.some(x => ['hs', 'xy', 'rgb', 'rgbw', 'rgbww'].includes(x)) : modes.includes('color_temp'));
  return html`<article data-key="${s.entity_id}"><div class="line"><h3>${nameOf(s)}</h3>
      <button class="switch" role="switch" aria-checked="${isOn(s)}" aria-label="${nameOf(s)}" data-act="light" data-id="${s.entity_id}" ${dead(s) && raw('disabled')}></button></div>
    ${dead(s) ? off() : isOn(s) && html`
      ${modes.some(x => x !== 'onoff') && html`<label class="slide"><span>Helligkeit</span><output>${pct} %</output>
        <input type="range" min="1" max="100" value="${pct}" data-act="bright" data-id="${s.entity_id}"></label>`}
      ${colors.length > 0 && html`<div class="colors" role="group" aria-label="Lichtfarbe">${colors.map(c =>
        html`<button style="--c:${c[1]}" aria-label="${c[0]}" title="${c[0]}" data-act="color" data-id="${s.entity_id}" data-color="${c[0]}"></button>`)}</div>`}`}</article>`;
}

function coverCard(s) {
  const p = s.attributes.current_position;
  const state = { opening: 'Fährt hoch', closing: 'Fährt runter' }[s.state] || (p == null ? ({ open: 'Offen', closed: 'Zu' }[s.state] || 'Position unbekannt') : p === 100 ? 'Offen' : p === 0 ? 'Zu' : `${p} % offen`);
  return html`<article data-key="${s.entity_id}"><div class="line"><h3>${nameOf(s)}${!dead(s) && html`<small>${state}</small>`}</h3>${coverButtons(s.entity_id, dead(s), s)}</div>
    ${dead(s) ? off() : p != null && can(s, 'set_cover_position') && html`<label class="slide"><span>Öffnung</span><output>${p} %</output>
      <input type="range" min="0" max="100" step="5" value="${p}" data-act="position" data-id="${s.entity_id}"></label>`}</article>`;
}

function climateCard(s) {
  const a = s.attributes, heating = s.state !== 'off';
  return html`<article data-key="${s.entity_id}"><div class="line"><h3>${nameOf(s)}${!dead(s) && a.current_temperature != null && html`<small>Jetzt ${de(a.current_temperature)} °C</small>`}</h3>
      ${!dead(s) && (a.hvac_modes || []).includes('off') && html`<button class="switch" role="switch" aria-checked="${heating}" aria-label="Heizung ${nameOf(s)}" data-act="hvac" data-id="${s.entity_id}"></button>`}</div>
    ${dead(s) ? off() : heating && !can(s, 'set_temperature') ? html`<p class="muted">Hat keine einstellbare Temperatur.</p>` : heating ? html`<div class="temp">
      <button class="round" data-act="temp" data-id="${s.entity_id}" data-step="-1" aria-label="Kälter">${icon('minus')}</button>
      <strong>${a.temperature == null ? '–' : de(wanted.get(s.entity_id) ?? a.temperature)} °C</strong>
      <button class="round" data-act="temp" data-id="${s.entity_id}" data-step="1" aria-label="Wärmer">${icon('plus')}</button></div>` : html`<p class="muted">Heizung ist aus.</p>`}</article>`;
}

function valveCard(s) {
  const open = s.state === 'open' || s.state === 'opening';
  return html`<article data-key="${s.entity_id}"><div class="line"><h3>${nameOf(s)}${!dead(s) && html`<small>${open ? `Läuft, gestartet ${ago(s.last_changed)}` : 'Aus'}</small>`}</h3>
      ${open && html`<button class="button" data-act="water-stop" data-id="${s.entity_id}">Stopp</button>`}</div>
    ${dead(s) ? off() : !open && (m.gardena
      ? html`<div class="chips" role="group" aria-label="Bewässern">${[5, 10, 15, 30, 60].map(n => html`<button data-act="water" data-id="${s.entity_id}" data-min="${n}">${n} Min.</button>`)}</div>`
      : html`<p class="muted">Dieses Ventil kennt keine Laufzeit. Es läuft, bis du es stoppst.</p><button class="button" data-act="water" data-id="${s.entity_id}">Ohne Zeitlimit starten</button>`)}</article>`;
}

const cameraCard = s => html`<button class="camera" data-key="${s.entity_id}" data-act="camera" data-id="${s.entity_id}" ${dead(s) && raw('disabled')}>
  ${dead(s) || !ha.cameraUrl(s.entity_id) ? html`<span class="noimage">Kein Bild verfügbar</span>` : html`<img alt="" loading="lazy" src="${ha.cameraUrl(s.entity_id)}">`}<b>${nameOf(s)}</b></button>`;

const sensorRow = (s, alarm, calm) => html`<li data-key="${s.entity_id}" class="${isOn(s) ? 'active' : ''}"><b>${nameOf(s)}</b>
  <span class="${gone(s) ? 'bad' : ''}">${dead(s) ? 'Nicht erreichbar' : gone(s) ? 'Noch keine Meldung' : isOn(s) ? alarm : calm}</span></li>`;
const motionText = s => `Ruhig seit ${ago(s.last_changed).replace(/^vor /, '')}`.replace('seit gerade eben', 'seit eben');

function viewRaum(id) {
  const r = m.rooms.find(x => x.id === id);
  if (!r) return html`${head('Raum nicht gefunden', '', 'haus')}<p>Diesen Raum gibt es in Home Assistant nicht mehr.</p>`;
  const part = (title, list, card) => list.length > 0 && html`<section data-key="${title}"><h2>${title}</h2><div class="cards">${list.map(card)}</div></section>`;
  return html`${head(r.name, roomSummary(r), 'haus')}
    ${part('Bewässerung', r.valves, valveCard)}${part('Licht', r.lights, lightCard)}${part('Rollläden', r.covers, coverCard)}
    ${part('Heizung', r.climates, climateCard)}${part('Kameras', r.cameras, cameraCard)}
    ${r.motion.length + r.smoke.length > 0 && html`<section data-key="melder"><h2>Melder</h2><ul class="list">${r.smoke.map(s => sensorRow(s, 'Alarm!', 'Alles in Ordnung'))}${r.motion.map(s => sensorRow(s, 'Bewegung', motionText(s)))}</ul></section>`}`;
}

function viewSicherheit() {
  const silent = m.smoke.filter(gone).length;
  const status = m.alarms.length ? 'Rauchalarm!' : !m.smoke.length ? 'Noch keine Rauchmelder gefunden' : silent ? `${count(silent, 'Rauchmelder meldet', 'Rauchmelder melden')} sich nicht` : 'Kein Alarm';
  return html`${head('Sicherheit', status)}
    ${m.cameras.length > 0 && html`<section data-key="kameras"><h2>Kameras</h2><div class="cards">${m.cameras.map(cameraCard)}</div></section>`}
    ${m.bells.length > 0 && html`<section data-key="klingel"><h2>Klingel</h2><ul class="list">${m.bells.map(s => html`<li><b>${nameOf(s)}</b><span>${gone(s) ? 'Noch nicht geklingelt' : `Zuletzt ${ago(s.state)}`}</span></li>`)}</ul></section>`}
    ${m.smoke.length > 0 && html`<section data-key="rauch"><h2>Rauchmelder</h2><ul class="list">${m.smoke.map(s => sensorRow(s, 'Alarm!', 'Alles in Ordnung'))}</ul></section>`}
    ${m.motion.length > 0 && html`<section data-key="bewegung"><h2>Bewegung</h2><ul class="list">${m.motion.map(s => sensorRow(s, 'Bewegung', motionText(s)))}</ul></section>`}
    ${m.lowBattery.length > 0 && html`<section data-key="batterie"><h2>Batterie bald leer</h2><ul class="list">${m.lowBattery.map(b => html`<li class="active"><b>${b.name}</b><span>${typeof b.value === 'number' ? `${b.value} %` : 'schwach'}</span></li>`)}</ul></section>`}
    <p class="note">Diese App zeigt den Alarm nur zusätzlich an. Verlass dich immer auf die Rauchmelder selbst und auf die X-Sense-App.</p>
    ${ha.demo && html`<button class="button" data-act="testalarm">Rauchalarm vorführen</button>`}`;
}

function viewAutomatik() {
  const all = [...ha.states.values()].filter(s => domainOf(s.entity_id) === 'automation');
  const own = all.filter(s => templateOf(s.attributes.id)), other = all.filter(s => !templateOf(s.attributes.id));
  const row = (s, edit) => html`<li data-key="${s.entity_id}">${edit ? html`<button class="link" data-act="edit" data-id="${s.attributes.id}">${nameOf(s)}</button>` : html`<b>${nameOf(s)}</b>`}
    ${s.state === 'unavailable' ? html`<span class="bad">Fehlerhaft</span>` : html`<button class="switch" role="switch" aria-checked="${isOn(s)}" aria-label="${nameOf(s)}" data-act="automation" data-id="${s.entity_id}"></button>`}</li>`;
  return html`${head('Automatik', 'Läuft auf der Zentrale, auch wenn dein Handy aus ist.')}
    ${own.length > 0 && html`<section data-key="eigene"><h2>Eingerichtet</h2><ul class="list">${own.map(s => row(s, true))}</ul></section>`}
    <section data-key="neu"><h2>Hinzufügen</h2><div class="cards">${TEMPLATES.map(t => html`<button class="template" data-act="new" data-id="${t.id}"><b>${t.title}</b><span>${t.text}</span></button>`)}</div></section>
    ${other.length > 0 && html`<section data-key="andere"><h2>Weitere aus Home Assistant</h2><ul class="list">${other.map(s => row(s))}</ul></section>`}`;
}

function viewGeraete() {
  const missing = BRANDS.filter(b => !m.devices.some(d => d.maker === b.name));
  const makers = [...new Set(m.devices.map(d => d.maker))].sort((a, b) => a.localeCompare(b, 'de'));
  return html`${head('Geräte', `${count(m.devices.length, 'Gerät', 'Geräte')} gefunden`)}
    ${missing.length > 0 && html`<div class="missing"><h2>Noch nicht verbunden</h2><p>${missing.map(b => b.name).join(', ')}</p><p>Öffne in Home Assistant „Einstellungen“, dann „Geräte & Dienste“. Gefundene Geräte stehen dort ganz oben.</p></div>`}
    ${makers.map(x => html`<section data-key="${x}"><h2>${x}</h2><ul class="list">${m.devices.filter(d => d.maker === x).map(d => html`<li data-key="${d.id}">
      <b>${d.name}<small>${[d.model, d.room].filter(Boolean).join(' · ')}</small></b>
      <span class="${d.offline ? 'bad' : ''}">${d.offline ? 'Nicht erreichbar' : typeof d.battery === 'number' ? `Batterie ${d.battery} %` : d.battery ? `Batterie ${d.battery}` : 'Verbunden'}</span></li>`)}</ul></section>`)}
    <div class="foot">${m.devices.length > 0 && html`<button class="button" data-act="copy">Geräteliste kopieren</button>`}
      ${!onlyDemo && html`<button class="button" data-act="logout">${ha.demo ? 'Demo beenden' : 'Abmelden'}</button>`}</div>`;
}

const TABS = [['haus', 'Haus', viewHaus], ['sicherheit', 'Sicherheit', viewSicherheit], ['automatik', 'Automatik', viewAutomatik], ['geraete', 'Geräte', viewGeraete]];

function draw() {
  if (!ha) return;
  m = buildModel(ha);
  const hash = decodeURIComponent(location.hash.slice(1)) || 'haus', tab = TABS.find(t => t[0] === hash);
  render($('alarm'), html`${m.alarms.length > 0 && html`<div class="alarm" role="alert"><h2>Rauchalarm: ${m.alarms.map(nameOf).join(', ')}</h2>
      <p>Bei Feuer sofort alle wecken, Haus verlassen und die Feuerwehr rufen.</p>
      <a class="button" href="tel:112">112 anrufen</a><button class="button" data-act="escape">Licht an, Rollläden hoch</button></div>`}
    ${!ha.online && html`<div class="lost" role="status">Keine Verbindung. Die Anzeige ist nicht aktuell, ich verbinde neu …</div>`}
    ${ha.demo && html`<div class="demo">Demo mit erfundenen Beispielgeräten</div>`}`);
  render(main, tab ? tab[2]() : hash.startsWith('raum-') ? viewRaum(hash.slice(5)) : viewHaus());
  render($('tabs'), html`${TABS.map(([id, name]) => html`<a href="#${id}" ${(id === hash || (id === 'haus' && hash.startsWith('raum-'))) && raw('aria-current="page"')}>${icon(id)}<span>${name}</span></a>`)}`);
}

let frame;
const redraw = () => { frame ??= requestAnimationFrame(() => { frame = null; draw(); }); };
addEventListener('hashchange', () => { draw(); scrollTo(0, 0); });

/* ---------- Dialoge ---------- */

function openDialog(content) {
  dialog.replaceChildren();
  render(dialog, content);
  if (!dialog.open) dialog.showModal();
}
dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
dialog.addEventListener('close', () => dialog.replaceChildren()); // beendet auch das Livebild

const coverService = s => s.covers === 'open' ? 'open_cover' : 'close_cover';

function sceneDialog(s) {
  const lights = ids(m.lights.filter(isOn)), covers = ids(m.covers, coverService(s)), climates = ids(m.climates, 'set_temperature');
  const box = (name, text) => html`<label class="check"><input type="checkbox" name="${name}" checked><span>${text}</span></label>`;
  openDialog(html`<form id="scene" data-id="${s.id}"><h2>${s.name}</h2>
    ${s.lights && lights.length > 0 && box('lights', `${count(lights.length, 'Lampe', 'Lampen')} ausschalten`)}
    ${s.covers && covers.length > 0 && box('covers', `${count(covers.length, 'Rollladen', 'Rollläden')} ${s.covers === 'open' ? 'öffnen' : 'schließen'}`)}
    ${climates.length > 0 && html`${box('heat', `${count(climates.length, 'Thermostat', 'Thermostate')} einstellen auf`)}
      <label class="field"><span>Temperatur in °C</span><input type="number" id="scene-temp" name="temp" min="5" max="28" step="0.5" value="${s.temp}"></label>`}
    ${!(s.lights && lights.length) && !(s.covers && covers.length) && !climates.length && html`<p>Hier gibt es gerade nichts zu schalten.</p>`}
    <div class="buttons"><button type="button" class="button" data-act="close">Abbrechen</button><button class="button main">Ausführen</button></div></form>`);
}

async function runScene(form) {
  const s = SCENES.find(x => x.id === form.dataset.id), f = new FormData(form), jobs = [];
  if (f.has('lights')) jobs.push(ha.call('light', 'turn_off', {}, ids(m.lights.filter(isOn))));
  if (f.has('covers')) jobs.push(ha.call('cover', coverService(s), {}, ids(m.covers, coverService(s))));
  if (f.has('heat')) jobs.push(ha.call('climate', 'set_temperature', { temperature: Number(f.get('temp')) }, ids(m.climates, 'set_temperature')));
  dialog.close();
  const failed = (await Promise.allSettled(jobs)).filter(r => r.status === 'rejected');
  if (failed.length) toast(`Nicht alles hat geklappt: ${failed[0].reason.message}`, true);
  else toast(`${s.name} ist eingestellt`);
}

function cameraDialog(id) {
  openDialog(html`<h2>${nameOf(ha.states.get(id))}</h2><img class="live" alt="Livebild" src="${ha.cameraUrl(id, true)}">
    <p class="muted" id="live-note">${ha.demo ? 'Beispielbild' : 'Livebild ohne Ton'}</p><div class="buttons"><button class="button" data-act="close">Schließen</button></div>`);
  dialog.querySelector('.live').onerror = () => { const n = $('live-note'); if (n) n.textContent = 'Diese Kamera liefert gerade kein Livebild. Akkukameras lassen sich oft nur in der Tapo-App ansehen.'; };
}

function fieldHtml(f, v) {
  const id = `f-${f.key}`;
  if (f.type === 'number') return html`<label class="field"><span>${f.label} (${f.unit})</span><input type="number" id="${id}" name="${f.key}" min="${f.min}" max="${f.max}" step="${f.step}" value="${v}" required></label>`;
  if (f.type === 'time') return html`<label class="field"><span>${f.label}</span><input type="time" id="${id}" name="${f.key}" value="${v}" required></label>`;
  if (f.type === 'entity') return html`<label class="field"><span>${f.label}</span><select id="${id}" name="${f.key}" ${f.required && raw('required')}>
    ${!f.required && html`<option value="">Keine Auswahl</option>`}${m[f.kind].map(s => html`<option value="${s.entity_id}" ${s.entity_id === v && raw('selected')}>${nameOf(s)}</option>`)}</select></label>`;
  const options = f.type === 'days' ? DAYS : f.type === 'phones' ? m.phones.map(p => [p, p.replace('mobile_app_', '').replace(/_/g, ' ')])
    : m.rooms.flatMap(r => r[f.kind].filter(usable(f)).map(s => [s.entity_id, nameOf(s).includes(r.name) || r.id === 'ohne-raum' ? nameOf(s) : `${r.name}: ${nameOf(s)}`]));
  return html`<fieldset class="${f.type}"><legend>${f.label}</legend>${options.map(([value, label]) =>
    html`<label class="check"><input type="checkbox" name="${f.key}" value="${value}" ${v.includes(value) && raw('checked')}><span>${label}</span></label>`)}</fieldset>`;
}

const usable = f => s => !(f.kind === 'climates' && !can(s, 'set_temperature')) && !(f.kind === 'covers' && !can(s, 'open_cover'));
const optionsOf = f => f.type === 'phones' ? m.phones : f.kind ? m[f.kind].filter(usable(f)).map(s => s.entity_id) : null;
function defaultOf(f) {
  const o = optionsOf(f);
  if (f.type === 'entity') return f.required || f.first ? o[0] ?? '' : '';
  return o ? (f.all ? o : []) : f.value;
}

function automationDialog(tpl, id, alias, saved) {
  const lacks = tpl.fields.filter(f => f.required && optionsOf(f)?.length === 0);
  if (lacks.length) return openDialog(html`<h2>${tpl.title}</h2><p>Dafür fehlt noch: ${lacks.map(f => f.type === 'phones' ? 'ein Handy mit der App „Home Assistant“' : f.kind === 'bells' ? 'eine Klingel, die das Klingeln an Home Assistant meldet' : f.label).join(', ')}.</p>
    <div class="buttons"><button class="button" data-act="close">Schließen</button></div>`);
  const fields = tpl.fields.filter(f => f.required || optionsOf(f)?.length !== 0);
  openDialog(html`<form id="automation" data-tpl="${tpl.id}" data-id="${id || ''}"><h2>${tpl.title}</h2><p>${tpl.text}</p>
    ${tpl.location && html`<p class="note">Funktioniert nur, wenn alle Bewohner die App „Home Assistant“ mit Standortfreigabe nutzen.</p>`}
    <label class="field"><span>Name</span><input type="text" id="f-alias" name="alias" value="${alias || tpl.title}" maxlength="80" required></label>
    ${fields.map(f => fieldHtml(f, saved?.[f.key] ?? defaultOf(f)))}
    <p class="error" id="form-error" role="alert"></p>
    <div class="buttons">${id && html`<button type="button" class="button danger" data-act="remove" data-id="${id}">Löschen</button>`}
      <button type="button" class="button" data-act="close">Abbrechen</button><button class="button main">Speichern</button></div></form>`);
}

async function saveAutomation(form) {
  const tpl = TEMPLATES.find(t => t.id === form.dataset.tpl), f = new FormData(form), values = {};
  for (const x of tpl.fields) {
    values[x.key] = x.type === 'number' ? Number(f.get(x.key)) : ['time', 'entity'].includes(x.type) ? f.get(x.key) || '' : f.getAll(x.key);
    if (x.required && values[x.key].length === 0) { $('form-error').textContent = `Bitte noch auswählen: ${x.label}`; return; }
  }
  try {
    await ha.saveAutomation(form.dataset.id || newId(tpl), toConfig(tpl, f.get('alias').trim() || tpl.title, values, m));
    dialog.close(); toast('Automatik gespeichert');
  } catch (e) { $('form-error').textContent = `Nicht gespeichert: ${e.message}`; }
}

/* ---------- Bedienung ---------- */

const wanted = new Map(), tempTimers = new Map(); // mehrmaliges Tippen auf + sammelt sich zu einem Befehl

const ACTIONS = {
  light: d => call('light', isOn(ha.states.get(d.id)) ? 'turn_off' : 'turn_on', {}, [d.id]),
  color: d => call('light', 'turn_on', COLORS.find(c => c[0] === d.color)[2], [d.id]),
  alloff: () => call('light', 'turn_off', {}, ids(m.lights.filter(isOn)), 'Alle Lampen sind aus'),
  cover: d => call('cover', d.service, {}, d.id === 'all' ? ids(m.covers, d.service) : [d.id]),
  hvac: d => {
    const s = ha.states.get(d.id), modes = s.attributes.hvac_modes || [];
    return call('climate', 'set_hvac_mode', { hvac_mode: s.state !== 'off' ? 'off' : modes.includes('heat') ? 'heat' : modes.find(x => x !== 'off') }, [d.id]);
  },
  temp: d => {
    const a = ha.states.get(d.id).attributes, step = a.target_temp_step || 0.5;
    const t = Math.min(a.max_temp ?? 30, Math.max(a.min_temp ?? 5, (wanted.get(d.id) ?? a.temperature ?? 20) + d.step * step));
    wanted.set(d.id, t); redraw();
    clearTimeout(tempTimers.get(d.id));
    tempTimers.set(d.id, setTimeout(async () => { await call('climate', 'set_temperature', { temperature: t }, [d.id]); if (wanted.get(d.id) === t) wanted.delete(d.id); redraw(); }, 700));
  },
  water: d => d.min ? call('gardena_smart_system', 'valve_open', { entity_id: [d.id], duration: d.min * 60 }, undefined, `Bewässerung läuft ${d.min} Minuten`)
    : call('valve', 'open_valve', {}, [d.id], 'Bewässerung läuft, bis du sie stoppst'),
  'water-stop': d => call('valve', 'close_valve', {}, [d.id], 'Bewässerung gestoppt'),
  camera: d => cameraDialog(d.id),
  scene: d => sceneDialog(SCENES.find(s => s.id === d.id)),
  escape: () => run(() => Promise.all([m.lights.length && ha.call('light', 'turn_on', {}, ids(m.lights)), m.covers.length && ha.call('cover', 'open_cover', {}, ids(m.covers, 'open_cover'))]), 'Licht ist an, Rollläden fahren hoch'),
  testalarm: () => { ha.testAlarm(); scrollTo(0, 0); },
  automation: d => call('automation', isOn(ha.states.get(d.id)) ? 'turn_off' : 'turn_on', {}, [d.id]),
  new: d => automationDialog(TEMPLATES.find(t => t.id === d.id)),
  edit: d => run(async () => { const c = await ha.getAutomation(d.id); automationDialog(templateOf(d.id), d.id, c.alias, c.variables?.smarthome_app); }),
  remove: async (d, el) => {
    if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'Wirklich löschen?'; return; }
    if (await run(() => ha.deleteAutomation(d.id), 'Automatik gelöscht')) dialog.close();
  },
  copy: async () => {
    const text = m.devices.map(x => [x.maker, x.model, x.name, x.room].filter(Boolean).join(' | ')).join('\n');
    try { await navigator.clipboard.writeText(text); toast('Geräteliste kopiert'); }
    catch { openDialog(html`<h2>Geräteliste</h2><p>Text markieren und kopieren.</p><textarea id="device-list" readonly rows="12">${text}</textarea><div class="buttons"><button class="button" data-act="close">Schließen</button></div>`); $('device-list').select(); }
  },
  close: () => dialog.close(),
  login: () => startLogin(),
  demo: () => start(new DemoHome()),
  retry: () => location.reload(),
  logout: async () => { await ha.logout(); location.hash = ''; location.reload(); },
};

document.addEventListener('click', e => {
  const el = e.target.closest('button[data-act]');
  if (el) ACTIONS[el.dataset.act]?.({ ...el.dataset }, el);
});
document.addEventListener('input', e => { if (e.target.type === 'range') e.target.parentElement.querySelector('output').textContent = `${e.target.value} %`; });
document.addEventListener('change', e => {
  const { act, id } = e.target.dataset, value = Number(e.target.value);
  if (act === 'bright') call('light', 'turn_on', { brightness_pct: value }, [id]);
  if (act === 'position') call('cover', 'set_cover_position', { position: value }, [id]);
});
document.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'scene') runScene(e.target);
  if (e.target.id === 'automation') saveAutomation(e.target);
});

/* ---------- Start ---------- */

function welcome(error, retry) {
  $('tabs').replaceChildren(); $('alarm').replaceChildren();
  render(main, html`<div class="welcome"><div class="house night" aria-hidden="true"><div class="roof"></div><div class="wall">${[1, 0, 1].map(x => html`<span class="room"><span class="window"><i class="light" style="opacity:${x}"></i><i class="bars"></i><i class="shutter" style="transform:translateY(${x ? -75 : -20}%)"></i></span></span>`)}</div></div>
    <h1>Smart Home</h1><p>Licht, Rollläden, Heizung, Garten und Sicherheit in einer App.</p>
    ${error && html`<p class="error" role="alert">${error}</p>`}
    <button class="button main" data-act="${retry ? 'retry' : 'login'}">${retry ? 'Noch einmal versuchen' : 'Mit Home Assistant anmelden'}</button>
    <button class="button" data-act="demo">Demo ansehen</button></div>`);
}

async function start(home) {
  try {
    await home.connect();
    ha = home;
    ha.addEventListener('change', redraw);
    ha.addEventListener('login', () => { ha = null; welcome('Bitte melde dich neu an.'); });
    draw();
  } catch (e) { welcome(e.message, !(e instanceof LoginNeeded)); }
}

document.addEventListener('visibilitychange', () => { if (!document.hidden) ha?.wake(); });
setInterval(() => { if (!document.hidden) redraw(); }, 20000); // Zeitangaben und Kamerabilder auffrischen

if ('serviceWorker' in navigator && !onlyDemo) navigator.serviceWorker.register('sw.js').catch(() => {});
if (onlyDemo) start(new DemoHome());
else try {
  await finishLogin();
  if (hasLogin()) { render(main, html`<p class="loading">Verbinde mit Home Assistant …</p>`); await start(new HomeAssistant()); } else welcome();
} catch (e) { welcome(e.message); }
