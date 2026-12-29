// Ein erfundenes Haus zum Ausprobieren. Verhält sich nach außen wie HomeAssistant in ha.js.

const AREAS = ['Wohnzimmer', 'Küche', 'Schlafzimmer', 'Kinderzimmer', 'Bad', 'Büro', 'Flur', 'Garten', 'Haustür'];
const slug = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '_');

// [Entität, Name, Raum, Hersteller, Modell, Zustand, Attribute, Batterie]
const COLOR = { supported_color_modes: ['color_temp', 'hs'], brightness: 180, color_mode: 'color_temp', color_temp_kelvin: 2700 };
const DIM = { supported_color_modes: ['brightness'], brightness: 140, color_mode: 'brightness' };
const HUE = 'Signify Netherlands B.V.', TP = 'TP-Link';
const cover = p => [p ? 'open' : 'closed', { device_class: 'shutter', current_position: p, supported_features: 15 }];
const heat = (is, to) => ['heat', { current_temperature: is, temperature: to, min_temp: 5, max_temp: 30, target_temp_step: 0.5, supported_features: 1, hvac_modes: ['heat', 'off'] }];
const DEVICES = [
  ['light.wohnzimmer_decke', 'Deckenlampe', 'Wohnzimmer', HUE, 'Hue White and Color Ambiance', 'on', COLOR],
  ['light.wohnzimmer_steh', 'Stehlampe', 'Wohnzimmer', HUE, 'Hue White and Color Ambiance', 'on', { ...COLOR, brightness: 90 }],
  ['cover.wohnzimmer', 'Rollladen Terrasse', 'Wohnzimmer', 'Shelly', 'Shelly Plus 2PM', ...cover(70)],
  ['climate.wohnzimmer', 'Thermostat', 'Wohnzimmer', TP, 'KE100', ...heat(20.6, 21), 82],
  ['light.kueche', 'Küchenlampe', 'Küche', HUE, 'Hue White', 'on', { ...DIM, brightness: 230 }],
  ['cover.kueche', 'Rollladen', 'Küche', 'Shelly', 'Shelly Plus 2PM', ...cover(100)],
  ['light.schlafzimmer', 'Nachttischlampe', 'Schlafzimmer', HUE, 'Hue White Ambiance', 'off', { supported_color_modes: ['color_temp'] }],
  ['cover.schlafzimmer', 'Rollladen', 'Schlafzimmer', 'Shelly', 'Shelly Plus 2PM', ...cover(0)],
  ['climate.schlafzimmer', 'Thermostat', 'Schlafzimmer', TP, 'KE100', ...heat(18.2, 18), 14],
  ['light.kinderzimmer', 'Deckenlampe', 'Kinderzimmer', HUE, 'Hue White and Color Ambiance', 'off', { supported_color_modes: ['color_temp', 'hs'] }],
  ['cover.kinderzimmer', 'Rollladen', 'Kinderzimmer', 'Shelly', 'Shelly Plus 2PM', ...cover(40)],
  ['climate.kinderzimmer', 'Thermostat', 'Kinderzimmer', TP, 'KE100', ...heat(20.1, 20.5), 67],
  ['light.bad', 'Spiegellampe', 'Bad', HUE, 'Hue White', 'off', DIM],
  ['climate.bad', 'Thermostat', 'Bad', TP, 'KE100', ...heat(22.4, 22), 91],
  ['light.buero', 'Schreibtischlampe', 'Büro', HUE, 'Hue White', 'unavailable', {}],
  ['cover.buero', 'Rollladen', 'Büro', 'Shelly', 'Shelly Plus 2PM', ...cover(100)],
  ['light.flur', 'Flurlampe', 'Flur', HUE, 'Hue White', 'off', DIM],
  ['binary_sensor.flur_bewegung', 'Bewegungsmelder Flur', 'Flur', HUE, 'Hue Motion Sensor', 'off', { device_class: 'motion' }, 76],
  ['binary_sensor.garten_bewegung', 'Bewegungsmelder Garten', 'Garten', HUE, 'Hue Outdoor Motion Sensor', 'off', { device_class: 'motion' }, 58],
  ['binary_sensor.flur_rauch', 'Rauchmelder Flur', 'Flur', 'X-Sense', 'XS01-M', 'off', { device_class: 'smoke' }, 95],
  ['binary_sensor.schlafzimmer_rauch', 'Rauchmelder Schlafzimmer', 'Schlafzimmer', 'X-Sense', 'XS01-M', 'off', { device_class: 'smoke' }, 88],
  ['binary_sensor.kinderzimmer_rauch', 'Rauchmelder Kinderzimmer', 'Kinderzimmer', 'X-Sense', 'XS01-M', 'off', { device_class: 'smoke' }, 90],
  ['camera.garten', 'Kamera Garten', 'Garten', TP, 'Tapo C320WS', 'idle', { scene: 'garten' }],
  ['camera.haustuer', 'Klingelkamera', 'Haustür', TP, 'Tapo Klingel', 'idle', { scene: 'tuer' }],
  ['event.haustuer_klingel', 'Klingel', 'Haustür', TP, 'Tapo Klingel', new Date(Date.now() - 5400e3).toISOString(), { device_class: 'doorbell' }],
  ['valve.rasen', 'Rasen', 'Garten', 'GARDENA', 'smart Irrigation Control', 'closed', {}],
  ['valve.hecke', 'Hecke', 'Garten', 'GARDENA', 'smart Irrigation Control', 'closed', {}],
  ['valve.beet', 'Hochbeet', 'Garten', 'GARDENA', 'smart Water Control', 'closed', {}, 71],
];

const SCENES = {
  garten: '<path fill="#a9c8d6" d="M0 0h320v110H0z"/><path fill="#7f9f63" d="M0 96q60-34 130-10t190-12v106H0z"/><path fill="#5d7f48" d="M0 130q90-26 170-6t150-10v66H0z"/><path fill="#6b4a35" d="M242 70h10v52h-10z"/><circle cx="247" cy="58" r="30" fill="#48683a"/><circle cx="262" cy="46" r="18" fill="#577a45"/><path fill="#c9b79c" d="M40 104h64v34H40z"/><path fill="#8c4a37" d="m32 106 40-30 40 30z"/><path fill="#5b3a2a" d="M64 114h16v24H64z"/>',
  tuer: '<path fill="#c9bba8" d="M0 0h320v180H0z"/><path fill="#8f9aa0" d="M0 134h320v46H0z"/><path fill="#6f7a80" d="m110 134-40 46h180l-40-46z"/><path fill="#7a4a35" d="M118 22h84v112h-84z"/><path fill="#94604a" d="M128 32h64v40h-64zM128 82h64v42h-64z"/><circle cx="194" cy="82" r="4" fill="#e8c268"/><path fill="#5d7f48" d="M36 92q22-46 44 0z"/><path fill="#a8553c" d="M40 92h36l-6 42H46z"/>',
};

export class DemoHome extends EventTarget {
  demo = true; online = true;
  user = { name: 'Demo', is_admin: true };
  states = new Map(); entities = []; devices = []; areas = [];
  services = {
    notify: { mobile_app_handy_eins: {}, mobile_app_handy_zwei: {} },
    gardena_smart_system: { valve_open: {}, valve_close: {} },
  };
  #saved = new Map(); #timers = new Map();

  async connect() {
    this.areas = AREAS.map(name => ({ area_id: slug(name), name }));
    const shared = new Map();
    for (const [id, name, room, manufacturer, model, state, attributes, battery] of DEVICES) {
      const key = /klingel/i.test(model) || /Irrigation/.test(model) ? model : id;
      if (!shared.has(key)) {
        shared.set(key, true);
        this.devices.push({ id: key, name: key === model ? (/Klingel/.test(model) ? 'Funkklingel Haustür' : 'Bewässerung') : /^(Rauch|Beweg|Kamera)/.test(name) ? name : `${name} ${room}`, manufacturer, model, area_id: slug(room) });
      }
      this.entities.push({ entity_id: id, device_id: key, area_id: null });
      this.#set(id, state, { ...attributes, friendly_name: name });
      if (battery) {
        const b = `sensor.${id.split('.')[1]}_batterie`;
        this.entities.push({ entity_id: b, device_id: key, entity_category: 'diagnostic' });
        this.#set(b, String(battery), { device_class: 'battery', friendly_name: `${name} Batterie` });
      }
    }
    const h = new Date().getHours();
    this.#set('sun.sun', h >= 8 && h < 17 ? 'above_horizon' : 'below_horizon', {});
    this.#set('weather.zuhause', 'cloudy', { friendly_name: 'Wetter zu Hause', temperature: 9 });
    await this.saveAutomation('smarthome_rollladen_abend__1', {
      alias: 'Rollläden abends schließen',
      variables: { smarthome_app: { covers: DEVICES.map(d => d[0]).filter(d => d.startsWith('cover.')), offset: 15 } },
    });
    setInterval(() => this.#motion(), 25000);
  }

  #set(id, state, attributes) {
    const old = this.states.get(id);
    this.states.set(id, {
      entity_id: id, state, attributes: attributes ? { ...old?.attributes, ...attributes } : old?.attributes ?? {},
      last_changed: old?.state === state ? old.last_changed : new Date().toISOString(),
    });
    clearTimeout(this.tick);
    this.tick = setTimeout(() => this.dispatchEvent(new Event('change')), 0);
  }

  #motion() {
    this.#set('binary_sensor.flur_bewegung', 'on');
    setTimeout(() => this.#set('binary_sensor.flur_bewegung', 'off'), 6000);
  }

  #drive(id, target) {
    clearInterval(this.#timers.get(id));
    this.#timers.set(id, setInterval(() => {
      const p = this.states.get(id).attributes.current_position;
      if (p === target) { clearInterval(this.#timers.get(id)); return this.#set(id, p ? 'open' : 'closed'); }
      const next = p + Math.sign(target - p) * Math.min(5, Math.abs(target - p));
      this.#set(id, target > p ? 'opening' : 'closing', { current_position: next });
    }, 120));
  }

  async call(domain, service, data = {}, target) {
    const ids = [target ?? data.entity_id ?? []].flat();
    for (const id of ids) {
      if (this.states.get(id)?.state === 'unavailable') continue;
      if (domain === 'light') {
        if (service === 'turn_off') this.#set(id, 'off');
        else this.#set(id, 'on', {
          brightness: data.brightness_pct ? Math.round(data.brightness_pct * 2.55) : this.states.get(id).attributes.brightness ?? 200,
          ...(data.color_temp_kelvin && { color_temp_kelvin: data.color_temp_kelvin, color_mode: 'color_temp', rgb_color: null }),
          ...(data.rgb_color && { rgb_color: data.rgb_color, color_mode: 'hs', color_temp_kelvin: null }),
        });
      } else if (service === 'open_cover') this.#drive(id, 100);
      else if (service === 'close_cover') this.#drive(id, 0);
      else if (service === 'set_cover_position') this.#drive(id, data.position);
      else if (service === 'stop_cover') { clearInterval(this.#timers.get(id)); this.#set(id, this.states.get(id).attributes.current_position ? 'open' : 'closed'); }
      else if (service === 'set_temperature') this.#set(id, 'heat', { temperature: data.temperature });
      else if (service === 'set_hvac_mode') this.#set(id, data.hvac_mode);
      else if (service === 'valve_open') { this.#set(id, 'open'); this.#timers.set(id, setTimeout(() => this.#set(id, 'closed'), data.duration * 1000)); }
      else if (service === 'valve_close' || service === 'close_valve') { clearTimeout(this.#timers.get(id)); this.#set(id, 'closed'); }
      else if (domain === 'automation') this.#set(id, service === 'turn_on' ? 'on' : 'off');
    }
  }

  async getAutomation(id) { return this.#saved.get(id); }
  async saveAutomation(id, config) { this.#saved.set(id, config); this.#set(`automation.${id}`, 'on', { id, friendly_name: config.alias }); }
  async deleteAutomation(id) { this.#saved.delete(id); this.states.delete(`automation.${id}`); this.dispatchEvent(new Event('change')); }

  cameraUrl(id) {
    const s = SCENES[this.states.get(id)?.attributes.scene];
    return s ? 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">${s}</svg>`) : '';
  }
  testAlarm() {
    this.#set('binary_sensor.flur_rauch', 'on');
    setTimeout(() => this.#set('binary_sensor.flur_rauch', 'off'), 20000);
  }
  async wake() {}
  async logout() {}
}
