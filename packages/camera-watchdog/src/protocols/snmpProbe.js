'use strict';

const path = require('node:path');
const { spawnSync } = require('node:child_process');

const WORKER_PATH = path.join(__dirname, 'snmpProbeWorker.js');
const DEFAULT_TIMEOUT_MS = 4500;

function normalizeSnmpProtocol(value, fallback) {
  const normalized = String(value || fallback)
    .trim()
    .toUpperCase();
  return normalized || fallback;
}

function resolveEnvSnmpConfig() {
  const username = process.env.CAMERA_SNMP_USERNAME || '';
  const authPassword = process.env.CAMERA_SNMP_AUTH_PASSWORD || '';
  const privacyPassword = process.env.CAMERA_SNMP_PRIV_PASSWORD || '';

  return {
    username,
    authProtocol: normalizeSnmpProtocol(process.env.CAMERA_SNMP_AUTH_PROTOCOL, 'SHA'),
    authPassword,
    privacyProtocol: normalizeSnmpProtocol(process.env.CAMERA_SNMP_PRIV_PROTOCOL, 'AES'),
    privacyPassword,
    port: Number(process.env.CAMERA_SNMP_PORT || 161),
    trapPort: Number(process.env.CAMERA_SNMP_TRAP_PORT || 162),
    keepAlive: String(process.env.CAMERA_SNMP_KEEP_ALIVE || '').trim().toLowerCase() === 'true',
    listenAddress: process.env.CAMERA_SNMP_LISTEN_ADDRESS || ''
  };
}

function resolveCameraSnmpConfig(camera = {}) {
  const envDefaults = resolveEnvSnmpConfig();
  const cameraConfig = camera.snmp && typeof camera.snmp === 'object' ? camera.snmp : {};

  return {
    username: cameraConfig.username || envDefaults.username,
    authProtocol: normalizeSnmpProtocol(cameraConfig.authProtocol, envDefaults.authProtocol || 'SHA'),
    authPassword: cameraConfig.authPassword || envDefaults.authPassword,
    privacyProtocol: normalizeSnmpProtocol(cameraConfig.privacyProtocol, envDefaults.privacyProtocol || 'AES'),
    privacyPassword: cameraConfig.privacyPassword || envDefaults.privacyPassword,
    port: Number(cameraConfig.port || envDefaults.port || 161),
    trapPort: Number(cameraConfig.trapPort || envDefaults.trapPort || 162),
    keepAlive: Boolean(cameraConfig.keepAlive ?? envDefaults.keepAlive),
    listenAddress: cameraConfig.listenAddress || envDefaults.listenAddress || ''
  };
}

function hasSnmpCredentials(config = {}) {
  return Boolean(config.username && config.authPassword && config.privacyPassword);
}

function runSnmpProbeWorker(payload) {
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64');
  return spawnSync(process.execPath, [WORKER_PATH, encodedPayload], {
    encoding: 'utf8',
    timeout: DEFAULT_TIMEOUT_MS + 1500,
    maxBuffer: 1024 * 1024
  });
}

function parseWorkerResult(result) {
  if (!result || result.error) {
    return {
      ok: false,
      configured: true,
      error: result?.error?.message || 'snmp_worker_error'
    };
  }

  const stdout = String(result.stdout || '').trim();
  if (!stdout) {
    return {
      ok: false,
      configured: true,
      error: 'snmp_worker_empty_stdout'
    };
  }

  try {
    return JSON.parse(stdout);
  } catch {
    return {
      ok: false,
      configured: true,
      error: 'snmp_worker_invalid_json'
    };
  }
}

class SnmpProbe {
  constructor(options = {}) {
    this.workerRunner = options.workerRunner || runSnmpProbeWorker;
  }

  inspect(camera) {
    if (!camera?.capabilities?.supports_snmp) {
      return {
        ok: false,
        configured: false,
        error: 'snmp_not_supported'
      };
    }

    const snmp = resolveCameraSnmpConfig(camera);
    if (!hasSnmpCredentials(snmp)) {
      return {
        ok: false,
        configured: false,
        error: 'snmp_credentials_missing',
        port: snmp.port
      };
    }

    const result = this.workerRunner({
      ip: camera.ip,
      port: snmp.port,
      trapPort: snmp.trapPort,
      username: snmp.username,
      authProtocol: snmp.authProtocol,
      authPassword: snmp.authPassword,
      privacyProtocol: snmp.privacyProtocol,
      privacyPassword: snmp.privacyPassword,
      timeoutMs: DEFAULT_TIMEOUT_MS
    });
    const parsed = parseWorkerResult(result);

    return {
      ...parsed,
      configured: true,
      port: snmp.port
    };
  }

  check(camera) {
    return this.inspect(camera).ok;
  }
}

module.exports = {
  SnmpProbe,
  resolveCameraSnmpConfig,
  hasSnmpCredentials
};
