#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { InMemoryStore } = require('../packages/camera-watchdog/src/inMemoryStore');
const { IcmpProbe } = require('../packages/camera-watchdog/src/probes/icmpProbe');
const { CgiRecoveryClient } = require('../packages/camera-watchdog/src/recovery/cgiRecoveryClient');
const { TelegramNotifier } = require('../packages/camera-watchdog/src/notifiers/telegramNotifier');
const { runPhase1Cycle } = require('../packages/camera-watchdog/src/runPhase1');

function loadCamerasFromArgs() {
  const idx = process.argv.indexOf('--cameras');
  if (idx !== -1 && process.argv[idx + 1]) {
    const filePath = path.resolve(process.cwd(), process.argv[idx + 1]);
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  }

  return [
    {
      id: 'camera-demo-1',
      name: 'Camera Demo 1',
      ip: '127.0.0.1',
      maintenanceMode: false,
      capabilities: { supports_cgi: true },
      watchdog: {
        enabled: true,
        mode: 'auto_recovery',
        confirmFailures: 1,
        cooldownMs: 300000,
        maxAutoReboots: 2
      },
      recovery: {
        cgiRebootEndpoint: '/cgi-bin/magicBox.cgi?action=reboot'
      }
    }
  ];
}

function main() {
  const cameras = loadCamerasFromArgs();
  const store = new InMemoryStore();
  const probe = new IcmpProbe();
  const recoveryClient = new CgiRecoveryClient();
  const notifier = new TelegramNotifier();
  const summary = runPhase1Cycle({
    cameras,
    probe,
    recoveryClient,
    notifier,
    store
  });

  console.log(JSON.stringify(summary, null, 2));
  console.log(
    JSON.stringify(
      {
        incidents: store.incidents,
        watchdogActions: store.watchdogActions,
        notifications: store.notifications
      },
      null,
      2
    )
  );
}

main();
