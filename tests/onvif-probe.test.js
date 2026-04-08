'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const readline = require('node:readline');
const { OnvifProbe } = require('../packages/camera-watchdog/src/protocols/onvifProbe');

function startOnvifServer() {
  const childScript = `
    const http = require('node:http');

    const server = http.createServer((req, res) => {
      let body = '';
      req.setEncoding('utf8');
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        console.log(['REQ', req.method, req.url, req.headers.authorization ? 'AUTH' : 'NOAUTH', body.replace(/\\s+/g, ' ').trim()].join('|'));

        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end('method_not_allowed');
          return;
        }

        if (req.url !== '/onvif/device_service' && req.url !== '/onvif/DeviceService') {
          res.statusCode = 404;
          res.end('not_found');
          return;
        }

        if (!req.headers.authorization) {
          res.statusCode = 401;
          res.setHeader(
            'WWW-Authenticate',
            'Digest realm="onvif-test", qop="auth", algorithm="MD5", nonce="abc123", opaque="", stale="false"'
          );
          res.end();
          return;
        }

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/soap+xml; charset=utf-8');
        res.end(
          '<?xml version="1.0" encoding="utf-8" standalone="yes" ?>' +
            '<s:Envelope xmlns:s="http://www.w3.org/2003/05/soap-envelope" xmlns:tds="http://www.onvif.org/ver10/device/wsdl">' +
            '<s:Header/><s:Body><tds:GetDeviceInformationResponse>' +
            '<tds:Manufacturer>BenchCam</tds:Manufacturer>' +
            '<tds:Model>ONVIF Probe Test</tds:Model>' +
            '<tds:FirmwareVersion>1.0</tds:FirmwareVersion>' +
            '<tds:SerialNumber>ABC123</tds:SerialNumber>' +
            '<tds:HardwareId>1.0</tds:HardwareId>' +
            '</tds:GetDeviceInformationResponse></s:Body></s:Envelope>'
        );
      });
    });

    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      console.log('PORT:' + port);
    });

    process.on('SIGTERM', () => {
      server.close(() => process.exit(0));
    });
  `;

  const child = spawn(process.execPath, ['-e', childScript], {
    stdio: ['ignore', 'pipe', 'pipe']
  });

  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');

  const lines = [];
  let stderr = '';

  const ready = new Promise((resolve, reject) => {
    const handleExit = (code, signal) => {
      reject(new Error(`onvif test server exited early (code=${code}, signal=${signal})`));
    };

    child.once('exit', handleExit);

    const rl = readline.createInterface({ input: child.stdout });
    rl.on('line', (line) => {
      lines.push(line);
      if (line.startsWith('PORT:')) {
        child.off('exit', handleExit);
        resolve({
          child,
          port: Number(line.slice('PORT:'.length)),
          lines,
          getStderr: () => stderr
        });
      }
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
  });

  return ready;
}

async function stopOnvifServer(child) {
  if (child.exitCode !== null || child.signalCode !== null) {
    return;
  }

  child.kill();
  await new Promise((resolve) => {
    child.once('exit', resolve);
  });
}

async function main() {
  const server = await startOnvifServer();
  const probe = new OnvifProbe();

  try {
    const result = probe.check({
      ip: '127.0.0.1',
      login: 'admin',
      password: 'tlm4tlm4',
      onvifPorts: [server.port],
      capabilities: {
        supports_onvif: true
      }
    });

    await new Promise((resolve) => setTimeout(resolve, 150));

    const requestLines = server.lines.filter((line) => line.startsWith('REQ|'));
    const parsedRequests = requestLines.map((line) => {
      const [, method, url, auth, ...bodyParts] = line.split('|');
      return {
        method,
        url,
        authorization: auth === 'AUTH',
        body: bodyParts.join('|')
      };
    });

    assert.equal(result, true);
    assert.ok(parsedRequests.length >= 2);
    assert.ok(parsedRequests.every((request) => request.method === 'POST'));
    assert.ok(parsedRequests.some((request) => request.authorization));
    assert.ok(parsedRequests.some((request) => !request.authorization));
    assert.match(parsedRequests.map((request) => request.body).join('\n'), /GetDeviceInformation/);
    assert.equal(server.getStderr(), '');
  } finally {
    await stopOnvifServer(server.child);
  }

  console.log('onvif-probe tests: ok');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
