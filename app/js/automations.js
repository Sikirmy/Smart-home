// Vorlagen für Automatiken. Jede erzeugt eine ganz normale Home-Assistant-Automation.
// Sie läuft auf der Zentrale, also auch wenn das Handy aus oder unterwegs ist.

export const PREFIX = 'smarthome_';
const APP_URL = '/local/smarthome/index.html';

const act = (action, entity_id, data) => ({ action, target: { entity_id }, ...(data && { data }), continue_on_error: true });
const has = list => Array.isArray(list) && list.length > 0;

const push = (phones, title, message, data = {}) => (phones || []).map(p => ({
  action: `notify.${p}`,
  data: { title, message, data: { url: APP_URL, clickAction: APP_URL, ...data } },
  continue_on_error: true,
}));

// Durchdringt „Nicht stören“ auf iPhone und Android.
const CRITICAL = {
  ttl: 0, priority: 'high', channel: 'alarm_stream',
  push: { sound: { name: 'default', critical: 1, volume: 1 } },
};

const sunOffset = min => `${min < 0 ? '-' : '+'}${String(Math.floor(Math.abs(min) / 60)).padStart(2, '0')}:${String(Math.abs(min) % 60).padStart(2, '0')}:00`;
const DARK = { condition: 'or', conditions: [{ condition: 'sun', after: 'sunset' }, { condition: 'sun', before: 'sunrise' }] };
const AWAY = { condition: 'numeric_state', entity_id: 'zone.home', below: 1 };
export const DAYS = [['mon', 'Mo'], ['tue', 'Di'], ['wed', 'Mi'], ['thu', 'Do'], ['fri', 'Fr'], ['sat', 'Sa'], ['sun', 'So']];

const F = {
  covers: { key: 'covers', type: 'entities', kind: 'covers', label: 'Rollläden', all: true, required: true },
  lights: { key: 'lights', type: 'entities', kind: 'lights', label: 'Lampen', required: true },
  climates: { key: 'climates', type: 'entities', kind: 'climates', label: 'Thermostate', all: true, required: true },
  motion: { key: 'motion', type: 'entities', kind: 'motion', label: 'Bewegungsmelder', required: true },
  phones: { key: 'phones', type: 'phones', label: 'Nachricht an', all: true, required: true },
  days: { key: 'days', type: 'days', label: 'An diesen Tagen', value: DAYS.map(d => d[0]), required: true },
};
const optional = f => ({ ...f, required: false });
const num = (key, label, value, min, max, step, unit) => ({ key, type: 'number', label, value, min, max, step, unit });
const time = (key, label, value) => ({ key, type: 'time', label, value });

export const TEMPLATES = [
  {
    id: 'rollladen_abend', title: 'Rollläden abends schließen', text: 'Bei Sonnenuntergang, auf Wunsch früher oder später.',
    fields: [F.covers, num('offset', 'Abstand zum Sonnenuntergang', 15, -60, 120, 5, 'Minuten')],
    build: v => ({
      triggers: [{ trigger: 'sun', event: 'sunset', offset: sunOffset(v.offset) }],
      actions: [act('cover.close_cover', v.covers)],
    }),
  },
  {
    id: 'rollladen_morgen', title: 'Rollläden morgens öffnen', text: 'Bei Sonnenaufgang, aber nie vor deiner Uhrzeit.',
    fields: [F.covers, time('from', 'Frühestens um', '07:00'), F.days],
    build: v => ({
      triggers: [{ trigger: 'time', at: `${v.from}:00` }, { trigger: 'sun', event: 'sunrise' }],
      conditions: [{ condition: 'time', after: `${v.from}:00`, weekday: v.days }, { condition: 'sun', after: 'sunrise' }],
      actions: [act('cover.open_cover', v.covers)],
    }),
  },
  {
    id: 'licht_bewegung', title: 'Licht bei Bewegung', text: 'Geht bei Dunkelheit an und nach einer Pause wieder aus.',
    fields: [F.motion, F.lights, num('minutes', 'Ausschalten nach', 3, 1, 60, 1, 'Minuten')],
    build: v => ({
      triggers: [{ trigger: 'state', entity_id: v.motion, from: 'off', to: 'on' }],
      conditions: [DARK],
      actions: [
        act('light.turn_on', v.lights),
        { wait_template: `{{ expand(${JSON.stringify(v.motion)}) | selectattr('state', 'eq', 'on') | list | count == 0 }}` },
        { delay: { minutes: v.minutes } },
        act('light.turn_off', v.lights),
      ],
      mode: 'restart',
    }),
  },
  {
    id: 'rauchalarm', title: 'Hilfe bei Rauchalarm', text: 'Eilmeldung aufs Handy, Licht an, Rollläden hoch als Fluchtweg.',
    fields: [
      { key: 'smoke', type: 'entities', kind: 'smoke', label: 'Rauchmelder', all: true, required: true },
      F.phones, optional({ ...F.lights, all: true }), optional(F.covers),
    ],
    build: v => ({
      triggers: [{ trigger: 'state', entity_id: v.smoke, to: 'on' }],
      actions: [
        ...push(v.phones, 'Rauchalarm!', '{{ trigger.to_state.name }} hat ausgelöst. Bei Feuer: Haus verlassen, 112 rufen.', CRITICAL),
        ...(has(v.lights) ? [act('light.turn_on', v.lights)] : []),
        ...(has(v.covers) ? [act('cover.open_cover', v.covers)] : []),
      ],
      mode: 'parallel',
    }),
  },
  {
    id: 'klingel', title: 'Klingel aufs Handy', text: 'Nachricht, wenn jemand klingelt, mit Kamerabild falls vorhanden.',
    fields: [
      { key: 'bell', type: 'entity', kind: 'bells', label: 'Klingel', required: true },
      F.phones,
      { key: 'camera', type: 'entity', kind: 'cameras', label: 'Bild von Kamera', required: false },
    ],
    build: v => ({
      triggers: [{ trigger: 'state', entity_id: v.bell, not_from: 'unavailable', not_to: ['unavailable', 'unknown'] }],
      actions: push(v.phones, 'Es klingelt', 'Jemand steht vor der Tür.', v.camera ? { image: `/api/camera_proxy/${v.camera}` } : {}),
    }),
  },
  {
    id: 'bewaesserung', title: 'Garten bewässern', text: 'Zu fester Zeit, ein Ventil nach dem anderen.',
    fields: [
      { key: 'valves', type: 'entities', kind: 'valves', label: 'Ventile', all: true, required: true },
      time('at', 'Start um', '05:30'), num('minutes', 'Dauer je Ventil', 15, 1, 120, 1, 'Minuten'), F.days,
      { key: 'weather', type: 'entity', kind: 'weather', label: 'Bei Regen oder unter 5 °C aussetzen, laut', required: false, first: true },
    ],
    build: (v, m) => ({
      triggers: [{ trigger: 'time', at: `${v.at}:00` }],
      conditions: [
        { condition: 'time', weekday: v.days },
        ...(v.weather ? [
          { condition: 'not', conditions: [{ condition: 'state', entity_id: v.weather, state: ['rainy', 'pouring', 'lightning-rainy', 'snowy', 'snowy-rainy'] }] },
          { condition: 'numeric_state', entity_id: v.weather, attribute: 'temperature', above: 5 },
        ] : []),
      ],
      actions: v.valves.flatMap(id => m.gardena
        // Gardena beendet die Bewässerung selbst, auch wenn die Zentrale zwischendurch ausfällt.
        ? [{ action: 'gardena_smart_system.valve_open', data: { entity_id: [id], duration: v.minutes * 60 }, continue_on_error: true }, { delay: { minutes: v.minutes, seconds: 10 } }]
        : [act('valve.open_valve', [id]), { delay: { minutes: v.minutes } }, act('valve.close_valve', [id])]),
    }),
  },
  {
    id: 'heizung_nacht', title: 'Heizung nachts absenken', text: 'Abends kühler, morgens wieder warm.',
    fields: [F.climates, time('night', 'Absenken um', '22:30'), num('low', 'Nachts', 17, 5, 25, 0.5, '°C'), time('day', 'Aufheizen um', '06:00'), num('high', 'Tagsüber', 21, 5, 28, 0.5, '°C')],
    build: v => ({
      triggers: [{ trigger: 'time', at: `${v.night}:00`, id: 'nacht' }, { trigger: 'time', at: `${v.day}:00`, id: 'tag' }],
      actions: [{ choose: [
        { conditions: [{ condition: 'trigger', id: 'nacht' }], sequence: [act('climate.set_temperature', v.climates, { temperature: v.low })] },
        { conditions: [{ condition: 'trigger', id: 'tag' }], sequence: [act('climate.set_temperature', v.climates, { temperature: v.high })] },
      ] }],
    }),
  },
  {
    id: 'abwesend', title: 'Niemand zu Hause', text: 'Licht aus und Heizung runter, bei der Rückkehr wieder warm.', location: true,
    fields: [optional({ ...F.lights, all: true }), F.climates, num('low', 'Wenn alle weg sind', 17, 5, 25, 0.5, '°C'), num('high', 'Bei Rückkehr', 21, 5, 28, 0.5, '°C')],
    build: v => ({
      triggers: [
        { trigger: 'numeric_state', entity_id: 'zone.home', below: 1, for: { minutes: 10 }, id: 'weg' },
        { trigger: 'numeric_state', entity_id: 'zone.home', above: 0, id: 'da' },
      ],
      actions: [{ choose: [
        { conditions: [{ condition: 'trigger', id: 'weg' }], sequence: [
          ...(has(v.lights) ? [act('light.turn_off', v.lights)] : []),
          act('climate.set_temperature', v.climates, { temperature: v.low }),
        ] },
        { conditions: [{ condition: 'trigger', id: 'da' }], sequence: [act('climate.set_temperature', v.climates, { temperature: v.high })] },
      ] }],
    }),
  },
  {
    id: 'bewegung_abwesend', title: 'Bewegung, wenn niemand da ist', text: 'Nachricht aufs Handy, sobald sich im leeren Haus etwas regt.', location: true,
    fields: [{ ...F.motion, all: true }, F.phones],
    build: v => ({
      triggers: [{ trigger: 'state', entity_id: v.motion, from: 'off', to: 'on' }],
      conditions: [AWAY],
      actions: push(v.phones, 'Bewegung im Haus', '{{ trigger.to_state.name }} meldet Bewegung, obwohl niemand zu Hause ist.', { ttl: 0, priority: 'high' }),
    }),
  },
  {
    id: 'batterie', title: 'Schwache Batterien melden', text: 'Einmal täglich, nur wenn wirklich eine Batterie leer wird.',
    fields: [F.phones, time('at', 'Prüfen um', '10:00'), num('limit', 'Melden unter', 20, 5, 50, 5, '%')],
    build: v => ({
      triggers: [{ trigger: 'time', at: `${v.at}:00` }],
      actions: [
        { variables: { leer: `{% set ns = namespace(l=[]) %}{% for s in states.sensor | selectattr('attributes.device_class', 'eq', 'battery') if s.state | is_number and s.state | float < ${Number(v.limit)} %}{% set ns.l = ns.l + [s.name] %}{% endfor %}{% for s in states.binary_sensor | selectattr('attributes.device_class', 'eq', 'battery') if s.state == 'on' %}{% set ns.l = ns.l + [s.name] %}{% endfor %}{{ ns.l | join(', ') }}` } },
        { condition: 'template', value_template: '{{ leer | length > 0 }}' },
        ...push(v.phones, 'Batterie schwach', 'Bitte wechseln: {{ leer }}'),
      ],
    }),
  },
];

export function toConfig(tpl, alias, values, model) {
  return {
    alias,
    description: 'Erstellt mit der Smart-Home-App. Änderungen am besten dort vornehmen.',
    variables: { smarthome_app: values }, // damit die App die Automatik später wieder bearbeiten kann
    conditions: [], mode: 'single',
    ...tpl.build(values, model),
  };
}

// Kennung: smarthome_<vorlage>__<zeitstempel>
export const newId = tpl => `${PREFIX}${tpl.id}__${Date.now()}`;
export const templateOf = id => TEMPLATES.find(t => String(id || '').startsWith(`${PREFIX}${t.id}__`));
