'use strict';

const { buildWatchdogTelegramMessage } = require('./notifiers/telegramMessageFormatter');

const CAMERA_STATES = {
  ONLINE: 'online',
  OFFLINE: 'offline',
  IN_RECOVERY: 'em_recuperacao',
  MAINTENANCE: 'manutencao',
  CRITICAL_FAILURE: 'falha_critica'
};

function createDefaultStatus(nowIso) {
  return {
    state: CAMERA_STATES.ONLINE,
    failureStreak: 0,
    autoRebootAttempts: 0,
    cooldownUntil: null,
    lastFailureAt: null,
    lastRecoveryAttemptAt: null,
    updatedAt: nowIso
  };
}

function evaluateWatchdog({
  camera,
  icmpSample,
  protocolSample,
  now,
  recoveryClient,
  notifier,
  store
}) {
  const nowIso = now.toISOString();
  const watchdog = camera.watchdog || {};
  const mode = watchdog.mode || 'alert_only';
  const confirmFailures = watchdog.confirmFailures ?? 2;
  const cooldownMs = watchdog.cooldownMs ?? 300000;
  const maxAutoReboots = watchdog.maxAutoReboots ?? 2;

  const current = store.getStatus(camera.id) || createDefaultStatus(nowIso);
  const next = { ...current, updatedAt: nowIso };

  if (camera.maintenanceMode) {
    next.state = CAMERA_STATES.MAINTENANCE;
    next.failureStreak = 0;
    store.saveStatus(camera.id, next);
    return { incident: null, action: null, status: next, sample: icmpSample };
  }

  if (!watchdog.enabled) {
    store.saveStatus(camera.id, next);
    return { incident: null, action: null, status: next, sample: icmpSample };
  }

  if (icmpSample.ok) {
    const wasOffline = current.state === CAMERA_STATES.OFFLINE || current.state === CAMERA_STATES.IN_RECOVERY;
    next.state = CAMERA_STATES.ONLINE;
    next.failureStreak = 0;
    next.autoRebootAttempts = 0;
    next.cooldownUntil = null;
    if (wasOffline) {
      const normalized = {
        id: `incident-normalized-${camera.id}-${now.getTime()}`,
        cameraId: camera.id,
        type: 'service_normalized',
        severity: 'info',
        source: 'icmp',
        observedAt: nowIso
      };
      store.saveIncident(normalized);
      const note = buildWatchdogTelegramMessage(camera, normalized, null);
      notifier.send(note);
      store.saveNotification(note);
      store.saveStatus(camera.id, next);
      return { incident: normalized, action: null, status: next, sample: icmpSample };
    }

    store.saveStatus(camera.id, next);
    return { incident: null, action: null, status: next, sample: icmpSample };
  }

  next.failureStreak = current.failureStreak + 1;
  next.lastFailureAt = nowIso;

  if (next.failureStreak < confirmFailures) {
    next.state = CAMERA_STATES.OFFLINE;
    store.saveStatus(camera.id, next);
    return { incident: null, action: null, status: next, sample: icmpSample };
  }

  next.state = CAMERA_STATES.OFFLINE;

  const incident = {
    id: `incident-${camera.id}-${now.getTime()}`,
    cameraId: camera.id,
    type: 'camera_offline_confirmed',
    severity: 'high',
    source: 'icmp',
    observedAt: nowIso,
    symptoms: ['icmp_failure'],
    failureStreak: next.failureStreak
  };

  store.saveIncident(incident);

  let action = null;
  const eligibility = buildRecoveryEligibility({
    camera,
    mode,
    maxAutoReboots,
    now,
    nextStatus: next,
    protocolSample
  });

  if (eligibility.canAutoRecover) {
    const recovery = recoveryClient.reboot(camera);
    next.lastRecoveryAttemptAt = nowIso;
    next.autoRebootAttempts += 1;
    next.cooldownUntil = new Date(now.getTime() + cooldownMs).toISOString();
    next.state = recovery.success ? CAMERA_STATES.IN_RECOVERY : CAMERA_STATES.CRITICAL_FAILURE;

    action = {
      id: `action-${camera.id}-${now.getTime()}`,
      cameraId: camera.id,
      type: 'auto_reboot_via_cgi',
      status: recovery.success ? 'executed' : 'failed',
      reason: recovery.success ? 'offline_confirmed' : 'recovery_command_failed',
      attemptedAt: nowIso,
      attemptNumber: next.autoRebootAttempts
    };
  } else {
    action = {
      id: `action-${camera.id}-${now.getTime()}`,
      cameraId: camera.id,
      type: 'auto_reboot_via_cgi',
      status: 'blocked',
      reason: eligibility.reason,
      attemptedAt: nowIso,
      attemptNumber: next.autoRebootAttempts
    };
  }

  store.saveWatchdogAction(action);
  const note = buildWatchdogTelegramMessage(camera, incident, action);
  notifier.send(note);
  store.saveNotification(note);
  store.saveStatus(camera.id, next);

  return { incident, action, status: next, sample: icmpSample };
}

function buildRecoveryEligibility({ camera, mode, maxAutoReboots, now, nextStatus, protocolSample }) {
  const supportsCgi = Boolean(camera.capabilities && camera.capabilities.supports_cgi);
  const cooldownActive = nextStatus.cooldownUntil && new Date(nextStatus.cooldownUntil) > now;
  const attemptsExceeded = nextStatus.autoRebootAttempts >= maxAutoReboots;
  const hasRecoveryEndpoint = Boolean(String(camera.recovery?.cgiRebootEndpoint || '').trim());
  const hasCameraCredentials = Boolean(String(camera.login || '').trim() && String(camera.password || '').trim());
  const protocolsStillResponding = hasResponsiveProtocol(camera, protocolSample);
  const reason = detectBlockedReason({
    mode,
    supportsCgi,
    cooldownActive,
    attemptsExceeded,
    hasRecoveryEndpoint,
    hasCameraCredentials,
    protocolsStillResponding
  });

  return {
    canAutoRecover: !reason,
    reason
  };
}

function hasResponsiveProtocol(camera, protocolSample) {
  if (!protocolSample) return false;

  const supportsRtsp = Boolean(camera.capabilities?.supports_rtsp_main);
  const supportsOnvif = Boolean(camera.capabilities?.supports_onvif);
  const supportsSnmp = Boolean(camera.capabilities?.supports_snmp);

  return Boolean(
    (supportsRtsp && protocolSample.rtsp) ||
      (supportsOnvif && protocolSample.onvif) ||
      (supportsSnmp && protocolSample.snmp)
  );
}

function detectBlockedReason({
  mode,
  supportsCgi,
  cooldownActive,
  attemptsExceeded,
  hasRecoveryEndpoint,
  hasCameraCredentials,
  protocolsStillResponding
}) {
  if (mode !== 'auto_recovery') return 'watchdog_mode_alert_only';
  if (!supportsCgi) return 'cgi_not_supported';
  if (!hasRecoveryEndpoint) return 'missing_recovery_endpoint';
  if (!hasCameraCredentials) return 'missing_camera_credentials';
  if (protocolsStillResponding) return 'camera_partially_available';
  if (cooldownActive) return 'camera_in_cooldown';
  if (attemptsExceeded) return 'max_auto_reboots_reached';
  return null;
}

module.exports = {
  CAMERA_STATES,
  evaluateWatchdog
};
