'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { DashboardRuntime } = require('../camera-watchdog/src/runtime/dashboardRuntime');
const VIEW_ROUTES = new Set(['/','/dashboard','/cameras','/incidents','/watchdog','/events','/settings']);

function getContentType(filePath) {
  if (filePath.endsWith('.html')) return 'text/html; charset=utf-8';
  if (filePath.endsWith('.css')) return 'text/css; charset=utf-8';
  if (filePath.endsWith('.js')) return 'application/javascript; charset=utf-8';
  if (filePath.endsWith('.json')) return 'application/json; charset=utf-8';
  return 'text/plain; charset=utf-8';
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1_000_000) reject(new Error('payload_too_large'));
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try {
        resolve(JSON.parse(data));
      } catch {
        reject(new Error('invalid_json'));
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function getActorContext(req) {
  return {
    actor: req.headers['x-actor'] || 'api',
    ip: req.socket?.remoteAddress || null
  };
}

function isAuthorizedRequest(req) {
  const expectedToken = process.env.OPS_API_TOKEN || '';
  if (!expectedToken) return true;
  const headerToken = req.headers['x-ops-token'];
  if (typeof headerToken === 'string' && headerToken === expectedToken) return true;
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    return bearer === expectedToken;
  }
  return false;
}

function requireOpsAuth(req, res) {
  if (isAuthorizedRequest(req)) return true;
  sendJson(res, 401, {
    error: 'unauthorized',
    message: 'Provide a valid x-ops-token header for this operation.'
  });
  return false;
}

function startServer({ port = 4174, rootDir, runtimeOptions = {} }) {
  const runtime = new DashboardRuntime(runtimeOptions);
  const server = http.createServer((req, res) => {
    const parsedUrl = new URL(req.url || '/', 'http://localhost');
    const pathname = parsedUrl.pathname;

    if (pathname === '/api/health') {
      const health = runtime.getRuntimeHealth();
      sendJson(res, 200, {
        status: 'ok',
        service: '4bpm-dashboard-api',
        opsAuthEnabled: Boolean(process.env.OPS_API_TOKEN),
        ...health
      });
      return;
    }

    if (pathname === '/api/dashboard') {
      const snapshot = runtime.getSnapshot({
        skipCycle: parsedUrl.searchParams.get('skip_cycle') === '1'
      });
      sendJson(res, 200, snapshot);
      return;
    }

    if (pathname === '/api/observability' && req.method === 'GET') {
      const snapshot = runtime.getObservabilitySnapshot({
        skipCycle: parsedUrl.searchParams.get('skip_cycle') === '1'
      });
      sendJson(res, 200, snapshot);
      return;
    }

    if (pathname === '/api/cameras' && req.method === 'GET') {
      sendJson(res, 200, { cameras: runtime.listCameras() });
      return;
    }

    if (pathname === '/api/camera-profiles' && req.method === 'GET') {
      sendJson(res, 200, { profiles: runtime.listProfiles() });
      return;
    }

    if (pathname === '/api/audit/events' && req.method === 'GET') {
      const limit = Number(parsedUrl.searchParams.get('limit') || 100);
      const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.min(limit, 500) : 100;
      sendJson(res, 200, { events: runtime.listRecentAuditEvents(safeLimit) });
      return;
    }

    if (pathname === '/api/settings/notifications' && req.method === 'GET') {
      sendJson(res, 200, runtime.getNotificationSettings());
      return;
    }

    if (pathname === '/api/settings/notifications/telegram' && req.method === 'POST') {
      if (!requireOpsAuth(req, res)) return;
      readJsonBody(req)
        .then((body) => {
          const result = runtime.updateTelegramSettings(body, getActorContext(req));
          if (!result.success) {
            sendJson(res, 400, result);
            return;
          }
          sendJson(res, 200, result);
        })
        .catch((error) => {
          sendJson(res, 400, { error: error.message });
        });
      return;
    }

    if (pathname === '/api/ops/backup' && req.method === 'GET') {
      if (!requireOpsAuth(req, res)) return;
      sendJson(res, 200, runtime.getRuntimeBackup());
      return;
    }

    if (pathname === '/api/ops/restore' && req.method === 'POST') {
      if (!requireOpsAuth(req, res)) return;
      readJsonBody(req)
        .then((body) => {
          const result = runtime.restoreRuntimeBackup(body);
          if (!result.success) {
            sendJson(res, 400, result);
            return;
          }
          sendJson(res, 200, result);
        })
        .catch((error) => {
          sendJson(res, 400, { error: error.message });
        });
      return;
    }

    if (pathname === '/api/alerts/telegram/test' && req.method === 'POST') {
      if (!requireOpsAuth(req, res)) return;
      readJsonBody(req)
        .then(async (body) => {
          const result = await runtime.sendTelegramTest({
            ...body,
            ...getActorContext(req)
          });
          sendJson(res, result.success ? 200 : 400, result);
        })
        .catch((error) => {
          sendJson(res, 400, { error: error.message });
        });
      return;
    }

    if (pathname === '/api/cameras' && req.method === 'POST') {
      if (!requireOpsAuth(req, res)) return;
      readJsonBody(req)
        .then((body) => {
          if (!body.name || !body.ip || !body.login || !body.password) {
            sendJson(res, 400, { error: 'name_ip_login_password_required' });
            return;
          }
          if (body.validate_before_save === true) {
            const validation = runtime.evaluateConnectivityForSave(body);
            if (!validation.valid) {
              sendJson(res, 422, { error: 'connectivity_validation_failed', validation: validation.result });
              return;
            }
          }
          const saved = runtime.upsertCamera(body, getActorContext(req));
          sendJson(res, 201, { camera: saved });
        })
        .catch((error) => {
          sendJson(res, 400, { error: error.message });
        });
      return;
    }

    if (pathname === '/api/cameras/test-connectivity' && req.method === 'POST') {
      readJsonBody(req)
        .then((body) => {
          if (!body.ip) {
            sendJson(res, 400, { error: 'ip_required' });
            return;
          }
          const result = runtime.testCameraConnectivity(body);
          sendJson(res, 200, result);
        })
        .catch((error) => {
          sendJson(res, 400, { error: error.message });
        });
      return;
    }

    if (pathname.startsWith('/api/cameras/') && pathname.endsWith('/manual-reboot') && req.method === 'POST') {
      if (!requireOpsAuth(req, res)) return;
      const parts = pathname.split('/');
      const cameraId = parts[3];
      const result = runtime.manualReboot(cameraId, getActorContext(req));
      if (!result.success) {
        sendJson(res, 404, result);
        return;
      }
      sendJson(res, 200, result);
      return;
    }

    if (pathname.startsWith('/api/cameras/') && pathname.endsWith('/maintenance') && req.method === 'POST') {
      if (!requireOpsAuth(req, res)) return;
      const parts = pathname.split('/');
      const cameraId = parts[3];
      readJsonBody(req)
        .then((body) => {
          const updated = runtime.setCameraMaintenance(cameraId, Boolean(body.enabled), getActorContext(req));
          if (!updated) {
            sendJson(res, 404, { error: 'camera_not_found' });
            return;
          }
          sendJson(res, 200, { camera: updated });
        })
        .catch((error) => {
          sendJson(res, 400, { error: error.message });
        });
      return;
    }

    if (pathname.startsWith('/api/cameras/') && req.method === 'DELETE') {
      if (!requireOpsAuth(req, res)) return;
      const parts = pathname.split('/');
      const cameraId = parts[3];
      const deleted = runtime.deleteCamera(cameraId, getActorContext(req));
      if (!deleted) {
        sendJson(res, 404, { error: 'camera_not_found' });
        return;
      }
      sendJson(res, 200, { success: true, cameraId });
      return;
    }

    const requested = VIEW_ROUTES.has(pathname) ? '/index.html' : pathname;
    const targetPath = path.join(rootDir, path.normalize(requested));

    if (!targetPath.startsWith(rootDir)) {
      res.statusCode = 403;
      res.end('Forbidden');
      return;
    }

    fs.readFile(targetPath, (err, content) => {
      if (err) {
        res.statusCode = 404;
        res.end('Not Found');
        return;
      }
      res.setHeader('Content-Type', getContentType(targetPath));
      res.end(content);
    });
  });

  server.listen(port, () => {
    console.log(`4BPM dashboard preview running at http://localhost:${port}`);
  });

  return server;
}

module.exports = { startServer };
