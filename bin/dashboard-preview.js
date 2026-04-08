#!/usr/bin/env node
'use strict';

const path = require('node:path');
const fs = require('node:fs');
const { startServer } = require('../packages/camera-dashboard/server');

function loadDotEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex < 1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const value = trimmed.slice(eqIndex + 1).trim();
    if (!process.env[key]) process.env[key] = value;
  }
}

loadDotEnv(path.resolve(__dirname, '../.env'));

const rootDir = path.resolve(__dirname, '../packages/camera-dashboard/web');
startServer({
  port: Number(process.env.DASHBOARD_PORT || 4174),
  rootDir
});
