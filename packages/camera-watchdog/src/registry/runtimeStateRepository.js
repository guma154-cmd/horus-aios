'use strict';

const fs = require('node:fs');
const path = require('node:path');

class RuntimeStateRepository {
  constructor(options = {}) {
    this.filePath = options.filePath || path.resolve(process.cwd(), '.aios/runtime-state.json');
    this.maxTelemetrySamples = Number(options.maxTelemetrySamples || process.env.RUNTIME_MAX_TELEMETRY_SAMPLES || 5000);
    this.maxIncidents = Number(options.maxIncidents || process.env.RUNTIME_MAX_INCIDENTS || 2000);
    this.maxWatchdogActions = Number(options.maxWatchdogActions || process.env.RUNTIME_MAX_WATCHDOG_ACTIONS || 2000);
    this.maxNotifications = Number(options.maxNotifications || process.env.RUNTIME_MAX_NOTIFICATIONS || 2000);
    this.ensureFile();
  }

  ensureFile() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    if (!fs.existsSync(this.filePath)) {
      fs.writeFileSync(
        this.filePath,
        JSON.stringify(
          {
            incidents: [],
            watchdogActions: [],
            notifications: [],
            telemetrySamples: [],
            statusByCameraId: {}
          },
          null,
          2
        ),
        'utf8'
      );
    }
  }

  read() {
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  write(snapshot) {
    const safe = {
      incidents: Array.isArray(snapshot.incidents) ? snapshot.incidents.slice(-this.maxIncidents) : [],
      watchdogActions: Array.isArray(snapshot.watchdogActions)
        ? snapshot.watchdogActions.slice(-this.maxWatchdogActions)
        : [],
      notifications: Array.isArray(snapshot.notifications) ? snapshot.notifications.slice(-this.maxNotifications) : [],
      telemetrySamples: Array.isArray(snapshot.telemetrySamples)
        ? snapshot.telemetrySamples.slice(-this.maxTelemetrySamples)
        : [],
      statusByCameraId:
        snapshot.statusByCameraId && typeof snapshot.statusByCameraId === 'object' ? snapshot.statusByCameraId : {}
    };
    fs.writeFileSync(this.filePath, JSON.stringify(safe, null, 2), 'utf8');
  }
}

module.exports = { RuntimeStateRepository };

