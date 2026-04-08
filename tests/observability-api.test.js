'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { startServer } = require('../packages/camera-dashboard/server');

function requestJson(port, pathname) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: pathname,
        method: 'GET'
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode || 0,
            body: data ? JSON.parse(data) : {}
          });
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

async function main() {
  const oldCameraIp = process.env.CAMERA_IP;
  const oldCameraLogin = process.env.CAMERA_LOGIN;
  const oldCameraPassword = process.env.CAMERA_PASSWORD;
  const oldStreamMode = process.env.OBSERVABILITY_STREAM_DIAG_MODE;
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'observability-api-'));
  const tmpAios = path.join(tmpRoot, '.aios');
  fs.mkdirSync(tmpAios, { recursive: true });
  fs.writeFileSync(path.join(tmpAios, 'camera-registry.json'), JSON.stringify({ cameras: [] }, null, 2), 'utf8');
  fs.writeFileSync(path.join(tmpAios, 'audit-events.json'), '[]', 'utf8');
  fs.writeFileSync(
    path.join(tmpAios, 'runtime-state.json'),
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

  process.chdir(tmpRoot);
  process.env.CAMERA_IP = '100.0.4.24';
  process.env.CAMERA_LOGIN = 'admin';
  process.env.CAMERA_PASSWORD = 'tlm4tlm4';
  process.env.OBSERVABILITY_STREAM_DIAG_MODE = 'probe';

  const server = startServer({
    port: 4190,
    rootDir: path.resolve(__dirname, '../packages/camera-dashboard/web'),
    runtimeOptions: {
      streamDiagnosticsRunner: (input) => ({
        ok: true,
        step: 'ok',
        mode: input.mode,
        error: null,
        inspection: {
          streamingUri: 'rtsp://100.0.4.24:554/cam/realmonitor?channel=1&subtype=0&unicast=true&proto=Onvif',
          deviceInformation: {
            manufacturer: 'IntelBras',
            model: 'VIP-3225-SD-IR-IA-G2'
          },
          capabilities: {
            mediaXAddr: 'http://100.0.4.24/onvif/media_service'
          },
          profiles: {
            count: 3
          }
        },
        rtspUri: 'rtsp://admin:tlm4tlm4@100.0.4.24:554/cam/realmonitor?channel=1&subtype=0&unicast=true&proto=Onvif',
        probe: { ok: true, status: 0, timedOut: false },
        play: null
      })
    }
  });
  try {
    const response = await requestJson(4190, '/api/observability');
    assert.equal(response.statusCode, 200);
    assert.equal(typeof response.body.runtime, 'object');
    assert.equal(typeof response.body.cameras, 'object');
    assert.equal(typeof response.body.protocols, 'object');
    assert.equal(typeof response.body.watchdog, 'object');
    assert.equal(typeof response.body.streamDiagnostics, 'object');
    assert.equal(response.body.streamDiagnostics.enabled, true);
    assert.equal(response.body.streamDiagnostics.ok, true);
    assert.equal(response.body.streamDiagnostics.mode, 'probe');
    assert.equal(response.body.streamDiagnostics.streamingUri, 'rtsp://100.0.4.24:554/cam/realmonitor?channel=1&subtype=0&unicast=true&proto=Onvif');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    process.chdir(path.resolve(__dirname, '..'));
    process.env.CAMERA_IP = oldCameraIp;
    process.env.CAMERA_LOGIN = oldCameraLogin;
    process.env.CAMERA_PASSWORD = oldCameraPassword;
    process.env.OBSERVABILITY_STREAM_DIAG_MODE = oldStreamMode;
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
  console.log('observability-api tests: ok');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
