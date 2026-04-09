'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const indexHtml = fs.readFileSync(path.resolve(__dirname, '../packages/camera-dashboard/web/index.html'), 'utf8');
const appJs = fs.readFileSync(path.resolve(__dirname, '../packages/camera-dashboard/web/app.js'), 'utf8');

for (const view of ['dashboard', 'cameras', 'incidents', 'watchdog', 'events', 'settings']) {
  const routePattern = new RegExp(`href="/${view}"[^>]*data-view="${view}"|data-view="${view}"[^>]*href="/${view}"`);
  assert.match(indexHtml, routePattern, `missing sidebar route for ${view}`);
}

assert.match(indexHtml, /data-nav-views="settings"/, 'missing settings view container');
assert.match(indexHtml, /data-ui-action="open-camera-modal"/, 'missing camera registration action');
assert.match(indexHtml, /id="telegram-settings-form"/, 'missing telegram settings form');
assert.match(indexHtml, /id="save-telegram-settings"/, 'missing telegram save action');
assert.match(indexHtml, /id="test-telegram-settings"/, 'missing telegram test action');
assert.doesNotMatch(indexHtml, /data-ui-action="test-telegram-alert"/, 'legacy telegram header action should not be rendered');
assert.doesNotMatch(indexHtml, /data-ui-action="set-ops-token"/, 'token action should not be rendered');
assert.match(indexHtml, /data-ui-action="toggle-side-nav"/, 'missing sidebar toggle action');
assert.match(indexHtml, /nav-item-abbr/, 'missing sidebar abbreviation for collapsed menu');
assert.match(appJs, /function syncViewFromLocation\(/, 'missing navigation sync function');
assert.match(appJs, /function openView\(/, 'missing route navigation function');
assert.match(appJs, /function applySidebarState\(/, 'missing sidebar state sync function');
assert.match(appJs, /function toggleSidebar\(/, 'missing sidebar toggle function');
assert.match(appJs, /function renderNotificationSettings\(/, 'missing notification settings renderer');
assert.match(appJs, /async function saveTelegramSettings\(/, 'missing telegram save handler');
assert.match(appJs, /async function testTelegramSettings\(/, 'missing telegram test handler');
assert.match(appJs, /window\.addEventListener\('popstate', syncViewFromLocation\)/, 'missing popstate listener');
assert.match(appJs, /window\.addEventListener\('hashchange', syncViewFromLocation\)/, 'missing hashchange listener');

console.log('dashboard-navigation tests: ok');
