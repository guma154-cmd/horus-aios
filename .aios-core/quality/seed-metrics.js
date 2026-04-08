'use strict';

const { MetricsCollector } = require('./metrics-collector');

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomBool(probability) {
  return Math.random() < probability;
}

function generateSeedData(options = {}) {
  const days = Number(options.days || 30);
  const runsPerDay = Number(options.runsPerDay || 8);
  const weekendReduction = options.weekendReduction !== false;

  const base = {
    retentionDays: 30,
    lastUpdated: new Date().toISOString(),
    history: [],
    trends: {
      passRates: [],
      autoCatchRate: [],
    },
  };
  // Avoid direct use of private APIs; build through record-style rows then recalc.
  const now = new Date();

  for (let d = days - 1; d >= 0; d -= 1) {
    const day = new Date(now);
    day.setDate(now.getDate() - d);
    const weekday = day.getDay();
    const factor = weekendReduction && (weekday === 0 || weekday === 6) ? 0.4 : 1;
    const dayRuns = Math.max(1, Math.round(runsPerDay * factor));

    for (let i = 0; i < dayRuns; i += 1) {
      const layer = randomInt(1, 3);
      const durationMs = randomInt(200, 7000);
      const findingsCount = layer === 2 ? randomInt(0, 5) : randomInt(0, 2);
      const passProb = layer === 1 ? 0.9 : layer === 2 ? 0.8 : 0.95;
      const passed = randomBool(passProb) && findingsCount < 4;

      const runTime = new Date(day);
      runTime.setHours(randomInt(8, 20), randomInt(0, 59), randomInt(0, 59), 0);

      const row = {
        timestamp: runTime.toISOString(),
        layer,
        passed,
        durationMs,
        findingsCount,
        metadata: { triggeredBy: 'seed' },
        coderabbit: null,
        quinn: null,
      };

      if (layer === 2) {
        const critical = randomInt(0, 1);
        const high = randomInt(0, 2);
        const medium = randomInt(0, 3);
        const low = randomInt(0, 4);
        row.coderabbit = {
          findingsCount: critical + high + medium + low,
          severityBreakdown: { critical, high, medium, low },
        };
        const categories = ['security', 'performance', 'readability', 'tests', 'architecture'];
        row.quinn = {
          findingsCount: randomInt(0, 3),
          topCategories: categories.sort(() => 0.5 - Math.random()).slice(0, randomInt(1, 3)),
        };
      }
      base.history.push(row);
    }
  }

  // Reuse collector internals via public record path by writing final shape manually.
  const normalized = {
    retentionDays: 30,
    history: base.history.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp)),
    lastUpdated: new Date().toISOString(),
    layers: {
      layer1: { passRate: 0, avgTimeMs: 0, totalRuns: 0, lastRun: null },
      layer2: {
        passRate: 0, avgTimeMs: 0, totalRuns: 0, lastRun: null, autoCatchRate: 0,
        coderabbit: { active: false, findingsCount: 0, severityBreakdown: { critical: 0, high: 0, medium: 0, low: 0 } },
        quinn: { findingsCount: 0, topCategories: [] },
      },
      layer3: { passRate: 0, avgTimeMs: 0, totalRuns: 0, lastRun: null },
    },
    trends: {
      passRates: [],
      autoCatchRate: [],
    },
  };

  for (const n of [1, 2, 3]) {
    const key = `layer${n}`;
    const rows = normalized.history.filter((r) => r.layer === n);
    if (rows.length === 0) continue;
    const passRate = rows.filter((r) => r.passed).length / rows.length;
    const avgTime = rows.reduce((a, r) => a + r.durationMs, 0) / rows.length;
    normalized.layers[key].passRate = clamp(passRate, 0, 1);
    normalized.layers[key].avgTimeMs = Math.round(avgTime);
    normalized.layers[key].totalRuns = rows.length;
    normalized.layers[key].lastRun = rows[rows.length - 1].timestamp;
  }

  const layer2Rows = normalized.history.filter((r) => r.layer === 2);
  if (layer2Rows.length > 0) {
    normalized.layers.layer2.autoCatchRate = layer2Rows.filter((r) => r.findingsCount > 0).length / layer2Rows.length;
    normalized.layers.layer2.coderabbit.active = true;
    for (const row of layer2Rows) {
      if (row.coderabbit) {
        normalized.layers.layer2.coderabbit.findingsCount += row.coderabbit.findingsCount || 0;
        const sb = row.coderabbit.severityBreakdown || {};
        normalized.layers.layer2.coderabbit.severityBreakdown.critical += sb.critical || 0;
        normalized.layers.layer2.coderabbit.severityBreakdown.high += sb.high || 0;
        normalized.layers.layer2.coderabbit.severityBreakdown.medium += sb.medium || 0;
        normalized.layers.layer2.coderabbit.severityBreakdown.low += sb.low || 0;
      }
      if (row.quinn) {
        normalized.layers.layer2.quinn.findingsCount += row.quinn.findingsCount || 0;
      }
    }
  }

  return normalized;
}

async function seedMetrics(options = {}) {
  const collector = new MetricsCollector();
  const seeded = generateSeedData(options);

  const fs = require('fs');
  const path = require('path');
  const file = path.join(process.cwd(), '.aios', 'data', 'quality-metrics.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(seeded, null, 2), 'utf8');

  return collector.getMetrics();
}

module.exports = {
  generateSeedData,
  seedMetrics,
};
