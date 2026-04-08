'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { AuditLogRepository } = require('../packages/camera-watchdog/src/registry/auditLogRepository');

function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-log-test-'));
  const filePath = path.join(tmpDir, 'audit.json');
  const repo = new AuditLogRepository({ filePath, maxEvents: 3 });

  repo.append({ id: '1', action: 'a' });
  repo.append({ id: '2', action: 'b' });
  repo.append({ id: '3', action: 'c' });
  repo.append({ id: '4', action: 'd' });

  const recent = repo.listRecent(10);
  assert.equal(recent.length, 3);
  assert.equal(recent[0].id, '4');
  assert.equal(recent[2].id, '2');

  const persisted = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  assert.equal(Array.isArray(persisted), true);
  assert.equal(persisted.length, 3);

  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.log('audit-log-repository tests: ok');
}

main();

