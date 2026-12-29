import test from 'node:test';
import assert from 'node:assert/strict';
import { TEMPLATES, toConfig, newId, templateOf } from '../app/js/automations.js';
import { buildModel, openness } from '../app/js/model.js';

const tpl = id => TEMPLATES.find(t => t.id === id);
const state = (entity_id, s, attributes = {}) => ({ entity_id, state: s, attributes });
const home = (states, extra = {}) => ({
  states: new Map(states.map(s => [s.entity_id, s])), entities: [], devices: [], areas: [], services: {}, ...extra,
});

test('Gardena bekommt die Laufzeit in Sekunden und stoppt selbst', () => {
  const v = { valves: ['valve.a', 'valve.b'], at: '05:30', minutes: 15, days: ['mon'], weather: 'weather.x' };
  const c = toConfig(tpl('bewaesserung'), 'Garten', v, { gardena: true });
  assert.deepEqual(c.actions[0].data, { entity_id: ['valve.a'], duration: 900 });
  assert.equal(c.actions.length, 4);
  assert.equal(c.conditions.length, 3);
});

test('Ventile ohne Laufzeit werden immer wieder geschlossen', () => {
  const v = { valves: ['valve.a'], at: '05:30', minutes: 15, days: ['mon'], weather: '' };
  const c = toConfig(tpl('bewaesserung'), 'Garten', v, { gardena: false });
  assert.deepEqual(c.actions.map(a => a.action || 'warten'), ['valve.open_valve', 'warten', 'valve.close_valve']);
});

test('Rauchalarm: ein ausgefallenes Gerät hält die übrigen Schritte nicht auf', () => {
  const c = toConfig(tpl('rauchalarm'), 'Rauch', { smoke: ['binary_sensor.r'], phones: ['mobile_app_x'], lights: ['light.a'], covers: ['cover.a'] }, {});
  assert.equal(c.actions.length, 3);
  assert.ok(c.actions.every(a => a.continue_on_error));
  assert.equal(c.actions[0].data.data.push.sound.critical, 1);
});

test('Abstand zum Sonnenuntergang', () => {
  const offset = n => tpl('rollladen_abend').build({ covers: [], offset: n }).triggers[0].offset;
  assert.equal(offset(-45), '-00:45:00');
  assert.equal(offset(90), '+01:30:00');
});

test('Kennung führt zurück zur Vorlage', () => {
  for (const t of TEMPLATES) assert.equal(templateOf(newId(t)), t);
  assert.equal(templateOf('fremde_automatik'), undefined);
});

test('Räume: Raum der Entität geht vor Raum des Geräts, Gruppen und Tore zählen nicht', () => {
  const m = buildModel(home([
    state('light.a', 'on'), state('light.b', 'off'), state('light.gruppe', 'on', { is_hue_group: true }),
    state('cover.tor', 'closed', { device_class: 'garage' }),
  ], {
    areas: [{ area_id: 'kueche', name: 'Küche' }, { area_id: 'bad', name: 'Bad' }],
    devices: [{ id: 'd', area_id: 'kueche' }],
    entities: [{ entity_id: 'light.a', device_id: 'd' }, { entity_id: 'light.b', device_id: 'd', area_id: 'bad' }],
  }));
  assert.deepEqual(m.rooms.find(r => r.id === 'kueche').lights.map(l => l.entity_id), ['light.a']);
  assert.deepEqual(m.rooms.find(r => r.id === 'bad').lights.map(l => l.entity_id), ['light.b']);
  assert.equal(m.lights.length, 2);
  assert.equal(m.covers.length, 0);
});

test('Ohne Raumzuordnung bleiben Lampen neben Ventilen sichtbar', () => {
  const m = buildModel(home([state('light.a', 'on'), state('valve.a', 'closed')]));
  assert.equal(m.house.length, 1);
  assert.equal(m.garden.length, 1);
});

test('Schwache Batterien, Prozent und Ja/Nein-Sensoren', () => {
  const m = buildModel(home([
    state('sensor.a', '12', { device_class: 'battery', friendly_name: 'A' }), state('sensor.b', '80', { device_class: 'battery' }),
    state('binary_sensor.c', 'on', { device_class: 'battery', friendly_name: 'C' }), state('sensor.d', 'unavailable', { device_class: 'battery' }),
  ]));
  assert.deepEqual(m.lowBattery.map(b => b.name), ['A', 'C']);
});

test('Öffnung der Rollläden', () => {
  assert.equal(openness([]), null);
  assert.equal(openness([state('cover.a', 'open', { current_position: 40 }), state('cover.b', 'closed')]), 20);
});
