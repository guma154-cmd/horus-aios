'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { startServer } = require('../packages/camera-dashboard/server');
const opsDoctor = require('../bin/ops-doctor.js');

function requestJson({ method, port, pathname, headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const req = require('node:http').request(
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

async function runDoctor(env, options = {}) {
  const previousEnv = {};
  for (const [key, value] of Object.entries(env)) {
    previousEnv[key] = process.env[key];
    process.env[key] = value;
  }

  const previousLog = console.log;
  const previousError = console.error;
  const previousExitCode = process.exitCode;
  const stdout = [];
  const stderr = [];

  console.log = (...args) => {
    stdout.push(args.join(' '));
  };
  console.error = (...args) => {
    stderr.push(args.join(' '));
  };

  try {
    const failed = await opsDoctor.main(options);
    return {
      status: failed > 0 ? 1 : 0,
      stdout: stdout.join('\n'),
      stderr: stderr.join('\n')
    };
  } finally {
    console.log = previousLog;
    console.error = previousError;
    process.exitCode = previousExitCode;
    for (const [key, value] of Object.entries(previousEnv)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  }
}

async function main() {
  const oldOps = process.env.OPS_API_TOKEN;
  const oldTelegramToken = process.env.TELEGRAM_BOT_TOKEN;
  const oldTelegramChat = process.env.TELEGRAM_CHAT_ID;
  const oldDashboardPort = process.env.DASHBOARD_PORT;
  const oldDoctorRoot = process.env.AIOS_DOCTOR_ROOT;
  const oldRuntimeStatePath = process.env.AIOS_RUNTIME_STATE_PATH;

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ops-doctor-root-'));
  const tmpAios = path.join(tmpRoot, '.aios');
  fs.mkdirSync(tmpAios, { recursive: true });
  fs.writeFileSync(path.join(tmpAios, 'camera-registry.json'), JSON.stringify({ cameras: [] }, null, 2), 'utf8');
  fs.writeFileSync(path.join(tmpAios, 'audit-events.json'), JSON.stringify([{ id: 'audit-1' }], null, 2), 'utf8');

  const runtimeStatePath = path.join(tmpAios, 'runtime-state.json');
  fs.writeFileSync(
    runtimeStatePath,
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

  process.env.OPS_API_TOKEN = '';
  process.env.TELEGRAM_BOT_TOKEN = '';
  process.env.TELEGRAM_CHAT_ID = '';
  process.env.DASHBOARD_PORT = '4194';
  process.env.AIOS_DOCTOR_ROOT = tmpRoot;
  process.env.AIOS_RUNTIME_STATE_PATH = runtimeStatePath;

  const server = startServer({
    port: 4194,
    rootDir: path.resolve(__dirname, '../packages/camera-dashboard/web')
  });

  try {
    const healthy = await runDoctor({
      OPS_API_TOKEN: '',
      TELEGRAM_BOT_TOKEN: '',
      TELEGRAM_CHAT_ID: '',
      DASHBOARD_PORT: '4194',
      AIOS_DOCTOR_ROOT: tmpRoot,
      AIOS_RUNTIME_STATE_PATH: runtimeStatePath
    });

    assert.equal(healthy.status, 0);
    assert.match(healthy.stdout, /PASS \| runtime-state-file \|/);
    assert.match(healthy.stdout, /PASS \| ops-backup \|/);
    assert.match(healthy.stdout, /PASS \| ops-restore \|/);
    assert.match(healthy.stdout, /SKIP \| stream-diagnostics \|/);

    const streamEnabled = await runDoctor(
      {
        OPS_API_TOKEN: '',
        TELEGRAM_BOT_TOKEN: '',
        TELEGRAM_CHAT_ID: '',
        DASHBOARD_PORT: '4194',
        AIOS_DOCTOR_ROOT: tmpRoot,
        AIOS_RUNTIME_STATE_PATH: runtimeStatePath,
        CAMERA_IP: '100.0.4.24',
        CAMERA_LOGIN: 'admin',
        CAMERA_PASSWORD: 'tlm4tlm4',
        STREAM_DIAG_MODE: 'both'
      },
      {
        streamDiagnostics: (input) => ({
          ok: true,
          step: 'ok',
          mode: input.mode,
          error: null,
          inspection: {
            streamingUri: 'rtsp://100.0.4.24:554/cam/realmonitor?channel=1&subtype=0&unicast=true&proto=Onvif'
          },
          rtspUri: 'rtsp://admin:tlm4tlm4@100.0.4.24:554/cam/realmonitor?channel=1&subtype=0&unicast=true&proto=Onvif',
          probe: { ok: true },
          play: { ok: true }
        })
      }
    );

    assert.equal(streamEnabled.status, 0);
    assert.match(streamEnabled.stdout, /PASS \| stream-diagnostics \| mode=both step=ok uri=rtsp:\/\/100\.0\.4\.24:554\/cam\/realmonitor\?channel=1&subtype=0&unicast=true&proto=Onvif/);

    const missingRuntimeState = await runDoctor({
      OPS_API_TOKEN: '',
      TELEGRAM_BOT_TOKEN: '',
      TELEGRAM_CHAT_ID: '',
      DASHBOARD_PORT: '4194',
      AIOS_DOCTOR_ROOT: tmpRoot,
      AIOS_RUNTIME_STATE_PATH: path.join(tmpAios, 'missing-runtime-state.json')
    });

    assert.notEqual(missingRuntimeState.status, 0);
    assert.match(missingRuntimeState.stdout, /FAIL \| runtime-state-file \|/);

    const invalidRuntimeStatePath = path.join(tmpAios, 'invalid-runtime-state.json');
    fs.writeFileSync(
      invalidRuntimeStatePath,
      JSON.stringify(
        {
          incidents: [],
          watchdogActions: [],
          notifications: [],
          telemetrySamples: {},
          statusByCameraId: {}
        },
        null,
        2
      ),
      'utf8'
    );

    const invalidRuntimeState = await runDoctor({
      OPS_API_TOKEN: '',
      TELEGRAM_BOT_TOKEN: '',
      TELEGRAM_CHAT_ID: '',
      DASHBOARD_PORT: '4194',
      AIOS_DOCTOR_ROOT: tmpRoot,
      AIOS_RUNTIME_STATE_PATH: invalidRuntimeStatePath
    });

    assert.notEqual(invalidRuntimeState.status, 0);
    assert.match(invalidRuntimeState.stdout, /FAIL \| runtime-state-file \|/);
    assert.match(invalidRuntimeState.stdout, /invalid_telemetrySamples/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    process.env.OPS_API_TOKEN = oldOps;
    process.env.TELEGRAM_BOT_TOKEN = oldTelegramToken;
    process.env.TELEGRAM_CHAT_ID = oldTelegramChat;
    process.env.DASHBOARD_PORT = oldDashboardPort;
    process.env.AIOS_DOCTOR_ROOT = oldDoctorRoot;
    process.env.AIOS_RUNTIME_STATE_PATH = oldRuntimeStatePath;
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  console.log('ops-doctor tests: ok');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
