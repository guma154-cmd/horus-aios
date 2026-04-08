'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { RuntimeStateRepository } = require('../packages/camera-watchdog/src/registry/runtimeStateRepository');

function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'runtime-state-test-'));
  const filePath = path.join(tmpDir, 'runtime-state.json');
  const repo = new RuntimeStateRepository({
    filePath,
    maxTelemetrySamples: 2,
    maxIncidents: 2,
    maxWatchdogActions: 2,
    maxNotifications: 2
  });

  repo.write({
    incidents: [{ id: 1 }, { id: 2 }, { id: 3 }],
    watchdogActions: [{ id: 1 }, { id: 2 }, { id: 3 }],
    notifications: [{ id: 1 }, { id: 2 }, { id: 3 }],
    telemetrySamples: [{ id: 1 }, { id: 2 }, { id: 3 }],
    statusByCameraId: { 'cam-01': { state: 'operational' } }
  });

  const snapshot = repo.read();
  assert.equal(snapshot.incidents.length, 2);
  assert.equal(snapshot.watchdogActions.length, 2);
  assert.equal(snapshot.notifications.length, 2);
  assert.equal(snapshot.telemetrySamples.length, 2);
  assert.equal(snapshot.statusByCameraId['cam-01'].state, 'operational');

  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.log('runtime-state-repository tests: ok');
}

main();

