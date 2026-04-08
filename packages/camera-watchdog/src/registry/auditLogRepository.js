'use strict';

const fs = require('node:fs');
const path = require('node:path');

class AuditLogRepository {
  constructor(options = {}) {
    this.filePath = options.filePath || path.resolve(process.cwd(), '.aios/audit-events.json');
    this.maxEvents = Number(options.maxEvents || process.env.AUDIT_MAX_EVENTS || 5000);
    this.ensureStore();
  }

  ensureStore() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    if (!fs.existsSync(this.filePath)) {
      fs.writeFileSync(this.filePath, '[]', 'utf8');
    }
  }

  readAll() {
    try {
      const raw = fs.readFileSync(this.filePath, 'utf8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  writeAll(events) {
    fs.writeFileSync(this.filePath, JSON.stringify(events, null, 2), 'utf8');
  }

  append(event) {
    const events = this.readAll();
    const capped = [...events, { ...event }].slice(-this.maxEvents);
    this.writeAll(capped);
  }

  listRecent(limit = 100) {
    const max = Math.max(Number(limit) || 100, 1);
    return this.readAll().slice(-max).reverse();
  }
}

module.exports = { AuditLogRepository };

