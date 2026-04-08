#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

function ensureFile(filePath, initialContent) {
  if (fs.existsSync(filePath)) return false;
  fs.writeFileSync(filePath, initialContent, 'utf8');
  return true;
}

function main() {
  const root = path.resolve(__dirname, '..');
  const aiosDir = path.join(root, '.aios');
  if (!fs.existsSync(aiosDir)) fs.mkdirSync(aiosDir, { recursive: true });

  const created = [];
  if (ensureFile(path.join(aiosDir, 'camera-registry.json'), '[]\n')) created.push('.aios/camera-registry.json');
  if (ensureFile(path.join(aiosDir, 'audit-events.json'), '[]\n')) created.push('.aios/audit-events.json');

  console.log('4BPM OPS BOOTSTRAP');
  if (created.length === 0) {
    console.log('No new files needed. Environment already initialized.');
  } else {
    created.forEach((item) => console.log(`Created: ${item}`));
  }
  console.log('Next step: run `npm run dashboard:preview` and `npm run ops:doctor`.');
}

main();
