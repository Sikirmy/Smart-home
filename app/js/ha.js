// Verbindung zu Home Assistant: Anmeldung (OAuth), WebSocket und REST.
// Die App liegt auf demselben Server wie Home Assistant, daher ist die Basis immer location.origin.

const BASE = location.origin;
const KEY = 'smarthome.auth';
const CLIENT_ID = BASE + '/';
const REDIRECT = BASE + location.pathname;

export class LoginNeeded extends Error {}

const readAuth = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const writeAuth = a => a ? localStorage.setItem(KEY, JSON.stringify(a)) : localStorage.removeItem(KEY);

export const hasLogin = () => !!readAuth();

export function startLogin() {
  const state = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
  sessionStorage.setItem('smarthome.state', state);
  location.href = `${BASE}/auth/authorize?` + new URLSearchParams({
    response_type: 'code', client_id: CLIENT_ID, redirect_uri: REDIRECT, state,
  });
}

async function tokenRequest(data) {
  const r = await fetch(`${BASE}/auth/token`, { method: 'POST', body: new URLSearchParams({ ...data, client_id: CLIENT_ID }) });
  if (r.status === 400 || r.status === 403) { writeAuth(null); throw new LoginNeeded('Anmeldung abgelaufen'); }
  if (!r.ok) throw new Error(`Home Assistant antwortet mit Fehler ${r.status}`);
  const t = await r.json();
  const auth = {
    access: t.access_token,
    refresh: t.refresh_token ?? readAuth()?.refresh,
    expires: Date.now() + (t.expires_in - 60) * 1000,
  };
  writeAuth(auth);
  return auth;
}

// Nach der Anmeldung kommt der Browser mit ?code=…&state=… zurück.
export async function finishLogin() {
  const q = new URLSearchParams(location.search);
  if (!q.has('code')) return false;
  const expected = sessionStorage.getItem('smarthome.state');
  sessionStorage.removeItem('smarthome.state');
  history.replaceState(null, '', location.pathname);
  if (!expected || q.get('state') !== expected) throw new Error('Die Anmeldung wurde nicht von dieser App gestartet. Bitte noch einmal anmelden.');
  await tokenRequest({ grant_type: 'authorization_code', code: q.get('code') });
  return true;
}

let refreshing;
async function accessToken() {
  const a = readAuth();
  if (!a) throw new LoginNeeded('Nicht angemeldet');
  if (Date.now() < a.expires) return a.access;
  refreshing ??= tokenRequest({ grant_type: 'refresh_token', refresh_token: a.refresh }).finally(() => { refreshing = null; });
  return (await refreshing).access;
}

export class HomeAssistant extends EventTarget {
  demo = false;
  online = false;
  states = new Map();
  entities = []; devices = []; areas = [];
  services = {};
  user = null;
  #ws; #id = 0; #pending = new Map(); #retry = 0; #timer; #closed = false;

  async connect() {
    const token = await accessToken();
    await new Promise((resolve, reject) => {
      const ws = this.#ws = new WebSocket(BASE.replace(/^http/, 'ws') + '/api/websocket');
      ws.onmessage = e => {
        const m = JSON.parse(e.data);
        for (const x of Array.isArray(m) ? m : [m]) this.#receive(x, token, resolve, reject);
      };
      ws.onclose = () => { reject(new Error('Home Assistant ist nicht erreichbar')); this.#lost(ws); };
    });
    await this.#load();
    this.#retry = 0;
    this.online = true;
    this.#changed();
  }

  #receive(m, token, resolve, reject) {
    if (m.type === 'auth_required') this.#ws.send(JSON.stringify({ type: 'auth', access_token: token }));
    else if (m.type === 'auth_ok') resolve();
    else if (m.type === 'auth_invalid') { writeAuth(null); reject(new LoginNeeded('Anmeldung ungültig')); }
    else if (m.type === 'event') this.#event(m.event);
    else if (m.type === 'result' || m.type === 'pong') {
      const p = this.#pending.get(m.id);
      this.#pending.delete(m.id);
      if (!p) return;
      clearTimeout(p.timer);
      if (m.type === 'pong' || m.success) p.resolve(m.result);
      else p.reject(new Error(m.error?.message || 'Unbekannter Fehler'));
    }
  }

  #event(ev) {
    if (ev.event_type === 'state_changed') {
      const { entity_id, new_state } = ev.data;
      if (new_state) this.states.set(entity_id, new_state); else this.states.delete(entity_id);
      this.#changed();
    } else if (/registry_updated$/.test(ev.event_type) || ev.event_type === 'service_registered') {
      clearTimeout(this.#timer);
      this.#timer = setTimeout(() => this.#registries().then(() => this.#changed()).catch(() => {}), 800);
    }
  }

  async #load() {
    // Erst abonnieren, dann den Bestand holen: so geht keine Änderung verloren.
    const subscribe = event_type => this.send({ type: 'subscribe_events', event_type });
    await subscribe('state_changed');
    // Normale Benutzer dürfen diese Ereignisse evtl. nicht abonnieren. Dann genügt der Stand beim Start.
    for (const e of ['area_registry_updated', 'device_registry_updated', 'entity_registry_updated', 'service_registered']) subscribe(e).catch(() => {});
    const [states, user] = await Promise.all([this.send({ type: 'get_states' }), this.send({ type: 'auth/current_user' }), this.#registries()]);
    this.states = new Map(states.map(s => [s.entity_id, s]));
    this.user = user;
  }

  async #registries() {
    [this.areas, this.devices, this.entities, this.services] = await Promise.all([
      this.send({ type: 'config/area_registry/list' }),
      this.send({ type: 'config/device_registry/list' }),
      this.send({ type: 'config/entity_registry/list' }),
      this.send({ type: 'get_services' }),
    ]);
  }

  #lost(ws) {
    if (ws !== this.#ws) return;
    for (const p of this.#pending.values()) { clearTimeout(p.timer); p.reject(new Error('Verbindung unterbrochen')); }
    this.#pending.clear();
    if (this.#closed || (!this.online && !this.#retry)) return; // Der erste Versuch meldet seinen Fehler selbst.
    this.online = false;
    this.#changed();
    this.#reconnect(Math.min(30000, 1000 * 2 ** this.#retry++));
  }

  #reconnect(ms) {
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => this.connect().catch(e => {
      if (e instanceof LoginNeeded) this.dispatchEvent(new Event('login'));
      else if (this.#ws.readyState <= 1) this.#ws.close();
      else if (!this.online) this.#reconnect(Math.min(30000, 1000 * 2 ** this.#retry++));
    }), ms);
  }

  // Handys legen die Verbindung im Hintergrund still. Beim Zurückkehren sofort prüfen.
  async wake() {
    if (!this.online) { this.#retry = Math.max(1, this.#retry); return this.#reconnect(0); }
    try { await this.send({ type: 'ping' }, 4000); } catch { this.#ws.close(); this.#lost(this.#ws); }
  }

  send(msg, timeout = 15000) {
    return new Promise((resolve, reject) => {
      if (this.#ws?.readyState !== 1) return reject(new Error('Keine Verbindung zu Home Assistant'));
      const id = ++this.#id;
      const timer = setTimeout(() => { this.#pending.delete(id); reject(new Error('Keine Antwort von Home Assistant')); }, timeout);
      this.#pending.set(id, { resolve, reject, timer });
      this.#ws.send(JSON.stringify({ ...msg, id }));
    });
  }

  call(domain, service, data = {}, entity_id) {
    return this.send({ type: 'call_service', domain, service, service_data: data, ...(entity_id && { target: { entity_id } }) }, 30000);
  }

  async api(method, path, body) {
    const r = await fetch(`${BASE}/api/${path}`, {
      method,
      headers: { Authorization: `Bearer ${await accessToken()}`, ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });
    const out = await r.json().catch(() => ({}));
    if (r.status === 401 || r.status === 403) throw new Error('Dafür brauchst du ein Administrator-Konto in Home Assistant.');
    if (!r.ok) throw new Error(typeof out.message === 'string' ? out.message : out.message?.message || `Fehler ${r.status}`);
    return out;
  }

  getAutomation(id) { return this.api('GET', `config/automation/config/${encodeURIComponent(id)}`); }
  saveAutomation(id, config) { return this.api('POST', `config/automation/config/${encodeURIComponent(id)}`, config); }
  deleteAutomation(id) { return this.api('DELETE', `config/automation/config/${encodeURIComponent(id)}`); }

  cameraUrl(id, live) {
    const token = this.states.get(id)?.attributes.access_token;
    if (!token) return '';
    return `${BASE}/api/${live ? 'camera_proxy_stream' : 'camera_proxy'}/${id}?token=${token}` + (live ? '' : `&t=${Math.floor(Date.now() / 20000)}`);
  }

  async logout() {
    const a = readAuth();
    this.#closed = true;
    this.#ws?.close();
    if (a) await fetch(`${BASE}/auth/revoke`, { method: 'POST', body: new URLSearchParams({ token: a.refresh }) }).catch(() => {});
    writeAuth(null);
  }

  #changed() { this.dispatchEvent(new Event('change')); }
}
