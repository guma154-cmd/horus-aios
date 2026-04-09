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

function requestJson({ method, port, pathname, headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: pathname,
        method,
        headers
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

function restoreEnv(key, value) {
  if (typeof value === 'undefined') {
    delete process.env[key];
    return;
  }
  process.env[key] = value;
}

class FakeNotifier {
  constructor() {
    this.config = { botToken: '', chatId: '' };
    this.messages = [];
  }

  configure(config = {}) {
    this.config = {
      botToken: String(config.botToken || '').trim(),
      chatId: String(config.chatId || '').trim()
    };
  }

  resolveConfig(config = null) {
    return {
      botToken: String(config?.botToken || this.config.botToken || '').trim(),
      chatId: String(config?.chatId || this.config.chatId || '').trim()
    };
  }

  isConfigured(config = null) {
    const effective = this.resolveConfig(config);
    return Boolean(effective.botToken && effective.chatId);
  }

  send(message) {
    this.messages.push({ message, config: this.resolveConfig() });
    return { success: this.isConfigured(), queued: this.isConfigured(), error: this.isConfigured() ? null : 'telegram_not_configured' };
  }

  async sendAndWait(message, config = null) {
    const effective = this.resolveConfig(config);
    this.messages.push({ message, config: effective });
    return {
      success: this.isConfigured(config),
      error: this.isConfigured(config) ? null : 'telegram_not_configured'
    };
  }
}

class InMemoryOpsSettingsRepo {
  constructor() {
    this.settings = {
      telegram: {
        botToken: '',
        chatId: '',
        updatedAt: null
      }
    };
  }

  read() {
    return JSON.parse(JSON.stringify(this.settings));
  }

  write(settings) {
    this.settings = JSON.parse(JSON.stringify(settings));
  }

  getTelegram() {
    return { ...this.settings.telegram };
  }

  setTelegram(nextTelegram = {}) {
    this.settings.telegram = {
      botToken: String(nextTelegram.botToken || ''),
      chatId: String(nextTelegram.chatId || ''),
      updatedAt: nextTelegram.updatedAt || new Date().toISOString()
    };
    return this.getTelegram();
  }
}

async function main() {
  const oldCwd = process.cwd();
  const oldOps = process.env.OPS_API_TOKEN;
  const oldTelegramToken = process.env.TELEGRAM_BOT_TOKEN;
  const oldTelegramChat = process.env.TELEGRAM_CHAT_ID;
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ops-security-'));
  const webRoot = path.resolve(__dirname, '../packages/camera-dashboard/web');

  process.chdir(tmpRoot);
  fs.mkdirSync(path.join(tmpRoot, '.aios'), { recursive: true });

  process.env.OPS_API_TOKEN = 'test-token-123';
  process.env.TELEGRAM_BOT_TOKEN = '';
  process.env.TELEGRAM_CHAT_ID = '';

  const notifier = new FakeNotifier();
  const opsSettingsRepo = new InMemoryOpsSettingsRepo();
  const server = startServer({
    port: 0,
    rootDir: webRoot,
    runtimeOptions: {
      notifier,
      opsSettingsRepo
    }
  });

  try {
    await waitForListening(server);
    const port = server.address().port;

    const health = await requestJson({
      method: 'GET',
      port,
      pathname: '/api/health'
    });
    assert.equal(health.statusCode, 200);
    assert.equal(health.body.opsAuthEnabled, true);

    const notificationSettings = await requestJson({
      method: 'GET',
      port,
      pathname: '/api/settings/notifications'
    });
    assert.equal(notificationSettings.statusCode, 200);
    assert.equal(notificationSettings.body.telegram.configured, false);

    const unauthorizedSettingsUpdate = await requestJson({
      method: 'POST',
      port,
      pathname: '/api/settings/notifications/telegram',
      headers: { 'Content-Type': 'application/json' },
      body: {
        botToken: '123456:ABCDEF-xyz987',
        chatId: '-1001234567890'
      }
    });
    assert.equal(unauthorizedSettingsUpdate.statusCode, 401);

    const authorizedSettingsUpdate = await requestJson({
      method: 'POST',
      port,
      pathname: '/api/settings/notifications/telegram',
      headers: { 'Content-Type': 'application/json', 'x-ops-token': 'test-token-123' },
      body: {
        botToken: '123456:ABCDEF-xyz987',
        chatId: '-1001234567890'
      }
    });
    assert.equal(authorizedSettingsUpdate.statusCode, 200);
    assert.equal(authorizedSettingsUpdate.body.success, true);
    assert.equal(authorizedSettingsUpdate.body.settings.telegram.configured, true);
    assert.equal(authorizedSettingsUpdate.body.settings.telegram.chatId, '-1001234567890');
    assert.match(authorizedSettingsUpdate.body.settings.telegram.botTokenMasked, /xyz987$/);

    const testWithSavedSettings = await requestJson({
      method: 'POST',
      port,
      pathname: '/api/alerts/telegram/test',
      headers: { 'Content-Type': 'application/json', 'x-ops-token': 'test-token-123' },
      body: {}
    });
    assert.equal(testWithSavedSettings.statusCode, 200);
    assert.equal(testWithSavedSettings.body.success, true);

    const testWithOverride = await requestJson({
      method: 'POST',
      port,
      pathname: '/api/alerts/telegram/test',
      headers: { 'Content-Type': 'application/json', 'x-ops-token': 'test-token-123' },
      body: {
        botToken: 'override-token-999',
        chatId: '-1000000099999',
        actor: 'noc'
      }
    });
    assert.equal(testWithOverride.statusCode, 200);
    assert.equal(testWithOverride.body.success, true);
    assert.equal(notifier.messages.length, 2);
    assert.equal(notifier.messages[0].config.chatId, '-1001234567890');
    assert.equal(notifier.messages[1].config.chatId, '-1000000099999');
    assert.equal(notifier.messages[0].message.title, '4BPM OPS | TESTE DE TELEGRAM');
    assert.match(notifier.messages[0].message.text, /Evento: Validacao manual do canal Telegram\./);
    assert.match(notifier.messages[1].message.text, /Origem: api/);

    const audit = await requestJson({
      method: 'GET',
      port,
      pathname: '/api/audit/events'
    });
    assert.equal(audit.statusCode, 200);
    assert.equal(Array.isArray(audit.body.events), true);
    assert.equal(audit.body.events.some((event) => event.action === 'telegram_settings_update'), true);
    assert.equal(audit.body.events.some((event) => event.action === 'telegram_test'), true);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    process.chdir(oldCwd);
    restoreEnv('OPS_API_TOKEN', oldOps);
    restoreEnv('TELEGRAM_BOT_TOKEN', oldTelegramToken);
    restoreEnv('TELEGRAM_CHAT_ID', oldTelegramChat);
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  console.log('ops-security-api tests: ok');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
