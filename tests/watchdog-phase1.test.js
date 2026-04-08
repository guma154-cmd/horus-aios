'use strict';

const assert = require('node:assert/strict');
const { InMemoryStore } = require('../packages/camera-watchdog/src/inMemoryStore');
const { runPhase1Cycle } = require('../packages/camera-watchdog/src/runPhase1');

class FakeProbe {
  constructor(sequenceByCameraId) {
    this.sequenceByCameraId = sequenceByCameraId;
    this.cursorByCameraId = {};
  }

  check(camera) {
    const sequence = this.sequenceByCameraId[camera.id];
    const cursor = this.cursorByCameraId[camera.id] || 0;
    const selected = sequence[Math.min(cursor, sequence.length - 1)];
    this.cursorByCameraId[camera.id] = cursor + 1;
    return selected;
  }
}

class FakeRecoveryClient {
  constructor() {
    this.calls = [];
  }

  reboot(camera) {
    this.calls.push(camera.id);
    return { success: true };
  }
}

class FakeNotifier {
  constructor() {
    this.messages = [];
  }

  send(message) {
    this.messages.push(message);
  }
}

function buildCamera(overrides = {}) {
  return {
    id: 'cam-01',
    name: 'Patio 01',
    ip: '10.0.0.10',
    maintenanceMode: false,
    capabilities: { supports_cgi: true },
    watchdog: {
      enabled: true,
      mode: 'auto_recovery',
      confirmFailures: 2,
      cooldownMs: 600000,
      maxAutoReboots: 2
    },
    recovery: {
      cgiRebootEndpoint: '/cgi-bin/magicBox.cgi?action=reboot'
    },
    ...overrides
  };
}

function testAutoRecoveryAfterConfirmedOffline() {
  const camera = buildCamera();
  const store = new InMemoryStore();
  const probe = new FakeProbe({
    'cam-01': [{ ok: false }, { ok: false }]
  });
  const recoveryClient = new FakeRecoveryClient();
  const notifier = new FakeNotifier();

  runPhase1Cycle({
    cameras: [camera],
    probe,
    recoveryClient,
    notifier,
    store,
    now: new Date('2026-04-08T10:00:00.000Z')
  });
  runPhase1Cycle({
    cameras: [camera],
    probe,
    recoveryClient,
    notifier,
    store,
    now: new Date('2026-04-08T10:01:00.000Z')
  });

  assert.equal(store.incidents.length, 1);
  assert.equal(store.watchdogActions.length, 1);
  assert.equal(store.watchdogActions[0].status, 'executed');
  assert.equal(recoveryClient.calls.length, 1);
  assert.equal(notifier.messages.length, 1);
}

function testCooldownBlocksRecovery() {
  const camera = buildCamera({
    watchdog: {
      enabled: true,
      mode: 'auto_recovery',
      confirmFailures: 1,
      cooldownMs: 600000,
      maxAutoReboots: 2
    }
  });

  const store = new InMemoryStore();
  store.saveStatus('cam-01', {
    state: 'offline',
    failureStreak: 1,
    autoRebootAttempts: 1,
    cooldownUntil: '2026-04-08T10:30:00.000Z',
    updatedAt: '2026-04-08T10:00:00.000Z'
  });

  const probe = new FakeProbe({
    'cam-01': [{ ok: false }]
  });
  const recoveryClient = new FakeRecoveryClient();
  const notifier = new FakeNotifier();

  runPhase1Cycle({
    cameras: [camera],
    probe,
    recoveryClient,
    notifier,
    store,
    now: new Date('2026-04-08T10:05:00.000Z')
  });

  assert.equal(store.watchdogActions.length, 1);
  assert.equal(store.watchdogActions[0].status, 'blocked');
  assert.equal(store.watchdogActions[0].reason, 'camera_in_cooldown');
  assert.equal(recoveryClient.calls.length, 0);
}

function testMaintenanceDisablesAutomation() {
  const camera = buildCamera({ maintenanceMode: true });
  const store = new InMemoryStore();
  const probe = new FakeProbe({
    'cam-01': [{ ok: false }]
  });
  const recoveryClient = new FakeRecoveryClient();
  const notifier = new FakeNotifier();

  runPhase1Cycle({
    cameras: [camera],
    probe,
    recoveryClient,
    notifier,
    store,
    now: new Date('2026-04-08T11:00:00.000Z')
  });

  assert.equal(store.incidents.length, 0);
  assert.equal(store.watchdogActions.length, 0);
  assert.equal(notifier.messages.length, 0);
}

function main() {
  testAutoRecoveryAfterConfirmedOffline();
  testCooldownBlocksRecovery();
  testMaintenanceDisablesAutomation();
  console.log('watchdog-phase1 tests: ok');
}

main();
