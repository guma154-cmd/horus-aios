'use strict';

const assert = require('node:assert/strict');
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
  const server = startServer({
    port: 4190,
    rootDir: path.resolve(__dirname, '../packages/camera-dashboard/web')
  });
  try {
    const response = await requestJson(4190, '/api/observability');
    assert.equal(response.statusCode, 200);
    assert.equal(typeof response.body.runtime, 'object');
    assert.equal(typeof response.body.cameras, 'object');
    assert.equal(typeof response.body.protocols, 'object');
    assert.equal(typeof response.body.watchdog, 'object');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  console.log('observability-api tests: ok');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

