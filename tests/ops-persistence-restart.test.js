'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { startServer } = require('../packages/camera-dashboard/server');

function requestJson({ method = 'GET', port, pathname, headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: pathname,
        method,
        headers,
        agent: false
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
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

function withServer(port, rootDir, fn) {
  const server = startServer({ port, rootDir });
  return new Promise((resolve) => {
    if (server.listening) resolve();
    else server.once('listening', resolve);
  })
    .then(() => fn())
    .finally(() => new Promise((resolve) => server.close(resolve)));
}

async function main() {
  const previousCwd = process.cwd();
  const previousOpsToken = process.env.OPS_API_TOKEN;
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), '4bpm-persist-'));
  const rootDir = path.resolve(__dirname, '../packages/camera-dashboard/web');
  const cameraId = 'cam-persist-1';
  const port = 4193;

  delete process.env.OPS_API_TOKEN;
  process.chdir(tempRoot);

  try {
    await withServer(port, rootDir, async () => {
      const create = await requestJson({
        method: 'POST',
        port,
        pathname: '/api/cameras',
        headers: { 'Content-Type': 'application/json' },
        body: {
          id: cameraId,
          name: 'Persisted Camera',
          ip: '100.0.4.24',
          login: 'admin',
          password: 'tlm4tlm4',
          profileId: 'intelbras-ref-100-0-4-24',
          capabilities: {
            supports_cgi: true,
            supports_rtsp_main: true,
            supports_onvif: true,
            supports_snmp: false
          },
          watchdog: {
            enabled: true,
            mode: 'alert_only',
            confirmFailures: 2,
            cooldownMs: 600000,
            maxAutoReboots: 1
          },
          recovery: {
            cgiRebootEndpoint: '/cgi-bin/magicBox.cgi?action=reboot'
          }
        }
      });
      assert.equal(create.statusCode, 201);
      assert.equal(create.body.camera.id, cameraId);

      const cameras = await requestJson({
        method: 'GET',
        port,
        pathname: '/api/cameras'
      });
      assert.equal(cameras.statusCode, 200);
      assert.equal(
        cameras.body.cameras.some((camera) => camera.id === cameraId),
        true
      );

      const observability = await requestJson({
        method: 'GET',
        port,
        pathname: '/api/observability?skip_cycle=1'
      });
      assert.equal(observability.statusCode, 200);
    });

    await withServer(port, rootDir, async () => {
      const cameras = await requestJson({
        method: 'GET',
        port,
        pathname: '/api/cameras'
      });
      assert.equal(cameras.statusCode, 200);
      assert.equal(
        cameras.body.cameras.some((camera) => camera.id === cameraId),
        true
      );

      const observability = await requestJson({
        method: 'GET',
        port,
        pathname: '/api/observability?skip_cycle=1'
      });
      assert.equal(observability.statusCode, 200);
      assert.equal(observability.body.runtime.camerasConfigured >= 1, true);
    });

    assert.equal(fs.existsSync(path.join(tempRoot, '.aios', 'camera-registry.json')), true);
    assert.equal(fs.existsSync(path.join(tempRoot, '.aios', 'runtime-state.json')), true);

    console.log('ops-persistence-restart tests: ok');
  } finally {
    process.chdir(previousCwd);
    if (previousOpsToken === undefined) {
      delete process.env.OPS_API_TOKEN;
    } else {
      process.env.OPS_API_TOKEN = previousOpsToken;
    }
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
