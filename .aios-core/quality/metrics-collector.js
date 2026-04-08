'use strict';

const fs = require('fs');
const path = require('path');

class MetricsCollector {
  constructor(options = {}) {
    this.retentionDays = Number(options.retentionDays || 30);
    this.metricsFile = path.join(process.cwd(), '.aios', 'data', 'quality-metrics.json');
  }

  async getMetrics() {
    const data = this.#load();
    return this.#recalculate(data);
  }

  async recordRun(layer, result = {}) {
    if (![1, 2, 3].includes(Number(layer))) {
      throw new Error('Layer must be 1, 2, or 3');
    }
    const data = this.#load();
    const run = this.#normalizeRun(layer, result);
    data.history.push(run);
    const next = this.#recalculate(data);
    this.#save(next);
    return run;
  }

  async recordPRReview(result = {}) {
    return this.recordRun(2, result);
  }

  async cleanup() {
    const data = this.#load();
    const cutoff = Date.now() - this.retentionDays * 24 * 60 * 60 * 1000;
    const before = data.history.length;
    data.history = data.history.filter((r) => new Date(r.timestamp).getTime() > cutoff);
    const next = this.#recalculate(data);
    this.#save(next);
    return before - next.history.length;
  }

  async export(format = 'json') {
    const metrics = await this.getMetrics();
    if (format === 'csv') {
      const lines = ['timestamp,layer,passed,durationMs,findingsCount'];
      for (const r of metrics.history) {
        lines.push([r.timestamp, r.layer, r.passed, r.durationMs, r.findingsCount].join(','));
      }
      return lines.join('\n');
    }
    return JSON.stringify(metrics, null, 2);
  }

  #normalizeRun(layer, result) {
    return {
      timestamp: new Date().toISOString(),
      layer: Number(layer),
      passed: Boolean(result.passed),
      durationMs: Number(result.durationMs || 0),
      findingsCount: Number(result.findingsCount || 0),
      metadata: result.metadata || {},
      coderabbit: result.coderabbit || null,
      quinn: result.quinn || null,
    };
  }

  #load() {
    const base = this.#defaultMetrics();
    try {
      if (!fs.existsSync(this.metricsFile)) {
        return base;
      }
      const raw = fs.readFileSync(this.metricsFile, 'utf8');
      const parsed = JSON.parse(raw);
      return {
        ...base,
        ...parsed,
        history: Array.isArray(parsed.history) ? parsed.history : [],
      };
    } catch (_) {
      return base;
    }
  }

  #save(metrics) {
    const dir = path.dirname(this.metricsFile);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(this.metricsFile, JSON.stringify(metrics, null, 2), 'utf8');
  }

  #defaultMetrics() {
    return {
      retentionDays: this.retentionDays,
      lastUpdated: null,
      history: [],
      layers: {
        layer1: this.#blankLayer(),
        layer2: { ...this.#blankLayer(), autoCatchRate: 0, coderabbit: { active: false, findingsCount: 0, severityBreakdown: { critical: 0, high: 0, medium: 0, low: 0 } }, quinn: { findingsCount: 0, topCategories: [] } },
        layer3: this.#blankLayer(),
      },
      trends: {
        passRates: [],
        autoCatchRate: [],
      },
    };
  }

  #blankLayer() {
    return {
      passRate: 0,
      avgTimeMs: 0,
      totalRuns: 0,
      lastRun: null,
    };
  }

  #recalculate(metrics) {
    const next = this.#defaultMetrics();
    next.retentionDays = this.retentionDays;
    next.history = [...metrics.history].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
    next.lastUpdated = new Date().toISOString();

    for (const layerNum of [1, 2, 3]) {
      const key = `layer${layerNum}`;
      const rows = next.history.filter((r) => r.layer === layerNum);
      if (rows.length === 0) {
        continue;
      }
      const passed = rows.filter((r) => r.passed).length;
      const totalTime = rows.reduce((acc, r) => acc + Number(r.durationMs || 0), 0);
      next.layers[key].totalRuns = rows.length;
      next.layers[key].passRate = passed / rows.length;
      next.layers[key].avgTimeMs = Math.round(totalTime / rows.length);
      next.layers[key].lastRun = rows[rows.length - 1].timestamp;
    }

    const layer2Rows = next.history.filter((r) => r.layer === 2);
    if (layer2Rows.length > 0) {
      const blocked = layer2Rows.filter((r) => Number(r.findingsCount || 0) > 0).length;
      next.layers.layer2.autoCatchRate = blocked / layer2Rows.length;
      const crRows = layer2Rows.filter((r) => r.coderabbit);
      if (crRows.length > 0) {
        next.layers.layer2.coderabbit.active = true;
        next.layers.layer2.coderabbit.findingsCount = crRows.reduce((a, r) => a + Number(r.coderabbit.findingsCount || 0), 0);
        next.layers.layer2.coderabbit.severityBreakdown = crRows.reduce((acc, r) => {
          const s = r.coderabbit.severityBreakdown || {};
          acc.critical += Number(s.critical || 0);
          acc.high += Number(s.high || 0);
          acc.medium += Number(s.medium || 0);
          acc.low += Number(s.low || 0);
          return acc;
        }, { critical: 0, high: 0, medium: 0, low: 0 });
      }
      const qRows = layer2Rows.filter((r) => r.quinn);
      if (qRows.length > 0) {
        next.layers.layer2.quinn.findingsCount = qRows.reduce((a, r) => a + Number(r.quinn.findingsCount || 0), 0);
        const categories = new Set();
        for (const row of qRows) {
          for (const c of row.quinn.topCategories || []) {
            categories.add(c);
          }
        }
        next.layers.layer2.quinn.topCategories = [...categories].slice(0, 5);
      }
    }

    next.trends.passRates = this.#buildDailyTrend(next.history, (rows) => rows.filter((r) => r.passed).length / rows.length);
    next.trends.autoCatchRate = this.#buildDailyTrend(
      layer2Rows,
      (rows) => rows.filter((r) => Number(r.findingsCount || 0) > 0).length / rows.length,
    );
    return next;
  }

  #buildDailyTrend(rows, metricFn) {
    const byDay = new Map();
    for (const row of rows) {
      const day = String(row.timestamp || '').slice(0, 10);
      if (!day) continue;
      if (!byDay.has(day)) byDay.set(day, []);
      byDay.get(day).push(row);
    }
    return [...byDay.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([date, group]) => ({ date, value: metricFn(group) || 0 }));
  }
}

module.exports = {
  MetricsCollector,
};
