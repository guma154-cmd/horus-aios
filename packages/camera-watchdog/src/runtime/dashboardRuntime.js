'use strict';

const { InMemoryStore } = require('../inMemoryStore');
const { CgiRecoveryClient } = require('../recovery/cgiRecoveryClient');
const { TelegramNotifier } = require('../notifiers/telegramNotifier');
const { runPhase1Cycle } = require('../runPhase1');
const { CAMERA_STATES } = require('../watchdogEngine');
const { ProtocolProbe } = require('./protocolProbe');
const { CameraRegistry } = require('../registry/cameraRegistry');
const {
  listCameraModelProfiles,
  findCameraModelProfile,
  findCameraModelProfileByDeviceInformation
} = require('../registry/cameraModelProfiles');
const { AuditLogRepository } = require('../registry/auditLogRepository');
const { RuntimeStateRepository } = require('../registry/runtimeStateRepository');
const { OpsSettingsRepository } = require('../registry/opsSettingsRepository');
const {
  normalizeMode,
  parsePorts,
  inspectStreamCamera,
  runStreamDiagnostics
} = require('../diagnostics/streamDiagnostics');
const { resolveCameraSnmpConfig, hasSnmpCredentials } = require('../protocols/snmpProbe');
const { buildTelegramTestMessage } = require('../notifiers/telegramMessageFormatter');

function shouldEnableSnmp(capabilities = {}, resolvedSnmp = {}) {
  return Boolean(capabilities?.supports_snmp || hasSnmpCredentials(resolvedSnmp));
}

function normalizeCameraSnmpConfig(camera = {}) {
  const resolvedSnmp = resolveCameraSnmpConfig(camera);
  const supportsSnmp = shouldEnableSnmp(camera.capabilities, resolvedSnmp);
  return {
    ...camera,
    snmp: supportsSnmp ? resolvedSnmp : null,
    capabilities: {
      ...(camera.capabilities || {}),
      supports_snmp: supportsSnmp
    }
  };
}

function cameraStatusFromState(state, sample, protocols) {
  if (state === CAMERA_STATES.IN_RECOVERY) return 'recovering';
  if (state === CAMERA_STATES.OFFLINE || state === CAMERA_STATES.CRITICAL_FAILURE) return 'critical';
  if (sample?.ok && protocols && (!protocols.rtsp || !protocols.onvif)) return 'unstable';
  if (sample && sample.ok && sample.packetLoss >= 0.05) return 'unstable';
  if (sample && sample.ok && (sample.packetLoss > 0 || (sample.latencyMs || 0) > 12)) return 'degraded';
  return 'operational';
}

function healthFrom(status, sample) {
  if (status === 'critical') return 33;
  if (status === 'recovering') return 48;
  if (status === 'unstable') return 64;
  if (status === 'degraded') return 74;
  return 95 - Math.min(Math.round((sample?.latencyMs || 0) / 3), 10);
}

class DashboardRuntime {
  constructor(options = {}) {
    this.registry = new CameraRegistry();
    this.store = new InMemoryStore();
    this.auditLog = new AuditLogRepository();
    this.runtimeStateRepo = new RuntimeStateRepository();
    this.opsSettingsRepo = options.opsSettingsRepo || new OpsSettingsRepository();
    const telegramSettings = this.opsSettingsRepo.getTelegram();
    this.notifier = options.notifier || new TelegramNotifier(telegramSettings);
    this.recoveryClient = new CgiRecoveryClient();
    this.probe = options.protocolProbe || new ProtocolProbe(options.protocolProbeOptions);
    this.inspectStreamCamera = options.inspectStreamCamera || inspectStreamCamera;
    this.findCameraModelProfileByDeviceInformation =
      options.findCameraModelProfileByDeviceInformation || findCameraModelProfileByDeviceInformation;
    this.streamDiagnosticsRunner = options.streamDiagnosticsRunner || runStreamDiagnostics;
    const ttlCandidate = Number(options.streamDiagnosticsTtlMs || process.env.OBSERVABILITY_STREAM_DIAG_TTL_MS || 30000);
    this.streamDiagnosticsTtlMs = Number.isFinite(ttlCandidate) && ttlCandidate > 0 ? ttlCandidate : 30000;
    this.lastCycleAt = 0;
    this.lastCycleDurationMs = 0;
    this.cycleCount = 0;
    this.startedAt = Date.now();
    this.minCycleMs = 3000;
    this.healthHistory = new Map();
    this.streamDiagnosticsCache = null;
    this.loadPersistedRuntimeState();
  }

  getRegisteredCameras() {
    return this.registry.list().map((camera) => normalizeCameraSnmpConfig(camera));
  }

  getRegisteredCameraById(cameraId) {
    const camera = this.registry.findById(cameraId);
    return camera ? normalizeCameraSnmpConfig(camera) : null;
  }

  loadPersistedRuntimeState() {
    const snapshot = this.runtimeStateRepo.read();
    this.store.importState(snapshot);
  }

  persistRuntimeState() {
    this.runtimeStateRepo.write(this.store.exportState());
  }

  ensureFreshCycle() {
    const now = Date.now();
    if (now - this.lastCycleAt < this.minCycleMs) return;
    const cycleStartedAt = Date.now();
    const cameras = this.getRegisteredCameras();
    runPhase1Cycle({
      cameras,
      probe: this.probe,
      recoveryClient: this.recoveryClient,
      notifier: this.notifier,
      store: this.store,
      now: new Date(now)
    });
    this.lastCycleDurationMs = Date.now() - cycleStartedAt;
    this.cycleCount += 1;
    this.lastCycleAt = now;
    this.persistRuntimeState();
  }

  getSnapshot(options = {}) {
    if (!options.skipCycle) this.ensureFreshCycle();
    const registryCameras = this.getRegisteredCameras();
    const cameras = registryCameras.map((camera) => {
      const status = this.store.getStatus(camera.id);
      const telemetry = this.store.getLatestTelemetryByCameraId(camera.id);
      const protocols = this.probe.getProtocolSample(camera.id);
      const uiStatus = cameraStatusFromState(status?.state, telemetry, protocols);
      const health = healthFrom(uiStatus, telemetry);
      const history = this.healthHistory.get(camera.id) || [];
      const nextHistory = [...history, health].slice(-6);
      this.healthHistory.set(camera.id, nextHistory);

      const lastIncident = [...this.store.incidents].reverse().find((incident) => incident.cameraId === camera.id);
      const lastAction = [...this.store.watchdogActions].reverse().find((action) => action.cameraId === camera.id);

      return {
        id: camera.id,
        name: camera.name,
        ip: camera.ip,
        status: uiStatus,
        health,
        ping: telemetry?.ok ? `${telemetry.latencyMs}ms` : 'timeout',
        loss: telemetry?.ok ? `${Math.round((telemetry.packetLoss || 0) * 100)}%` : '100%',
        latency: telemetry?.ok ? `${telemetry.latencyMs}ms` : '--',
        rtsp: Boolean(protocols?.rtsp),
        onvif: Boolean(protocols?.onvif),
        snmp: Boolean(protocols?.snmp),
        watchdog: status?.state === CAMERA_STATES.IN_RECOVERY ? 'Recovering' : 'Ativo',
        lastEvent: lastIncident ? `${lastIncident.type} às ${lastIncident.observedAt}` : 'Sem incidentes recentes',
        lastReboot: lastAction?.attemptedAt || 'N/A',
        trend: nextHistory
      };
    });

    const incidents = this.store.incidents.slice(-8).reverse().map((incident) => ({
      severity: incident.severity === 'high' ? 'critical' : 'degraded',
      camera: registryCameras.find((camera) => camera.id === incident.cameraId)?.name || incident.cameraId,
      issue: incident.type,
      action: this.store.watchdogActions.find((action) => action.cameraId === incident.cameraId)?.status || 'none',
      time: new Date(incident.observedAt).toISOString().slice(11, 19)
    }));

    const events = this.store.notifications.slice(-10).reverse().map((notification) => ({
      time: new Date(notification.createdAt).toISOString().slice(11, 19),
      camera: registryCameras.find((camera) => camera.id === notification.cameraId)?.name || notification.cameraId,
      event: notification.title
    }));

    const watchdogHistory = this.store.watchdogActions.slice(-10).reverse().map((action) => ({
      time: new Date(action.attemptedAt).toISOString().slice(11, 19),
      camera: registryCameras.find((camera) => camera.id === action.cameraId)?.name || action.cameraId,
      action: action.type,
      result: action.status === 'executed' ? 'Executado' : `Bloqueado: ${action.reason}`
    }));

    const kpis = [
      { label: 'Total Câmeras', value: String(cameras.length) },
      { label: 'Operacionais', value: String(cameras.filter((camera) => camera.status === 'operational').length) },
      { label: 'Degradadas', value: String(cameras.filter((camera) => camera.status === 'degraded').length) },
      { label: 'Instáveis', value: String(cameras.filter((camera) => camera.status === 'unstable').length) },
      { label: 'Offline', value: String(cameras.filter((camera) => camera.status === 'critical').length) },
      { label: 'Incidentes Ativos', value: String(incidents.length) },
      { label: 'Em Recuperação', value: String(cameras.filter((camera) => camera.status === 'recovering').length) }
    ];

    return {
      generatedAt: new Date().toISOString(),
      kpis,
      cameras,
      incidents,
      events,
      watchdogHistory
    };
  }

  logAudit(action, target, metadata = {}) {
    const entry = {
      id: `audit-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      occurredAt: new Date().toISOString(),
      action,
      target,
      metadata
    };
    this.store.saveAuditEvent(entry);
    this.auditLog.append(entry);
  }

  listCameras() {
    return this.getRegisteredCameras();
  }

  upsertCamera(camera, options = {}) {
    const detectedProfile = camera.profile || null;
    const profile = camera.profileId ? findCameraModelProfile(camera.profileId) : null;
    const effectiveProfile = profile || detectedProfile;
    const resolvedSnmp = resolveCameraSnmpConfig(camera);
    const supportsSnmp = shouldEnableSnmp(camera.capabilities, resolvedSnmp);
    const defaultCapabilities = {
      supports_cgi: true,
      supports_rtsp_main: true,
      supports_onvif: true,
      supports_snmp: supportsSnmp
    };
    const normalized = {
      ...camera,
      id: camera.id || null,
      login: camera.login || effectiveProfile?.defaultLogin || '',
      password: camera.password || '',
      profileId: effectiveProfile?.profileId || camera.profileId || null,
      profile: effectiveProfile || null,
      rtspPort: camera.rtspPort || effectiveProfile?.rtspPort || 554,
      onvifPorts: camera.onvifPorts || effectiveProfile?.onvifPorts || [80, 8899],
      snmp: supportsSnmp ? resolvedSnmp : null,
      capabilities: {
        ...(effectiveProfile?.capabilities || defaultCapabilities),
        ...(camera.capabilities || {}),
        supports_snmp: supportsSnmp
      },
      recovery: {
        ...(effectiveProfile?.recovery || {}),
        ...(camera.recovery || { cgiRebootEndpoint: '/cgi-bin/magicBox.cgi?action=reboot' })
      }
    };
    const saved = this.registry.upsert(normalized);
    this.logAudit('camera_upsert', saved.id, {
      actor: options.actor || 'api',
      ip: options.ip || null
    });
    return saved;
  }

  listProfiles() {
    return listCameraModelProfiles();
  }

  getRuntimeHealth() {
    return {
      camerasConfigured: this.getRegisteredCameras().length,
      telegramEnabled: this.notifier.isConfigured(),
      cycleIntervalMs: this.minCycleMs,
      cycleCount: this.cycleCount,
      lastCycleDurationMs: this.lastCycleDurationMs,
      uptimeSec: Math.floor((Date.now() - this.startedAt) / 1000)
    };
  }

  getNotificationSettings() {
    const telegram = this.opsSettingsRepo.getTelegram();
    const effectiveTelegram = this.notifier.resolveConfig(telegram);
    return {
      telegram: {
        configured: this.notifier.isConfigured(telegram),
        botTokenConfigured: Boolean(effectiveTelegram.botToken),
        botTokenMasked: maskSecret(effectiveTelegram.botToken),
        chatId: effectiveTelegram.chatId || '',
        updatedAt: telegram.updatedAt || null
      }
    };
  }

  updateTelegramSettings(payload = {}, options = {}) {
    const current = this.opsSettingsRepo.getTelegram();
    const effectiveCurrent = this.notifier.resolveConfig(current);
    const requestedChatId = typeof payload.chatId === 'string' ? payload.chatId.trim() : effectiveCurrent.chatId;
    const requestedBotTokenRaw = typeof payload.botToken === 'string' ? payload.botToken.trim() : '';
    const shouldReset = payload.reset === true;
    const nextTelegram = shouldReset
      ? { botToken: '', chatId: '', updatedAt: new Date().toISOString() }
      : {
          botToken: requestedBotTokenRaw || effectiveCurrent.botToken,
          chatId: requestedChatId,
          updatedAt: new Date().toISOString()
        };

    if (!shouldReset && (!nextTelegram.botToken || !nextTelegram.chatId)) {
      return {
        success: false,
        error: 'telegram_bot_token_and_chat_id_required'
      };
    }

    const saved = this.opsSettingsRepo.setTelegram(nextTelegram);
    this.notifier.configure(saved);
    this.logAudit('telegram_settings_update', 'telegram', {
      actor: options.actor || 'api',
      ip: options.ip || null,
      configured: Boolean(saved.botToken && saved.chatId)
    });

    return {
      success: true,
      settings: this.getNotificationSettings()
    };
  }

  getStreamDiagnostics(options = {}) {
    const cameraIp = options.cameraIp || process.env.CAMERA_IP;
    const cameraLogin = options.cameraLogin || process.env.CAMERA_LOGIN;
    const cameraPassword = options.cameraPassword || process.env.CAMERA_PASSWORD;

    if (!cameraIp || !cameraLogin || !cameraPassword) {
      return {
        enabled: false,
        skipped: true,
        reason: 'camera_credentials_missing',
        generatedAt: new Date().toISOString()
      };
    }

    const mode = normalizeMode(options.mode || process.env.OBSERVABILITY_STREAM_DIAG_MODE || 'probe');
    const cacheKey = [
      cameraIp,
      cameraLogin,
      cameraPassword,
      mode,
      String(process.env.CAMERA_ONVIF_PORTS || '')
    ].join('|');
    const now = Date.now();
    if (
      this.streamDiagnosticsCache &&
      this.streamDiagnosticsCache.key === cacheKey &&
      now < this.streamDiagnosticsCache.expiresAt
    ) {
      return this.streamDiagnosticsCache.value;
    }

    const result = this.streamDiagnosticsRunner({
      mode,
      cameraIp,
      cameraLogin,
      cameraPassword,
      onvifPorts: parsePorts(process.env.CAMERA_ONVIF_PORTS)
    });

    const snapshot = {
      enabled: true,
      skipped: false,
      mode,
      ok: Boolean(result.ok),
      step: result.step,
      error: result.error || null,
      generatedAt: new Date().toISOString(),
      streamingUri: result.inspection?.streamingUri || null,
      deviceInformation: result.inspection?.deviceInformation || null,
      capabilities: result.inspection?.capabilities || null,
      profiles: result.inspection?.profiles || null,
      probe: result.probe
        ? {
            ok: Boolean(result.probe.ok),
            status: result.probe.status,
            timedOut: Boolean(result.probe.timedOut)
          }
        : null,
      play: result.play
        ? {
            ok: Boolean(result.play.ok),
            status: result.play.status,
            timedOut: Boolean(result.play.timedOut)
          }
        : null
    };

    this.streamDiagnosticsCache = {
      key: cacheKey,
      expiresAt: now + this.streamDiagnosticsTtlMs,
      value: snapshot
    };

    return snapshot;
  }

  getObservabilitySnapshot(options = {}) {
    if (!options.skipCycle) this.ensureFreshCycle();
    const cameras = this.getRegisteredCameras();
    const statusCounts = {
      operational: 0,
      degraded: 0,
      unstable: 0,
      recovering: 0,
      critical: 0
    };
    const protocolCounts = {
      rtspUp: 0,
      rtspDown: 0,
      onvifUp: 0,
      onvifDown: 0,
      snmpUp: 0,
      snmpDown: 0
    };
    const recentSamples = this.store.telemetrySamples.slice(-200);
    const latencySamples = recentSamples.filter((sample) => sample.ok).map((sample) => sample.latencyMs);

    cameras.forEach((camera) => {
      const status = this.store.getStatus(camera.id);
      const telemetry = this.store.getLatestTelemetryByCameraId(camera.id);
      const protocols = this.probe.getProtocolSample(camera.id);
      const uiStatus = cameraStatusFromState(status?.state, telemetry, protocols);
      if (statusCounts[uiStatus] !== undefined) statusCounts[uiStatus] += 1;

      if (protocols?.rtsp) protocolCounts.rtspUp += 1;
      else protocolCounts.rtspDown += 1;
      if (protocols?.onvif) protocolCounts.onvifUp += 1;
      else protocolCounts.onvifDown += 1;
      if (protocols?.snmp) protocolCounts.snmpUp += 1;
      else protocolCounts.snmpDown += 1;
    });

    const actions = this.store.watchdogActions;
    const incidents = this.store.incidents;
    const incidentsByType = {};
    incidents.forEach((incident) => {
      incidentsByType[incident.type] = (incidentsByType[incident.type] || 0) + 1;
    });

    const avgLatencyMs =
      latencySamples.length > 0
        ? Math.round(latencySamples.reduce((acc, value) => acc + value, 0) / latencySamples.length)
        : null;

    return {
      generatedAt: new Date().toISOString(),
      runtime: this.getRuntimeHealth(),
      cameras: {
        total: cameras.length,
        statusCounts
      },
      protocols: protocolCounts,
      watchdog: {
        totalActions: actions.length,
        executedActions: actions.filter((action) => action.status === 'executed').length,
        blockedActions: actions.filter((action) => action.status === 'blocked').length,
        failedActions: actions.filter((action) => action.status === 'failed').length,
        lastActionAt: actions.length > 0 ? actions[actions.length - 1].attemptedAt : null
      },
      incidents: {
        total: incidents.length,
        byType: incidentsByType
      },
      telemetry: {
        samplesAnalyzed: recentSamples.length,
        avgLatencyMs
      },
      streamDiagnostics: this.getStreamDiagnostics()
    };
  }

  async sendTelegramTest(payload = {}) {
    const overrideTelegram = sanitizeTelegramOverride(payload);
    const message = buildTelegramTestMessage(payload);
    const result = await this.notifier.sendAndWait(message, overrideTelegram);
    this.logAudit('telegram_test', payload.cameraName || 'ops-center', {
      actor: payload.actor || 'api',
      ip: payload.ip || null,
      telegramEnabled: this.notifier.isConfigured(overrideTelegram),
      success: Boolean(result?.success)
    });
    return {
      success: Boolean(result?.success),
      sentAt: message.createdAt,
      telegramEnabled: this.notifier.isConfigured(overrideTelegram),
      error: result?.error || null,
      settings: this.getNotificationSettings()
    };
  }

  testCameraConnectivity(payload) {
    const resolvedSnmp = resolveCameraSnmpConfig(payload);
    const supportsSnmp = shouldEnableSnmp(payload.capabilities, resolvedSnmp);
    const candidate = {
      id: payload.id || `temp-${Date.now()}`,
      name: payload.name || 'camera-temp',
      ip: payload.ip,
      login: payload.login || '',
      password: payload.password || '',
      rtspPort: payload.rtspPort || 554,
      onvifPorts: payload.onvifPorts || [80, 8899],
      snmp: supportsSnmp ? resolvedSnmp : null,
      capabilities: {
        supports_cgi: true,
        supports_rtsp_main: true,
        supports_onvif: true,
        ...(payload.capabilities || {}),
        supports_snmp: supportsSnmp
      }
    };
    const sample = this.probe.testConnectivity(candidate, { includeFallback: false });
    const inspection = sample.onvif
      ? this.inspectStreamCamera({
          cameraIp: candidate.ip,
          cameraLogin: candidate.login,
          cameraPassword: candidate.password,
          onvifPorts: candidate.onvifPorts
        })
      : null;
    const detectedProfile = inspection?.ok
      ? this.findCameraModelProfileByDeviceInformation(inspection.deviceInformation, {
          ip: candidate.ip,
          rtspPort: candidate.rtspPort,
          onvifPorts: candidate.onvifPorts,
          capabilities: candidate.capabilities
        })
      : null;

    return {
      camera: { id: candidate.id, name: candidate.name, ip: candidate.ip },
      observedAt: sample.observedAt,
      icmp: sample.icmp,
      protocols: {
        rtsp: sample.rtsp,
        onvif: sample.onvif,
        snmp: sample.snmp,
        snmpConfigured: Boolean(sample.snmpConfigured)
      },
      snmp: {
        configured: Boolean(sample.snmpConfigured),
        port: sample.snmpPort || candidate.snmp?.port || null,
        error: sample.snmpError || null
      },
      fallbackUsed: sample.fallbackUsed,
      inspection: inspection
        ? {
            ok: Boolean(inspection.ok),
            step: inspection.step,
            deviceInformation: inspection.deviceInformation,
            capabilities: inspection.capabilities,
            profiles: inspection.profiles,
            streamingUri: inspection.streamingUri || null
          }
        : null,
      detectedProfile: detectedProfile
        ? {
            profileId: detectedProfile.profileId,
            vendor: detectedProfile.vendor,
            model: detectedProfile.model,
            firmware: detectedProfile.firmware,
            capabilities: detectedProfile.capabilities,
            rtspPort: detectedProfile.rtspPort,
            onvifPorts: detectedProfile.onvifPorts,
            recovery: detectedProfile.recovery,
            detectedFrom: detectedProfile.detectedFrom || 'catalog'
          }
        : null
    };
  }

  manualReboot(cameraId, options = {}) {
    const camera = this.getRegisteredCameraById(cameraId);
    if (!camera) {
      return { success: false, error: 'camera_not_found' };
    }
    const nowIso = new Date().toISOString();
    const result = this.recoveryClient.reboot(camera);
    const action = {
      id: `manual-action-${cameraId}-${Date.now()}`,
      cameraId,
      type: 'manual_reboot_via_cgi',
      status: result.success ? 'executed' : 'failed',
      reason: result.success ? 'manual_request' : result.detail || 'manual_request_failed',
      attemptedAt: nowIso,
      attemptNumber: 0
    };
    this.store.saveWatchdogAction(action);
    this.store.saveNotification({
      cameraId,
      title: result.success ? 'AÇÃO MANUAL EXECUTADA' : 'AÇÃO MANUAL FALHOU',
      text: `${camera.name} (${camera.ip})`,
      createdAt: nowIso
    });
    this.logAudit('manual_reboot', cameraId, {
      actor: options.actor || 'api',
      ip: options.ip || null,
      success: result.success
    });
    this.persistRuntimeState();
    return { success: result.success, action };
  }

  deleteCamera(cameraId, options = {}) {
    const deleted = this.registry.deleteById(cameraId);
    if (deleted) {
      this.logAudit('camera_delete', cameraId, {
        actor: options.actor || 'api',
        ip: options.ip || null
      });
    }
    return deleted;
  }

  setCameraMaintenance(cameraId, enabled, options = {}) {
    const updated = this.registry.setMaintenance(cameraId, enabled);
    if (updated) {
      this.logAudit('camera_maintenance', cameraId, {
        actor: options.actor || 'api',
        ip: options.ip || null,
        enabled
      });
    }
    return updated ? normalizeCameraSnmpConfig(updated) : updated;
  }

  evaluateConnectivityForSave(payload) {
    const result = this.testCameraConnectivity(payload);
    const needsRtsp = Boolean(payload.capabilities?.supports_rtsp_main);
    const needsOnvif = Boolean(payload.capabilities?.supports_onvif);
    const valid =
      Boolean(result.icmp?.ok) &&
      (!needsRtsp || Boolean(result.protocols.rtsp)) &&
      (!needsOnvif || Boolean(result.protocols.onvif));
    return {
      valid,
      result
    };
  }

  listRecentAuditEvents(limit = 50) {
    return this.auditLog.listRecent(limit);
  }

  getRuntimeBackup() {
    return {
      generatedAt: new Date().toISOString(),
      cameras: this.registry.list(),
      settings: this.opsSettingsRepo.read(),
      runtime: this.store.exportState(),
      audit: this.auditLog.listRecent(500),
      observability: this.getObservabilitySnapshot({ skipCycle: true })
    };
  }

  restoreRuntimeBackup(payload) {
    const cameras = Array.isArray(payload?.cameras) ? payload.cameras : null;
    const settings = payload?.settings && typeof payload.settings === 'object' ? payload.settings : null;
    const runtime = payload?.runtime && typeof payload.runtime === 'object' ? payload.runtime : null;
    const audit = Array.isArray(payload?.audit) ? payload.audit : null;
    if (!cameras || !runtime || !audit) {
      return { success: false, error: 'invalid_backup_payload' };
    }

    this.registry.writeAll(cameras);
    if (settings) {
      this.opsSettingsRepo.write(settings);
      this.notifier.configure(this.opsSettingsRepo.getTelegram());
    }
    this.store.importState(runtime);
    this.runtimeStateRepo.write(this.store.exportState());
    this.auditLog.writeAll(audit);
    this.logAudit('runtime_restore', 'ops-backup', { actor: 'api' });
    return { success: true };
  }
}

function maskSecret(secret, visibleTail = 6) {
  const value = String(secret || '').trim();
  if (!value) return '';
  if (value.length <= visibleTail) return '*'.repeat(value.length);
  return `${'*'.repeat(Math.max(value.length - visibleTail, 4))}${value.slice(-visibleTail)}`;
}

function sanitizeTelegramOverride(payload = {}) {
  const botToken = typeof payload.botToken === 'string' ? payload.botToken.trim() : '';
  const chatId = typeof payload.chatId === 'string' ? payload.chatId.trim() : '';
  if (!botToken && !chatId) return null;
  return { botToken, chatId };
}

module.exports = { DashboardRuntime };
