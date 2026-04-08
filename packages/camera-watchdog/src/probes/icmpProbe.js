'use strict';

const { spawnSync } = require('node:child_process');

class IcmpProbe {
  check(camera) {
    const startedAt = Date.now();
    const command = [
      '-NoProfile',
      '-Command',
      `Test-Connection -ComputerName ${camera.ip} -Count 1 -Quiet`
    ];

    const result = spawnSync('powershell', command, {
      encoding: 'utf-8',
      timeout: 5000
    });

    const elapsed = Date.now() - startedAt;
    const ok = result.status === 0 && String(result.stdout || '').trim().toLowerCase() === 'true';

    return {
      ok,
      latencyMs: ok ? elapsed : null,
      packetLoss: ok ? 0 : 1
    };
  }
}

module.exports = { IcmpProbe };
