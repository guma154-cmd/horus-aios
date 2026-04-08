'use strict';

const { spawnSync } = require('node:child_process');

function runPowerShell(command, timeoutMs = 4000) {
  return spawnSync('powershell', ['-NoProfile', '-Command', command], {
    encoding: 'utf-8',
    timeout: timeoutMs
  });
}

function parseBooleanStdout(result) {
  if (!result || result.error) return null;
  const text = String(result.stdout || '').trim().toLowerCase();
  if (text === 'true') return true;
  if (text === 'false') return false;
  return null;
}

function escapePowerShellSingleQuoted(value) {
  return String(value || '').replace(/'/g, "''");
}

module.exports = {
  runPowerShell,
  parseBooleanStdout,
  escapePowerShellSingleQuoted
};
