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
  process.env.OPS_API_TOKEN = 'backup-token-123';

  const server = startServer({
    port: 4191,
    rootDir: path.resolve(__dirname, '../packages/camera-dashboard/web')
  });

  try {
    const backupUnauthorized = await requestJson({
      method: 'GET',
      port: 4191,
      pathname: '/api/ops/backup'
    });
    assert.equal(backupUnauthorized.statusCode, 401);

    const backup = await requestJson({
      method: 'GET',
      port: 4191,
      pathname: '/api/ops/backup',
      headers: { 'x-ops-token': 'backup-token-123' }
    });
    assert.equal(backup.statusCode, 200);
    assert.equal(Array.isArray(backup.body.cameras), true);
    assert.equal(typeof backup.body.runtime, 'object');

    const restoreInvalid = await requestJson({
      method: 'POST',
      port: 4191,
      pathname: '/api/ops/restore',
      headers: { 'x-ops-token': 'backup-token-123', 'Content-Type': 'application/json' },
      body: { invalid: true }
    });
    assert.equal(restoreInvalid.statusCode, 400);

    const restoreValid = await requestJson({
      method: 'POST',
      port: 4191,
      pathname: '/api/ops/restore',
      headers: { 'x-ops-token': 'backup-token-123', 'Content-Type': 'application/json' },
      body: backup.body
    });
    assert.equal(restoreValid.statusCode, 200);
    assert.equal(restoreValid.body.success, true);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    process.env.OPS_API_TOKEN = oldOps;
  }

  console.log('ops-backup-restore-api tests: ok');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

