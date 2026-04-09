'use strict';

const fs = require('node:fs');
const path = require('node:path');

function defaultCameras() {
  return [
    {
      id: 'cam-01',
      name: 'Pátio Leste 01',
      ip: '10.11.4.21',
      maintenanceMode: false,
      rtspPort: 554,
      onvifPorts: [80, 8899],
      capabilities: { supports_cgi: true, supports_rtsp_main: true, supports_onvif: true, supports_snmp: true },
      watchdog: { enabled: true, mode: 'auto_recovery', confirmFailures: 2, cooldownMs: 180000, maxAutoReboots: 2 },
      recovery: { cgiRebootEndpoint: '/cgi-bin/magicBox.cgi?action=reboot' }
    },
    {
      id: 'cam-02',
      name: 'Portão Norte 02',
      ip: '10.11.4.27',
      maintenanceMode: false,
      rtspPort: 554,
      onvifPorts: [80, 8899],
      capabilities: { supports_cgi: true, supports_rtsp_main: true, supports_onvif: true, supports_snmp: true },
      watchdog: { enabled: true, mode: 'auto_recovery', confirmFailures: 2, cooldownMs: 180000, maxAutoReboots: 2 },
      recovery: { cgiRebootEndpoint: '/cgi-bin/magicBox.cgi?action=reboot' }
    },
    {
      id: 'cam-03',
      name: 'Corredor A 04',
      ip: '10.11.5.09',
      maintenanceMode: false,
      rtspPort: 554,
      onvifPorts: [80, 8899],
      capabilities: { supports_cgi: true, supports_rtsp_main: true, supports_onvif: true, supports_snmp: true },
      watchdog: { enabled: true, mode: 'auto_recovery', confirmFailures: 2, cooldownMs: 180000, maxAutoReboots: 2 },
      recovery: { cgiRebootEndpoint: '/cgi-bin/magicBox.cgi?action=reboot' }
    },
    {
      id: 'cam-04',
      name: 'Perímetro Sul 03',
      ip: '10.11.7.12',
      maintenanceMode: false,
      rtspPort: 554,
      onvifPorts: [80, 8899],
      capabilities: { supports_cgi: true, supports_rtsp_main: true, supports_onvif: true, supports_snmp: false },
      watchdog: { enabled: true, mode: 'auto_recovery', confirmFailures: 2, cooldownMs: 180000, maxAutoReboots: 2 },
      recovery: { cgiRebootEndpoint: '/cgi-bin/magicBox.cgi?action=reboot' }
    }
  ];
}

function normalizeCameraIdPart(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildCameraId(camera) {
  const ipSlug = normalizeCameraIdPart(camera.ip);
  const nameSlug = normalizeCameraIdPart(camera.name);
  const base = ipSlug || nameSlug || `camera-${Date.now()}`;
  return base.startsWith('cam-') ? base : `cam-${base}`;
}

class CameraRegistry {
  constructor(baseDir = process.cwd()) {
    this.filePath = path.join(baseDir, '.aios', 'camera-registry.json');
    this.ensureFile();
  }

  ensureFile() {
    const dir = path.dirname(this.filePath);
    fs.mkdirSync(dir, { recursive: true });
    if (!fs.existsSync(this.filePath)) {
      fs.writeFileSync(this.filePath, JSON.stringify({ cameras: defaultCameras() }, null, 2), 'utf-8');
    }
  }

  readAll() {
    this.ensureFile();
    const raw = fs.readFileSync(this.filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    return parsed.cameras || [];
  }

  writeAll(cameras) {
    fs.writeFileSync(this.filePath, JSON.stringify({ cameras }, null, 2), 'utf-8');
  }

  list() {
    return this.readAll();
  }

  findById(id) {
    return this.readAll().find((camera) => camera.id === id) || null;
  }

  upsert(camera) {
    const all = this.readAll();
    const nextCamera = camera.id ? camera : { ...camera, id: buildCameraId(camera) };
    const index = all.findIndex((item) => item.id === nextCamera.id);
    if (index >= 0) all[index] = { ...all[index], ...nextCamera };
    else all.push(nextCamera);
    this.writeAll(all);
    return index >= 0 ? all[index] : nextCamera;
  }

  deleteById(id) {
    const all = this.readAll();
    const next = all.filter((camera) => camera.id !== id);
    if (next.length === all.length) return false;
    this.writeAll(next);
    return true;
  }

  setMaintenance(id, enabled) {
    const all = this.readAll();
    const index = all.findIndex((camera) => camera.id === id);
    if (index < 0) return null;
    all[index] = { ...all[index], maintenanceMode: Boolean(enabled) };
    this.writeAll(all);
    return all[index];
  }
}

module.exports = { CameraRegistry };
