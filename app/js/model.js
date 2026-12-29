// Ordnet alles, was Home Assistant kennt, nach Räumen und Aufgaben.
// Hier ist kein Gerät fest eingetragen: neue Geräte erscheinen von selbst.

export const gone = s => !s || s.state === 'unavailable' || s.state === 'unknown';
// Ein Rollladen ohne Kalibrierung meldet „unknown“, lässt sich aber steuern. Gesperrt wird nur bei „unavailable“.
export const dead = s => !s || s.state === 'unavailable';
export const nameOf = s => s?.attributes.friendly_name || s?.entity_id || '';
export const domainOf = id => id.split('.')[0];

// Fähigkeiten laut Home Assistant (supported_features). Ein einziges Gerät, das einen
// Befehl nicht kennt, ließe sonst den Befehl für alle Geräte scheitern.
export const CAN = { open_cover: 1, close_cover: 2, set_cover_position: 4, stop_cover: 8, set_temperature: 1 };
export const can = (s, service) => !!((s.attributes.supported_features ?? 0) & CAN[service]);
const GATES = ['garage', 'gate', 'door']; // Tore nie zusammen mit den Rollläden bewegen

const SMOKE = ['smoke', 'carbon_monoxide', 'gas'];
const MOTION = ['motion', 'occupancy', 'presence'];

export const BRANDS = [
  { name: 'Philips Hue', match: /signify|philips/i },
  { name: 'Shelly', match: /shelly|allterco/i },
  { name: 'TP-Link Tapo und Kasa', match: /tp-?link|tapo|kasa/i },
  { name: 'X-Sense', match: /x-?sense/i },
  { name: 'Gardena', match: /gardena|husqvarna/i },
];

const KIND = {
  light: 'lights', cover: 'covers', climate: 'climates', valve: 'valves', camera: 'cameras',
};

function kindOf(s) {
  const d = domainOf(s.entity_id), c = s.attributes.device_class;
  if (Array.isArray(s.attributes.entity_id) || s.attributes.is_hue_group) return null; // Gruppen würden doppelt zählen
  if (d === 'cover' && GATES.includes(c)) return null;
  if (KIND[d]) return KIND[d];
  if (d === 'binary_sensor' && SMOKE.includes(c)) return 'smoke';
  if (d === 'binary_sensor' && MOTION.includes(c)) return 'motion';
  if (d === 'event' && c === 'doorbell') return 'bells';
  if (d === 'weather') return 'weather';
  return null;
}

const byName = (a, b) => (a.name || nameOf(a)).localeCompare(b.name || nameOf(b), 'de');
const empty = () => ({ lights: [], covers: [], climates: [], valves: [], cameras: [], smoke: [], motion: [], bells: [], weather: [] });

export function buildModel(ha) {
  const devices = new Map(ha.devices.map(d => [d.id, { ...d, states: [], battery: null }]));
  const registry = new Map(ha.entities.map(e => [e.entity_id, e]));
  const rooms = new Map(ha.areas.map(a => [a.area_id, { id: a.area_id, name: a.name, ...empty() }]));
  const all = empty();
  const lowBattery = [];

  for (const s of ha.states.values()) {
    const e = registry.get(s.entity_id);
    const dev = devices.get(e?.device_id);
    dev?.states.push(s);

    if (s.attributes.device_class === 'battery' && !gone(s)) {
      const value = domainOf(s.entity_id) === 'binary_sensor' ? (s.state === 'on' ? 'schwach' : 'gut') : Number(s.state);
      if (dev) dev.battery = value;
      if (value === 'schwach' || value < 20) lowBattery.push({ name: dev ? dev.name_by_user || dev.name : nameOf(s), value });
    }

    if (e?.hidden_by || e?.entity_category) continue;
    const kind = kindOf(s);
    if (!kind) continue;
    all[kind].push(s);
    const area = e?.area_id || dev?.area_id;
    const id = rooms.has(area) ? area : 'ohne-raum';
    if (!rooms.has(id)) rooms.set(id, { id, name: 'Ohne Raum', ...empty() });
    rooms.get(id)[kind].push(s);
  }

  for (const group of [all, ...rooms.values()]) for (const k of Object.keys(empty())) group[k].sort(byName);
  const list = [...rooms.values()].sort((a, b) => (a.id === 'ohne-raum') - (b.id === 'ohne-raum') || byName(a, b));

  return {
    ...all,
    rooms: list,
    garden: list.filter(r => r.valves.length),
    house: list.filter(r => (!r.valves.length || r.id === 'ohne-raum') && (r.lights.length || r.covers.length || r.climates.length)),
    devices: [...devices.values()]
      .filter(d => d.entry_type !== 'service' && d.states.length && !d.disabled_by)
      .map(d => ({
        id: d.id,
        name: d.name_by_user || d.name || 'Ohne Namen',
        maker: BRANDS.find(b => b.match.test(d.manufacturer || ''))?.name || d.manufacturer || 'Unbekannter Hersteller',
        model: [d.model, d.model_id].filter((x, i, a) => x && a.indexOf(x) === i).join(', ') || 'Modell unbekannt',
        room: rooms.get(d.area_id)?.name || '',
        battery: d.battery,
        offline: d.states.every(s => s.state === 'unavailable'),
      })).sort(byName),
    lowBattery,
    alarms: all.smoke.filter(s => s.state === 'on'),
    night: ha.states.get('sun.sun')?.state === 'below_horizon',
    phones: Object.keys(ha.services.notify || {}).filter(n => n.startsWith('mobile_app_')),
    gardena: !!ha.services.gardena_smart_system?.valve_open,
  };
}

// Durchschnittliche Öffnung der Rollläden in Prozent, null wenn es keine gibt.
export function openness(covers) {
  const v = covers.filter(c => !gone(c)).map(c => c.attributes.current_position ?? (c.state === 'closed' ? 0 : 100));
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
}
