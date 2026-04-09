'use strict';

const { evaluateWatchdog } = require('./watchdogEngine');

function runPhase1Cycle({
  cameras,
  probe,
  recoveryClient,
  notifier,
  store,
  now = new Date()
}) {
  const results = [];

  for (const camera of cameras) {
    const icmpSample = probe.check(camera);
    const protocolSample = typeof probe.getProtocolSample === 'function' ? probe.getProtocolSample(camera.id) : null;
    const result = evaluateWatchdog({
      camera,
      icmpSample,
      protocolSample,
      now,
      recoveryClient,
      notifier,
      store
    });
    store.saveTelemetrySample({
      cameraId: camera.id,
      observedAt: now.toISOString(),
      ...icmpSample
    });

    results.push({
      cameraId: camera.id,
      cameraName: camera.name,
      sample: result.sample,
      status: result.status.state,
      incidentType: result.incident ? result.incident.type : null,
      actionStatus: result.action ? result.action.status : null
    });
  }

  return {
    ranAt: now.toISOString(),
    results
  };
}

module.exports = { runPhase1Cycle };
