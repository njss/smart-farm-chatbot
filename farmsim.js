/* Shared browser simulator for the Smart Farm kit (same file in smart-farm-twin and smart-farm-chatbot).

   Problem it solves: when no simulator.py or ESP32 kit is publishing for a farm, each app used to
   invent its own demo data, so the twin and the chatbot showed different farms.

   How it works: every open app (twin or chatbot) watches the farm's telemetry topic. If no live
   reading arrives for a few seconds, ONE browser takes over as the farm simulator and publishes
   retained telemetry to the broker, exactly like simulator.py would. Every other app (and every
   other device) then shows that same data. Pump and scenario commands from any app reach it via
   the normal cmd/pump and cmd/scenario topics.
   - A real simulator or kit always wins: the browser simulator stops as soon as one is heard.
   - If two browsers start at the same moment, the one with the lower id keeps running.
   - With no broker connection at all, it still runs locally so the app can be demonstrated offline. */
(function () {
  const PARAMS = {   // base temp, temp swing, humidity change, rain mm/h, typical soil moisture (same as simulator.py)
    normal: [17, 10, 0, 0, 32], drought: [24, 12, -30, 0, 11], heatwave: [30, 10, -35, 0, 15], heavy_rain: [16, 4, 15, 15, 52] };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const SOURCE = "browser-sim";

  class FarmSim {
    /** opts: app ("twin" | "chat"), onStatus(state): "live" (real simulator/kit), "shared" (another browser
        simulates), "host" (this browser simulates and publishes), "local" (no broker, this browser only) */
    constructor(opts = {}) {
      this.app = opts.app || "app";
      this.id = this.app + "-" + Math.random().toString(16).slice(2, 10);
      this.onStatus = opts.onStatus || (() => {});
      this.client = null; this.topic = null; this.onReading = () => {};
      this.reset();
      setInterval(() => this.tick(), 1000);
    }

    reset() {
      this.hosting = false;
      this.status = null;
      this.lastLive = 0;
      this.startedAt = Date.now();
      this.grace = 5000 + Math.random() * 3000;   // jitter so two browsers rarely start together
      this.state = { m: 30, t: 20, h: 70, pump: false, scenario: "normal", hours: 9, at: Date.now() };
      this.lastPublish = 0;
    }

    /** Attach to an MQTT.js client for one farm. topic(suffix) builds ecocomp/smartfarm/<farm>/<suffix>. */
    attach(client, topic, onReading) {
      this.client = client; this.topic = topic; this.onReading = onReading;
      this.reset();
      client.subscribe([topic("telemetry"), topic("cmd/pump"), topic("cmd/scenario")]);
    }

    /** Local-only mode (no broker): simulate in this browser only. */
    local(onReading) { this.client = null; this.topic = null; this.onReading = onReading; this.reset(); this.hosting = true; }

    /** Pass every MQTT message here. Returns true if it was telemetry the app should show. */
    handle(t, buf, packet) {
      let msg; try { msg = JSON.parse(buf.toString()); } catch { return false; }
      if (t.endsWith("/cmd/pump")) { if (this.hosting && msg.state) { this.state.pump = msg.state === "on"; this.publish(); } return false; }
      if (t.endsWith("/cmd/scenario")) { if (this.hosting && PARAMS[msg.scenario]) { this.state.scenario = msg.scenario; this.publish(); } return false; }
      if (!t.endsWith("/telemetry")) return false;
      if (msg.sim_host === this.id) return false;            // my own echo: already shown
      const retained = !!(packet && packet.retain);          // a retained reading may be old: show it, but it is not "live"
      if (this.hosting && this.client) {
        if (retained) return false;
        // A real simulator/kit always wins; between two browsers the lower id wins.
        if (msg.source === SOURCE && (msg.sim_host || "") > this.id) return false;
        this.hosting = false;
      }
      this.seed(msg);
      if (!retained) {
        this.lastLive = Date.now();
        const status = msg.source === SOURCE ? "shared" : "live";
        if (status !== this.status) { this.status = status; this.onStatus(status); }
      }
      return true;
    }

    /** Continue from the latest reading so a hand-over between browsers does not jump. */
    seed(r) {
      const s = this.state;
      if (typeof r.soil_moisture === "number") s.m = r.soil_moisture;
      if (typeof r.air_temperature === "number") s.t = r.air_temperature;
      if (typeof r.air_humidity === "number") s.h = r.air_humidity;
      if (r.pump) s.pump = r.pump === "on";
      if (PARAMS[r.scenario]) s.scenario = r.scenario;
      if (/^\d\d:\d\d$/.test(r.sim_time || "")) { const [hh, mm] = r.sim_time.split(":").map(Number); s.hours = hh + mm / 60; s.at = Date.now(); }
    }

    tick() {
      if (this.client && !this.hosting) {
        const quietFor = Date.now() - Math.max(this.lastLive, this.startedAt);
        if (quietFor < (this.lastLive ? 12000 : this.grace)) return;
        this.hosting = true;
      }
      if (!this.hosting) return;
      const status = !this.client ? "local" : this.client.connected ? "host" : "local";
      if (status !== this.status) { this.status = status; this.onStatus(status); }
      this.step();
      if (!this.client || Date.now() - this.lastPublish >= 2000) this.publish();
    }

    step() {
      const s = this.state, now = Date.now();
      s.hours = (s.hours + (now - s.at) / 1000 / 12) % 24; s.at = now;   // 12 real seconds = 1 farm hour
      const sun = Math.max(0, Math.sin(Math.PI * (s.hours - 6) / 12));
      const [bt, sw, hum, rainMm, soil] = PARAMS[s.scenario] || PARAMS.normal;
      const k = 0.25;
      s.m = clamp(s.pump ? s.m + 2 : s.m + (soil - s.m) * k, 8, 55);
      s.t += (bt + sw * sun - s.t) * k;
      s.h += ((rainMm ? 95 : clamp(88 - 45 * sun + hum, 12, 98)) - s.h) * k;
      s.rain = rainMm; s.sun = sun;
    }

    reading() {
      const s = this.state, h = Math.floor(s.hours), mi = Math.floor((s.hours % 1) * 60);
      return { farm_id: "local", ts: new Date().toISOString(),
        soil_moisture: +s.m.toFixed(1), soil_temperature: +(s.t - 2).toFixed(1), air_temperature: +s.t.toFixed(1),
        air_humidity: +s.h.toFixed(1), light: Math.round(((s.rain ? 20000 : 95000)) * (s.sun ?? 0.5)),
        rainfall: s.rain ?? 0, pump: s.pump ? "on" : "off", scenario: s.scenario,
        sim_time: `${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}`, source: SOURCE, sim_host: this.id };
    }

    publish() {
      if (this.state.sun === undefined) this.step();
      const r = this.reading();
      if (this.topic) r.farm_id = this.topic("").split("/").slice(-2, -1)[0];
      this.lastPublish = Date.now();
      this.onReading(r);
      if (this.client && this.client.connected) this.client.publish(this.topic("telemetry"), JSON.stringify(r), { retain: true, qos: 0 });
    }

    /** For local-only mode: apply a button press directly. */
    command(kind, value) {
      if (kind === "pump") this.state.pump = value === "on";
      if (kind === "scenario" && PARAMS[value]) this.state.scenario = value;
      this.publish();
    }
  }

  window.FarmSim = FarmSim;
})();
