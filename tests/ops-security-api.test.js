'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const http = require('node:http');
const { startServer } = require('../packages/camera-dashboard/server');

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

async function main() {
  const oldOps = process.env.OPS_API_TOKEN;
  const oldTelegramToken = process.env.TELEGRAM_BOT_TOKEN;
  const oldTelegramChat = process.env.TELEGRAM_CHAT_ID;
  process.env.OPS_API_TOKEN = 'test-token-123';
  process.env.TELEGRAM_BOT_TOKEN = '';
  process.env.TELEGRAM_CHAT_ID = '';

  const server = startServer({
    port: 4189,
    rootDir: path.resolve(__dirname, '../packages/camera-dashboard/web')
  });

  try {
    const health = await requestJson({
      method: 'GET',
      port: 4189,
      pathname: '/api/health'
    });
    assert.equal(health.statusCode, 200);
    assert.equal(health.body.opsAuthEnabled, true);

    const unauthorized = await requestJson({
      method: 'POST',
      port: 4189,
      pathname: '/api/alerts/telegram/test',
      headers: { 'Content-Type': 'application/json' },
      body: {}
    });
    assert.equal(unauthorized.statusCode, 401);

    const authorized = await requestJson({
      method: 'POST',
      port: 4189,
      pathname: '/api/alerts/telegram/test',
      headers: { 'Content-Type': 'application/json', 'x-ops-token': 'test-token-123' },
      body: {}
    });
    assert.equal(authorized.statusCode, 200);
    assert.equal(authorized.body.success, true);

    const audit = await requestJson({
      method: 'GET',
      port: 4189,
      pathname: '/api/audit/events'
    });
    assert.equal(audit.statusCode, 200);
    assert.equal(Array.isArray(audit.body.events), true);
    assert.equal(audit.body.events.some((event) => event.action === 'telegram_test'), true);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    process.env.OPS_API_TOKEN = oldOps;
    process.env.TELEGRAM_BOT_TOKEN = oldTelegramToken;
    process.env.TELEGRAM_CHAT_ID = oldTelegramChat;
  }

  console.log('ops-security-api tests: ok');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

