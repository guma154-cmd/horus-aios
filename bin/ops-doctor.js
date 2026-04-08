#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
  parsePorts,
  runStreamDiagnostics
} = require('../packages/camera-watchdog/src/diagnostics/streamDiagnostics');

function loadDotEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
}

async function requestJson(url, options = {}, timeoutMs = 7000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    let payload = {};
    try {
      payload = await response.json();
    } catch {
      payload = {};
    }
    return { ok: response.ok, status: response.status, payload };
  } catch (error) {
    return { ok: false, status: 0, payload: { error: error.message } };
  } finally {
    clearTimeout(timer);
  }
}

function resultLine(ok, label, detail) {
  return `${ok ? 'PASS' : 'FAIL'} | ${label} | ${detail}`;
}

function validateJsonFile(filePath, requiredShape = null) {
  if (!fs.existsSync(filePath)) {
    return { ok: false, reason: 'missing_file' };
  }

  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (requiredShape && parsed && typeof parsed === 'object') {
      for (const [key, type] of Object.entries(requiredShape)) {
        if (type === 'array' && !Array.isArray(parsed[key])) {
          return { ok: false, reason: `invalid_${key}` };
        }
        if (type === 'object' && (!parsed[key] || typeof parsed[key] !== 'object' || Array.isArray(parsed[key]))) {
          return { ok: false, reason: `invalid_${key}` };
        }
      }
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: error.message };
  }
}

async function main(options = {}) {
  const root = path.resolve(process.env.AIOS_DOCTOR_ROOT || path.resolve(__dirname, '..'));
  loadDotEnv(path.join(root, '.env'));

  const port = Number(process.env.DASHBOARD_PORT || 4174);
  const baseUrl = `http://127.0.0.1:${port}`;
  const token = process.env.OPS_API_TOKEN || '';
  const headers = token ? { 'x-ops-token': token, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' };

  const checks = [];

  const health = await requestJson(`${baseUrl}/api/health`);
  checks.push(resultLine(health.ok && health.payload.status === 'ok', 'health', `status=${health.status}`));

  const dashboard = await requestJson(`${baseUrl}/api/dashboard?skip_cycle=1`);
  checks.push(resultLine(dashboard.ok && Array.isArray(dashboard.payload.cameras), 'dashboard', `status=${dashboard.status}`));

  const observability = await requestJson(`${baseUrl}/api/observability?skip_cycle=1`);
  checks.push(resultLine(observability.ok && observability.payload.runtime, 'observability', `status=${observability.status}`));

  const audit = await requestJson(`${baseUrl}/api/audit/events?limit=5`);
  checks.push(resultLine(audit.ok && Array.isArray(audit.payload.events), 'audit-events', `status=${audit.status}`));

  const backup = await requestJson(`${baseUrl}/api/ops/backup`, {
    headers: token ? { 'x-ops-token': token } : {}
  });
  checks.push(resultLine(backup.ok && Array.isArray(backup.payload.cameras), 'ops-backup', `status=${backup.status}`));

  const restore = backup.ok
    ? await requestJson(`${baseUrl}/api/ops/restore`, {
        method: 'POST',
        headers,
        body: JSON.stringify(backup.payload)
      })
    : { ok: false, status: 0, payload: { error: 'backup_check_failed' } };
  checks.push(resultLine(restore.ok && restore.payload.success, 'ops-restore', `status=${restore.status}`));

  const telegram = await requestJson(`${baseUrl}/api/alerts/telegram/test`, {
    method: 'POST',
    headers,
    body: '{}'
  });
  checks.push(resultLine(telegram.ok, 'telegram-test', `status=${telegram.status}`));

  const registryPath = path.join(root, '.aios', 'camera-registry.json');
  const auditPath = path.join(root, '.aios', 'audit-events.json');
  const runtimeStatePath = process.env.AIOS_RUNTIME_STATE_PATH || path.join(root, '.aios', 'runtime-state.json');
  const runtimeState = validateJsonFile(runtimeStatePath, {
    incidents: 'array',
    watchdogActions: 'array',
    notifications: 'array',
    telemetrySamples: 'array',
    statusByCameraId: 'object'
  });
  checks.push(resultLine(fs.existsSync(registryPath), 'registry-file', registryPath));
  checks.push(resultLine(fs.existsSync(auditPath), 'audit-file', auditPath));
  checks.push(
    resultLine(
      runtimeState.ok,
      'runtime-state-file',
      runtimeState.ok ? runtimeStatePath : `${runtimeStatePath} (${runtimeState.reason})`
    )
  );

  const streamCameraIp = process.env.CAMERA_IP;
  const streamCameraLogin = process.env.CAMERA_LOGIN;
  const streamCameraPassword = process.env.CAMERA_PASSWORD;
  if (streamCameraIp && streamCameraLogin && streamCameraPassword) {
    try {
      const streamDiagnosticsRunner = options.streamDiagnostics || runStreamDiagnostics;
      const streamDiagnostics = await Promise.resolve(
        streamDiagnosticsRunner({
          mode: process.env.STREAM_DIAG_MODE || 'both',
          cameraIp: streamCameraIp,
          cameraLogin: streamCameraLogin,
          cameraPassword: streamCameraPassword,
          onvifPorts: parsePorts(process.env.CAMERA_ONVIF_PORTS)
        })
      );
      checks.push(
        resultLine(
          Boolean(streamDiagnostics.ok),
          'stream-diagnostics',
          streamDiagnostics.ok
            ? `mode=${streamDiagnostics.mode} step=${streamDiagnostics.step} uri=${streamDiagnostics.inspection?.streamingUri || 'n/a'}`
            : `mode=${streamDiagnostics.mode} step=${streamDiagnostics.step} error=${streamDiagnostics.error || 'stream_diagnostics_failed'}`
        )
      );
    } catch (error) {
      checks.push(resultLine(false, 'stream-diagnostics', error.message));
    }
  } else {
    checks.push('SKIP | stream-diagnostics | set CAMERA_IP, CAMERA_LOGIN and CAMERA_PASSWORD to enable');
  }

  console.log('4BPM OPS DOCTOR');
  checks.forEach((line) => console.log(line));

  const failed = checks.filter((line) => line.startsWith('FAIL')).length;
  if (failed > 0) {
    console.error(`Doctor finished with ${failed} failed checks.`);
  } else {
    console.log('Doctor finished with all checks passing.');
  }

  return failed;
}

if (require.main === module) {
  main()
    .then((failed) => {
      if (failed > 0) {
        process.exitCode = 1;
      }
    })
    .catch((error) => {
      console.error('Doctor execution failed:', error.message);
      process.exitCode = 1;
    });
}

module.exports = {
  loadDotEnv,
  requestJson,
  resultLine,
  validateJsonFile,
  main
};
