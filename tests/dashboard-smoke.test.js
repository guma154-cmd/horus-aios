'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { startServer } = require('../packages/camera-dashboard/server');

function waitForListening(server) {
  if (server.listening) return Promise.resolve();
  return new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
}

function request(port, pathname) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: pathname,
        method: 'GET'
      },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          resolve({
            statusCode: res.statusCode || 0,
            headers: res.headers,
            body
          });
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

function restoreEnv(key, value) {
  if (typeof value === 'undefined') {
    delete process.env[key];
    return;
  }
  process.env[key] = value;
}

async function requestJson(port, pathname) {
  const response = await request(port, pathname);
  return {
    ...response,
    json: response.body ? JSON.parse(response.body) : {}
  };
}

async function main() {
  const oldCwd = process.cwd();
  const oldOpsToken = process.env.OPS_API_TOKEN;
  const oldTelegramToken = process.env.TELEGRAM_BOT_TOKEN;
  const oldTelegramChatId = process.env.TELEGRAM_CHAT_ID;

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'dashboard-smoke-'));
  const tmpAiosDir = path.join(tmpRoot, '.aios');
  const webRoot = path.resolve(__dirname, '../packages/camera-dashboard/web');

  fs.mkdirSync(tmpAiosDir, { recursive: true });
  fs.writeFileSync(path.join(tmpAiosDir, 'camera-registry.json'), JSON.stringify({ cameras: [] }, null, 2), 'utf8');
  fs.writeFileSync(path.join(tmpAiosDir, 'audit-events.json'), '[]', 'utf8');
  fs.writeFileSync(
    path.join(tmpAiosDir, 'runtime-state.json'),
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
  process.env.OPS_API_TOKEN = '';
  process.env.TELEGRAM_BOT_TOKEN = '';
  process.env.TELEGRAM_CHAT_ID = '';

  const server = startServer({
    port: 0,
    rootDir: webRoot
  });

  try {
    await waitForListening(server);
    const port = server.address().port;

    const homepage = await request(port, '/');
    assert.equal(homepage.statusCode, 200);
    assert.equal(homepage.headers['content-type']?.includes('text/html'), true);
    assert.match(homepage.body, /<title>4BPM Ops Center<\/title>/);
    assert.match(homepage.body, /Centro de Operações de Câmeras/);
    assert.equal(homepage.body.includes('name="id"'), false);
    assert.equal(homepage.body.includes('id="camera-profile-select"'), false);
    assert.equal(homepage.body.includes('supports_rtsp_main'), false);
    assert.match(homepage.body, /Testar conexão/);
    assert.match(homepage.body, /href="\/cameras"/);
    assert.match(homepage.body, /href="\/settings"/);
    assert.match(homepage.body, /data-ui-action="toggle-side-nav"/);
    assert.match(homepage.body, /id="nav-scrim"/);
    assert.match(homepage.body, /Cadastrar Câmera/);
    assert.match(homepage.body, /id="telegram-settings-form"/);
    assert.match(homepage.body, /Salvar Telegram/);
    assert.match(homepage.body, /Testar Telegram/);
    assert.equal(homepage.body.includes('Token API'), false);

    for (const route of ['/dashboard', '/cameras', '/incidents', '/watchdog', '/events', '/settings']) {
      const page = await request(port, route);
      assert.equal(page.statusCode, 200, `route should resolve: ${route}`);
      assert.equal(page.headers['content-type']?.includes('text/html'), true, `route should serve html: ${route}`);
      assert.match(page.body, /<script src="\.\/app\.js"><\/script>/, `route should serve app shell: ${route}`);
    }

    const health = await requestJson(port, '/api/health');
    assert.equal(health.statusCode, 200);
    assert.equal(health.json.status, 'ok');
    assert.equal(health.json.service, '4bpm-dashboard-api');
    assert.equal(health.json.opsAuthEnabled, false);
    assert.equal(health.json.camerasConfigured, 0);

    const dashboard = await requestJson(port, '/api/dashboard?skip_cycle=1');
    assert.equal(dashboard.statusCode, 200);
    assert.equal(Array.isArray(dashboard.json.cameras), true);
    assert.equal(dashboard.json.cameras.length, 0);
    assert.equal(Array.isArray(dashboard.json.kpis), true);
    assert.equal(dashboard.json.kpis.length, 7);

    const observability = await requestJson(port, '/api/observability?skip_cycle=1');
    assert.equal(observability.statusCode, 200);
    assert.equal(typeof observability.json.runtime, 'object');
    assert.equal(observability.json.runtime.camerasConfigured, 0);
    assert.equal(observability.json.cameras.total, 0);
    assert.equal(observability.json.protocols.rtspUp, 0);
    assert.equal(observability.json.protocols.onvifUp, 0);
    assert.equal(observability.json.watchdog.totalActions, 0);
    assert.equal(observability.json.streamDiagnostics.enabled, false);
    assert.equal(observability.json.streamDiagnostics.skipped, true);

    const notificationSettings = await requestJson(port, '/api/settings/notifications');
    assert.equal(notificationSettings.statusCode, 200);
    assert.equal(notificationSettings.json.telegram.configured, false);
    assert.equal(notificationSettings.json.telegram.botTokenConfigured, false);
    assert.equal(notificationSettings.json.telegram.chatId, '');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    process.chdir(oldCwd);
    restoreEnv('OPS_API_TOKEN', oldOpsToken);
    restoreEnv('TELEGRAM_BOT_TOKEN', oldTelegramToken);
    restoreEnv('TELEGRAM_CHAT_ID', oldTelegramChatId);
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  console.log('dashboard-smoke tests: ok');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
