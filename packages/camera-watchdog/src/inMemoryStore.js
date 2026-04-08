'use strict';

class InMemoryStore {
  constructor() {
    this.incidents = [];
    this.watchdogActions = [];
    this.notifications = [];
    this.telemetrySamples = [];
    this.auditEvents = [];
    this.statusByCameraId = new Map();
  }

  getStatus(cameraId) {
    return this.statusByCameraId.get(cameraId) || null;
  }

  saveStatus(cameraId, status) {
    this.statusByCameraId.set(cameraId, { ...status });
  }

  saveIncident(incident) {
    this.incidents.push({ ...incident });
  }

  saveWatchdogAction(action) {
    this.watchdogActions.push({ ...action });
  }

  saveNotification(notification) {
    this.notifications.push({ ...notification });
  }

  saveTelemetrySample(sample) {
    this.telemetrySamples.push({ ...sample });
  }

  saveAuditEvent(event) {
    this.auditEvents.push({ ...event });
  }

  listRecentAuditEvents(limit = 50) {
    return this.auditEvents.slice(-Math.max(limit, 1)).reverse();
  }

  getLatestTelemetryByCameraId(cameraId) {
    for (let i = this.telemetrySamples.length - 1; i >= 0; i -= 1) {
      const sample = this.telemetrySamples[i];
      if (sample.cameraId === cameraId) return sample;
    }
    return null;
  }

  exportState() {
    return {
      incidents: [...this.incidents],
      watchdogActions: [...this.watchdogActions],
      notifications: [...this.notifications],
      telemetrySamples: [...this.telemetrySamples],
      statusByCameraId: Object.fromEntries(this.statusByCameraId.entries())
    };
  }

  importState(snapshot = {}) {
    this.incidents = Array.isArray(snapshot.incidents) ? [...snapshot.incidents] : [];
    this.watchdogActions = Array.isArray(snapshot.watchdogActions) ? [...snapshot.watchdogActions] : [];
    this.notifications = Array.isArray(snapshot.notifications) ? [...snapshot.notifications] : [];
    this.telemetrySamples = Array.isArray(snapshot.telemetrySamples) ? [...snapshot.telemetrySamples] : [];
    const statuses = snapshot.statusByCameraId && typeof snapshot.statusByCameraId === 'object' ? snapshot.statusByCameraId : {};
    this.statusByCameraId = new Map(Object.entries(statuses));
  }
}

module.exports = { InMemoryStore };
