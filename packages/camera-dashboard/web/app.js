'use strict';

let dashboardData = {
  kpis: [],
  cameras: [],
  incidents: [],
  events: [],
  watchdogHistory: []
};
let runtimeHealth = null;
let auditEvents = [];
let observability = null;
let notificationSettings = null;

let activeFilter = 'all';
let activeSearch = '';
let registryCameras = [];
let lastConnectivityResult = {
  tested: false,
  icmpOk: false,
  protocols: { rtsp: false, onvif: false, snmp: false },
  detectedProfile: null,
  snmpConfigured: false
};
const viewCatalog = {
  dashboard: {
    title: 'Centro de Operações de Câmeras',
    subtitle: 'Visão operacional em tempo real'
  },
  cameras: {
    title: 'Parque de Câmeras',
    subtitle: 'Inventário operacional, busca e ações do registro local'
  },
  incidents: {
    title: 'Incidentes Operacionais',
    subtitle: 'Alertas ativos, criticidade e linha do tempo de ocorrência'
  },
  watchdog: {
    title: 'Watchdog e Recuperação',
    subtitle: 'Histórico de ações automáticas e saúde do ciclo de monitoramento'
  },
  events: {
    title: 'Eventos e Auditoria',
    subtitle: 'Leitura rápida de eventos recentes e trilha operacional'
  },
  settings: {
    title: 'Configurações Operacionais',
    subtitle: 'Telegram, cadastro de câmeras e testes operacionais'
  }
};
let currentView = 'dashboard';
const sidebarPreferenceKey = 'ops_side_nav_collapsed';
let sidebarCollapsed = false;
let mobileSidebarOpen = false;
let telegramSettingsDirty = false;
let telegramSettingsFeedback = {
  type: 'empty',
  message: 'Preencha o token do bot e o chat ID para habilitar o canal de alertas.'
};

function severityRank(status, watchdog) {
  if (status === 'critical') return 0;
  if (status === 'unstable') return 1;
  if (status === 'degraded') return 2;
  if (status === 'recovering' || watchdog === 'Recovering') return 3;
  return 4;
}

function statusLabel(status) {
  if (status === 'critical') return 'Offline';
  if (status === 'unstable') return 'Instável';
  if (status === 'degraded') return 'Degradado';
  if (status === 'recovering') return 'Recuperação';
  return 'Operacional';
}

function healthColor(score) {
  if (score < 45) return 'var(--status-critical)';
  if (score < 70) return 'var(--status-unstable)';
  if (score < 85) return 'var(--status-degraded)';
  return 'var(--status-operational)';
}

function protocolClass(ok) {
  return ok ? 'ok' : 'fail';
}

function renderSparklines(points) {
  const safePoints = Array.isArray(points) && points.length > 1 ? points : [80, 80, 80, 80, 80, 80];
  const max = Math.max(...safePoints);
  const min = Math.min(...safePoints);
  const span = max - min || 1;
  const step = 100 / (safePoints.length - 1);
  const polyline = safePoints
    .map((point, index) => {
      const x = Math.round(index * step);
      const y = Math.round(24 - ((point - min) / span) * 22);
      return `${x},${y}`;
    })
    .join(' ');
  return `<svg class="sparkline" viewBox="0 0 100 28" preserveAspectRatio="none"><polyline points="${polyline}" /></svg>`;
}

function getFilteredCameras() {
  return dashboardData.cameras
    .filter((camera) => {
      if (activeFilter === 'recovering') return camera.status === 'recovering' || camera.watchdog === 'Recovering';
      if (activeFilter !== 'all') return camera.status === activeFilter;
      return true;
    })
    .filter((camera) => {
      if (!activeSearch) return true;
      const term = activeSearch.toLowerCase();
      return camera.name.toLowerCase().includes(term) || camera.ip.toLowerCase().includes(term);
    })
    .sort((a, b) => severityRank(a.status, a.watchdog) - severityRank(b.status, b.watchdog));
}

function renderKpis() {
  document.getElementById('kpi-grid').innerHTML = dashboardData.kpis
    .map(
      (kpi) => `
      <article class="kpi-card">
        <p class="kpi-label">${kpi.label}</p>
        <p class="kpi-value">${kpi.value}</p>
      </article>
    `
    )
    .join('');
}

function renderCameraGrid() {
  const visibleCameras = getFilteredCameras();
  document.getElementById('camera-grid').innerHTML = visibleCameras
    .map(
      (camera) => `
      <article class="camera-card status-${camera.status}">
        <div class="camera-head">
          <div>
            <p class="camera-title">${camera.name}</p>
            <p class="camera-ip">${camera.ip}</p>
          </div>
          <div class="health-gauge" style="--score:${camera.health}; --health-color:${healthColor(camera.health)};">
            <div class="health-inner">${camera.health}</div>
          </div>
          <span class="status-pill ${camera.status}">${statusLabel(camera.status)}</span>
        </div>

        <div class="metrics">
          <div class="metric"><p class="metric-label">Ping</p><p class="metric-value">${camera.ping}</p></div>
          <div class="metric"><p class="metric-label">Loss</p><p class="metric-value">${camera.loss}</p></div>
          <div class="metric"><p class="metric-label">Latência</p><p class="metric-value">${camera.latency}</p></div>
          <div class="metric"><p class="metric-label">Watchdog</p><p class="metric-value">${camera.watchdog}</p></div>
          <div class="metric"><p class="metric-label">Último reboot</p><p class="metric-value">${camera.lastReboot}</p></div>
          <div class="metric"><p class="metric-label">Health trend</p><p class="metric-value">${camera.health}</p></div>
        </div>

        ${renderSparklines(camera.trend)}

        <div class="protocol-row">
          <span class="protocol ${protocolClass(camera.rtsp)}">RTSP</span>
          <span class="protocol ${protocolClass(camera.onvif)}">ONVIF</span>
          <span class="protocol ${protocolClass(camera.snmp)}">SNMP</span>
          <span class="protocol ${protocolClass(camera.watchdog !== 'Atenção')}">WATCHDOG</span>
        </div>

        <div class="card-footer">
          <p class="event-mini">${camera.lastEvent}</p>
          <div class="btn-row">
            <button class="btn btn-shell btn-card" data-action="details" data-camera-id="${camera.id}">Detalhes</button>
            <button class="btn btn-shell btn-card" data-action="manual-reboot" data-camera-id="${camera.id}">Ação manual</button>
            <button class="btn btn-shell btn-card" data-action="toggle-maintenance" data-camera-id="${camera.id}">Manutenção</button>
            <button class="btn btn-shell btn-card" data-action="delete-camera" data-camera-id="${camera.id}">Remover</button>
          </div>
        </div>
      </article>
    `
    )
    .join('');
}

function renderIncidents() {
  document.getElementById('incident-list').innerHTML = dashboardData.incidents
    .map(
      (incident) => `
      <li class="incident-item ${incident.severity}">
        <strong>${incident.camera}</strong>
        <span>${incident.issue}</span>
        <span>${incident.action} • ${incident.time}</span>
      </li>
    `
    )
    .join('');
}

function renderEvents() {
  document.getElementById('events-body').innerHTML = dashboardData.events
    .map(
      (event) => `
      <tr>
        <td>${event.time}</td>
        <td>${event.camera}</td>
        <td>${event.event}</td>
      </tr>
    `
    )
    .join('');
}

function renderTimeline() {
  document.getElementById('timeline-list').innerHTML = dashboardData.incidents
    .map(
      (incident) => `
      <li class="timeline-item">
        <span class="timeline-dot ${incident.severity}"></span>
        <div class="timeline-content">
          <strong>${incident.time} • ${incident.camera}</strong><br />
          ${incident.issue} -> ${incident.action}
        </div>
      </li>
    `
    )
    .join('');
}

function renderWatchdogHistory() {
  document.getElementById('watchdog-body').innerHTML = dashboardData.watchdogHistory
    .map(
      (entry) => `
      <tr>
        <td>${entry.time}</td>
        <td>${entry.camera}</td>
        <td>${entry.action}</td>
        <td>${entry.result}</td>
      </tr>
    `
    )
    .join('');
}

function renderAuditHistory() {
  document.getElementById('audit-body').innerHTML = auditEvents
    .map(
      (entry) => `
      <tr>
        <td>${String(entry.occurredAt || '').slice(11, 19)}</td>
        <td>${entry.action || '-'}</td>
        <td>${entry.target || '-'}</td>
        <td>${entry.metadata?.actor || 'api'}</td>
      </tr>
    `
    )
    .join('');
}

function renderObservability() {
  const list = document.getElementById('observability-list');
  if (!list) return;
  if (!observability) {
    list.innerHTML = '<li class="incident-item"><span>Sem dados de observabilidade.</span></li>';
    return;
  }
  const status = observability.cameras?.statusCounts || {};
  const protocols = observability.protocols || {};
  const watchdog = observability.watchdog || {};
  const telemetry = observability.telemetry || {};
  list.innerHTML = [
    `<li class="incident-item"><strong>Ciclo watchdog</strong><span>Duração: ${observability.runtime?.lastCycleDurationMs || 0}ms • Execuções: ${observability.runtime?.cycleCount || 0}</span></li>`,
    `<li class="incident-item"><strong>Status parque</strong><span>OP ${status.operational || 0} • DEG ${status.degraded || 0} • INST ${status.unstable || 0} • CRIT ${status.critical || 0}</span></li>`,
    `<li class="incident-item"><strong>Protocolos</strong><span>RTSP ${protocols.rtspUp || 0}/${(protocols.rtspUp || 0) + (protocols.rtspDown || 0)} • ONVIF ${protocols.onvifUp || 0}/${(protocols.onvifUp || 0) + (protocols.onvifDown || 0)}</span></li>`,
    `<li class="incident-item"><strong>Recovery</strong><span>Executadas ${watchdog.executedActions || 0} • Bloqueadas ${watchdog.blockedActions || 0} • Falhas ${watchdog.failedActions || 0}</span></li>`,
    `<li class="incident-item"><strong>Telemetria</strong><span>Latência média ${telemetry.avgLatencyMs ?? '--'}ms (${telemetry.samplesAnalyzed || 0} amostras)</span></li>`
  ].join('');
}

function normalizeView(value) {
  const sanitized = String(value || '')
    .replace(/^https?:\/\/[^/]+/i, '')
    .replace(/^#\/?/, '')
    .replace(/^\//, '')
    .split(/[?#]/)[0]
    .trim()
    .toLowerCase();
  return Object.hasOwn(viewCatalog, sanitized) ? sanitized : 'dashboard';
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatSnmpFailure(snmpPayload, snmpConfigured, snmpOk) {
  if (!snmpConfigured) return 'SNMP global não configurado no backend.';
  if (snmpOk) return '';

  const error = String(snmpPayload?.error || '').trim();
  if (!error) return 'A câmera recusou a leitura SNMP.';
  if (error === 'Unknown User Name') return 'Usuário SNMPv3 não encontrado na câmera.';
  if (error === 'Wrong Digest (incorrect password, community or key)') return 'Autenticação SNMPv3 rejeitada pela câmera.';
  return error;
}

function getRawViewCandidate(value) {
  return String(value || '')
    .replace(/^https?:\/\/[^/]+/i, '')
    .replace(/^#\/?/, '')
    .replace(/^\//, '')
    .split(/[?#]/)[0]
    .trim()
    .toLowerCase();
}

function getViewFromLocation() {
  const pathCandidate = getRawViewCandidate(window.location.pathname);
  if (Object.hasOwn(viewCatalog, pathCandidate)) return pathCandidate;

  const hashCandidate = getRawViewCandidate(window.location.hash);
  if (Object.hasOwn(viewCatalog, hashCandidate)) return hashCandidate;

  return 'dashboard';
}

function syncViewFromLocation() {
  currentView = getViewFromLocation();
  document.body.dataset.view = currentView;
  renderNavigationState();
  renderViewHeader();
  renderViewPanels();
}

function openView(view, options = {}) {
  const nextView = normalizeView(view);
  const nextPath = nextView === 'dashboard' ? '/dashboard' : `/${nextView}`;
  if (!options.replace && window.location.pathname === nextPath) {
    syncViewFromLocation();
    closeSidebar();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }

  const historyMethod = options.replace ? 'replaceState' : 'pushState';
  window.history[historyMethod](null, '', nextPath);
  syncViewFromLocation();
  closeSidebar();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderNavigationState() {
  document.querySelectorAll('.nav-item[data-view]').forEach((item) => {
    const isActive = item.dataset.view === currentView;
    item.classList.toggle('active', isActive);
    if (isActive) {
      item.setAttribute('aria-current', 'page');
    } else {
      item.removeAttribute('aria-current');
    }
  });
}

function renderViewHeader() {
  const view = viewCatalog[currentView] || viewCatalog.dashboard;
  const title = document.getElementById('view-title');
  const subtitle = document.getElementById('view-subtitle');
  if (title) title.textContent = view.title;
  if (subtitle) subtitle.textContent = view.subtitle;
  document.title = `4BPM Ops Center | ${view.title}`;
}

function renderViewPanels() {
  document.querySelectorAll('[data-nav-views]').forEach((element) => {
    const views = String(element.dataset.navViews || '')
      .split(/\s+/)
      .filter(Boolean);
    element.classList.toggle('is-hidden', !views.includes(currentView));
  });
}

function isMobileViewport() {
  return window.matchMedia('(max-width: 960px)').matches;
}

function syncSidebarToggleLabels(expanded) {
  document.querySelectorAll('[data-ui-action="toggle-side-nav"]').forEach((button) => {
    button.setAttribute('aria-expanded', String(expanded));
    button.setAttribute('aria-label', expanded ? 'Recolher menu lateral' : 'Abrir menu lateral');
  });
}

function applySidebarState() {
  const mobile = isMobileViewport();
  document.body.classList.toggle('nav-collapsed', !mobile && sidebarCollapsed);
  document.body.classList.toggle('nav-open', mobile && mobileSidebarOpen);
  syncSidebarToggleLabels(mobile ? mobileSidebarOpen : !sidebarCollapsed);

  const sidebar = document.getElementById('primary-sidebar');
  if (sidebar) {
    sidebar.setAttribute('aria-hidden', mobile ? String(!mobileSidebarOpen) : 'false');
  }

  const scrim = document.getElementById('nav-scrim');
  if (scrim) {
    const hidden = !(mobile && mobileSidebarOpen);
    scrim.classList.toggle('hidden', hidden);
    scrim.setAttribute('aria-hidden', String(hidden));
  }
}

function closeSidebar() {
  if (!mobileSidebarOpen) return;
  mobileSidebarOpen = false;
  applySidebarState();
}

function toggleSidebar() {
  if (isMobileViewport()) {
    mobileSidebarOpen = !mobileSidebarOpen;
  } else {
    sidebarCollapsed = !sidebarCollapsed;
    window.localStorage.setItem(sidebarPreferenceKey, String(sidebarCollapsed));
  }

  applySidebarState();
}

function hydrateSidebarPreference() {
  sidebarCollapsed = window.localStorage.getItem(sidebarPreferenceKey) === 'true';
  if (!isMobileViewport()) {
    mobileSidebarOpen = false;
  }
  applySidebarState();
}

function handleViewportChange() {
  if (!isMobileViewport()) {
    mobileSidebarOpen = false;
  }
  applySidebarState();
}

function getOpsToken() {
  return window.localStorage.getItem('ops_api_token') || '';
}

function withOpsAuth(headers = {}) {
  const token = getOpsToken();
  if (!token) return headers;
  return { ...headers, 'x-ops-token': token };
}

function updateFilterButtons() {
  document.querySelectorAll('.filter').forEach((button) => {
    button.classList.toggle('active', button.dataset.filter === activeFilter);
  });
}

function parsePortsFromInput(value, fallback = '80,8899') {
  return String(value || fallback)
    .split(',')
    .map((item) => Number(item.trim()))
    .filter((item) => Number.isFinite(item) && item > 0);
}

function formatDetectedProfile(profile) {
  if (!profile) return 'Perfil não detectado';
  const vendor = profile.vendor || 'Fabricante desconhecido';
  const model = profile.model || 'Modelo desconhecido';
  const profileId = profile.profileId || 'sem-id';
  return `${vendor} • ${model} • ${profileId}`;
}

function applyDetectedProfileToForm(profile) {
  const form = document.getElementById('camera-form');
  if (!form || !profile) return;
  if (profile.rtspPort) {
    form.elements.rtspPort.value = String(profile.rtspPort);
  }
  if (Array.isArray(profile.onvifPorts) && profile.onvifPorts.length > 0) {
    form.elements.onvifPorts.value = profile.onvifPorts.join(',');
  }
}

async function refreshFromApi() {
  const response = await fetch('/api/dashboard', { cache: 'no-store' });
  if (!response.ok) throw new Error(`dashboard api failed: ${response.status}`);
  dashboardData = await response.json();
}

async function refreshRuntimeHealth() {
  const response = await fetch('/api/health', { cache: 'no-store' });
  if (!response.ok) throw new Error(`runtime_health_api_failed:${response.status}`);
  runtimeHealth = await response.json();
}

async function refreshAuditEvents() {
  const response = await fetch('/api/audit/events', { cache: 'no-store' });
  if (!response.ok) throw new Error(`audit_api_failed:${response.status}`);
  const payload = await response.json();
  auditEvents = payload.events || [];
}

async function refreshNotificationSettings() {
  const response = await fetch('/api/settings/notifications', { cache: 'no-store' });
  if (!response.ok) throw new Error(`notification_settings_api_failed:${response.status}`);
  notificationSettings = await response.json();
}

async function refreshObservability() {
  const response = await fetch('/api/observability', { cache: 'no-store' });
  if (!response.ok) throw new Error(`observability_api_failed:${response.status}`);
  observability = await response.json();
}

async function refreshRegistry() {
  const response = await fetch('/api/cameras', { cache: 'no-store' });
  if (!response.ok) throw new Error(`camera_registry_api_failed:${response.status}`);
  const payload = await response.json();
  registryCameras = payload.cameras || [];
}

function renderRuntimeHealth() {
  if (!runtimeHealth) return;
  document.querySelectorAll('[data-runtime-health-target]').forEach((element) => {
    element.textContent = `Runtime: ${runtimeHealth.camerasConfigured} cams • ciclo ${runtimeHealth.cycleCount} • ${runtimeHealth.lastCycleDurationMs}ms`;
  });

  const actionSummary = document.getElementById('ops-action-summary');
  if (actionSummary) {
    actionSummary.textContent = runtimeHealth.opsAuthEnabled
      ? 'Operações protegidas por token local.'
      : 'Operações locais liberadas no ambiente atual.';
  }
}

function getDefaultTelegramFeedback(telegram) {
  if (telegram?.configured) {
    return 'Canal Telegram configurado. Você pode testar o envio ou atualizar o token e o chat ID.';
  }
  return 'Preencha o token do bot e o chat ID para habilitar o canal de alertas.';
}

function renderTelegramSettingsFeedback() {
  const feedback = document.getElementById('telegram-settings-feedback');
  if (!feedback) return;
  feedback.className = `settings-feedback ${telegramSettingsFeedback.type}`;
  feedback.textContent = telegramSettingsFeedback.message;
}

function setTelegramSettingsFeedback(message, type = 'empty') {
  telegramSettingsFeedback = { message, type };
  renderTelegramSettingsFeedback();
}

function formatTelegramConfigHint(telegram) {
  if (!telegram?.botTokenConfigured && !telegram?.chatId) {
    return 'Nenhum token salvo no momento.';
  }

  const maskedToken = telegram.botTokenMasked ? `Token salvo: ${telegram.botTokenMasked}` : 'Token ainda não salvo.';
  const chatId = telegram.chatId ? `Chat ID: ${telegram.chatId}` : 'Chat ID ainda não salvo.';
  return `${maskedToken} • ${chatId} • deixe o token em branco para manter o atual.`;
}

function formatTelegramSummary(telegram) {
  if (!telegram?.configured) {
    return 'Canal Telegram não configurado.';
  }

  return `Canal pronto para alertas operacionais no chat ${telegram.chatId}.`;
}

function renderNotificationSettings() {
  const telegram = notificationSettings?.telegram || null;
  const summary = document.getElementById('telegram-summary');
  if (summary) {
    summary.textContent = formatTelegramSummary(telegram);
  }

  const hint = document.getElementById('telegram-token-hint');
  if (hint) {
    hint.textContent = formatTelegramConfigHint(telegram);
  }

  const form = document.getElementById('telegram-settings-form');
  if (form && !telegramSettingsDirty) {
    form.elements.chatId.value = telegram?.chatId || '';
    form.elements.botToken.value = '';
  }

  if (telegramSettingsFeedback.type === 'empty' && !telegramSettingsDirty) {
    telegramSettingsFeedback = {
      type: 'empty',
      message: getDefaultTelegramFeedback(telegram)
    };
  }

  renderTelegramSettingsFeedback();
}

function collectTelegramSettingsPayload() {
  const form = document.getElementById('telegram-settings-form');
  if (!form) return { botToken: '', chatId: '' };

  return {
    botToken: form.elements.botToken.value.trim(),
    chatId: form.elements.chatId.value.trim()
  };
}

function formatTelegramApiError(error) {
  const value = String(error || '').trim();
  if (!value) return 'Falha ao operar a configuração do Telegram.';
  if (value === 'unauthorized') return 'Operação protegida. Informe um token operacional válido para salvar ou testar o Telegram.';
  if (value === 'telegram_bot_token_and_chat_id_required') return 'Informe o bot token e o chat ID antes de salvar.';
  if (value === 'telegram_not_configured') return 'Cadastre o bot token e o chat ID antes de testar.';
  if (/bot was blocked by the user/i.test(value)) return 'O bot foi bloqueado pelo chat configurado.';
  if (/chat not found/i.test(value)) return 'Chat ID inválido ou inacessível para este bot.';
  if (/unauthorized/i.test(value)) return 'Bot token inválido ou revogado.';
  if (/telegram_request_timeout/i.test(value)) return 'Tempo esgotado ao tentar enviar a mensagem para o Telegram.';
  if (value.startsWith('telegram_settings_failed:')) return 'Não foi possível salvar a configuração do Telegram.';
  if (value.startsWith('telegram_test_failed:')) return 'Não foi possível enviar o teste do Telegram.';
  if (value.startsWith('notification_settings_api_failed:')) return 'Não foi possível carregar as configurações do Telegram.';
  return value;
}

async function triggerManualReboot(cameraId) {
  const response = await fetch(`/api/cameras/${cameraId}/manual-reboot`, {
    method: 'POST',
    headers: withOpsAuth({})
  });
  if (!response.ok) throw new Error(`manual_reboot_failed:${response.status}`);
  await refreshRegistry();
  await refreshFromApi();
  renderAll();
}

async function toggleMaintenance(cameraId) {
  const camera = registryCameras.find((item) => item.id === cameraId);
  const enabled = !Boolean(camera?.maintenanceMode);
  const response = await fetch(`/api/cameras/${cameraId}/maintenance`, {
    method: 'POST',
    headers: withOpsAuth({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ enabled })
  });
  if (!response.ok) throw new Error(`maintenance_toggle_failed:${response.status}`);
  await refreshRegistry();
  await refreshFromApi();
  renderAll();
}

async function removeCamera(cameraId) {
  const response = await fetch(`/api/cameras/${cameraId}`, {
    method: 'DELETE',
    headers: withOpsAuth({})
  });
  if (!response.ok) throw new Error(`delete_camera_failed:${response.status}`);
  await refreshRegistry();
  await refreshFromApi();
  renderAll();
}

async function saveTelegramSettings() {
  const response = await fetch('/api/settings/notifications/telegram', {
    method: 'POST',
    headers: withOpsAuth({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(collectTelegramSettingsPayload())
  });

  const payload = await response.json();
  if (!response.ok || payload.success === false) {
    throw new Error(payload.error || `telegram_settings_failed:${response.status}`);
  }

  notificationSettings = payload.settings || notificationSettings;
  telegramSettingsDirty = false;
  await refreshRuntimeHealth();
  renderRuntimeHealth();
  renderNotificationSettings();
  setTelegramSettingsFeedback('Configuração do Telegram salva com sucesso.', 'success');
}

async function testTelegramSettings() {
  const response = await fetch('/api/alerts/telegram/test', {
    method: 'POST',
    headers: withOpsAuth({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(collectTelegramSettingsPayload())
  });

  const payload = await response.json();
  if (!response.ok || payload.success === false) {
    throw new Error(payload.error || `telegram_test_failed:${response.status}`);
  }

  notificationSettings = payload.settings || notificationSettings;
  await refreshRuntimeHealth();
  renderRuntimeHealth();
  renderNotificationSettings();
  setTelegramSettingsFeedback('Mensagem de teste enviada com sucesso para o Telegram.', 'success');
}

function openCameraModal(camera) {
  const backdrop = document.getElementById('camera-modal-backdrop');
  const form = document.getElementById('camera-form');
  const title = document.getElementById('camera-modal-title');
  const resultBox = document.getElementById('connectivity-result');
  if (!backdrop || !form || !title) return;

  form.reset();
  title.textContent = camera ? `Editar Câmera: ${camera.name}` : 'Cadastro de Câmera';
  if (resultBox) {
    resultBox.className = 'connectivity-result empty';
    resultBox.textContent = 'Teste de conexão ainda não executado. O perfil será detectado automaticamente.';
  }
  lastConnectivityResult = {
    tested: false,
    icmpOk: false,
    protocols: { rtsp: false, onvif: false, snmp: false },
    detectedProfile: null,
    snmpConfigured: false
  };

  if (camera) {
    form.elements.name.value = camera.name || '';
    form.elements.ip.value = camera.ip || '';
    form.elements.login.value = camera.login || '';
    form.elements.password.value = camera.password || '';
    form.elements.rtspPort.value = camera.rtspPort || 554;
    form.elements.onvifPorts.value = Array.isArray(camera.onvifPorts) ? camera.onvifPorts.join(',') : '80,8899';
    if (resultBox && camera.profileId) {
      resultBox.className = 'connectivity-result empty';
      resultBox.textContent = `Perfil salvo na câmera: ${camera.profileId}`;
    }
  }

  backdrop.classList.remove('hidden');
}

function closeCameraModal() {
  const backdrop = document.getElementById('camera-modal-backdrop');
  if (backdrop) backdrop.classList.add('hidden');
}

function buildCameraPayloadFromForm(form, options = {}) {
  const testing = Boolean(options.forTest);
  const detectedProfile = lastConnectivityResult.detectedProfile || null;
  const fallbackCapabilities = {
    supports_cgi: true,
    supports_rtsp_main: testing ? true : Boolean(lastConnectivityResult.protocols.rtsp),
    supports_onvif: testing ? true : Boolean(lastConnectivityResult.protocols.onvif)
  };

  return {
    name: form.elements.name.value.trim(),
    ip: form.elements.ip.value.trim(),
    login: form.elements.login.value.trim(),
    password: form.elements.password.value,
    profileId: detectedProfile?.profileId || null,
    profile: detectedProfile,
    rtspPort: Number(form.elements.rtspPort.value || detectedProfile?.rtspPort || 554),
    onvifPorts: parsePortsFromInput(form.elements.onvifPorts.value, detectedProfile?.onvifPorts?.join(',') || '80,8899'),
    maintenanceMode: false,
    capabilities: detectedProfile?.capabilities || fallbackCapabilities,
    watchdog: {
      enabled: true,
      mode: 'auto_recovery',
      confirmFailures: 2,
      cooldownMs: 180000,
      maxAutoReboots: 2
    },
    recovery: {
      cgiRebootEndpoint: '/cgi-bin/magicBox.cgi?action=reboot'
    },
    validate_before_save: true
  };
}

function renderConnectivityResult(payload) {
  const box = document.getElementById('connectivity-result');
  if (!box) return;
  box.className = 'connectivity-result';
  const icmp = payload.icmp?.ok ? 'OK' : 'FALHA';
  const rtsp = payload.protocols?.rtsp ? 'OK' : 'FALHA';
  const onvif = payload.protocols?.onvif ? 'OK' : 'FALHA';
  const snmpConfigured = Boolean(payload.snmp?.configured ?? payload.protocols?.snmpConfigured);
  const snmp = !snmpConfigured ? 'N/A' : payload.protocols?.snmp ? 'OK' : 'FALHA';
  const snmpDetail = formatSnmpFailure(payload.snmp, snmpConfigured, Boolean(payload.protocols?.snmp));
  const latency = payload.icmp?.latencyMs ? `${payload.icmp.latencyMs}ms` : '--';
  const detectedProfile = payload.detectedProfile || null;
  box.innerHTML = `
    <div class="connectivity-line"><span>ICMP</span><span class="${payload.icmp?.ok ? 'conn-ok' : 'conn-fail'}">${icmp} (${latency})</span></div>
    <div class="connectivity-line"><span>RTSP</span><span class="${payload.protocols?.rtsp ? 'conn-ok' : 'conn-fail'}">${rtsp}</span></div>
    <div class="connectivity-line"><span>ONVIF</span><span class="${payload.protocols?.onvif ? 'conn-ok' : 'conn-fail'}">${onvif}</span></div>
    <div class="connectivity-line"><span>SNMP</span><span class="${!snmpConfigured ? 'conn-warn' : payload.protocols?.snmp ? 'conn-ok' : 'conn-fail'}">${snmp}</span></div>
    ${snmpDetail ? `<div class="connectivity-line"><span>Detalhe SNMP</span><span class="${snmpConfigured ? 'conn-warn' : 'conn-warn'}">${escapeHtml(snmpDetail)}</span></div>` : ''}
    <div class="connectivity-line"><span>Perfil detectado</span><span class="${detectedProfile ? 'conn-ok' : 'conn-warn'}">${formatDetectedProfile(detectedProfile)}</span></div>
  `;
  lastConnectivityResult = {
    tested: true,
    icmpOk: Boolean(payload.icmp?.ok),
    protocols: {
      rtsp: Boolean(payload.protocols?.rtsp),
      onvif: Boolean(payload.protocols?.onvif),
      snmp: Boolean(payload.protocols?.snmp)
    },
    detectedProfile,
    snmpConfigured
  };
  applyDetectedProfileToForm(detectedProfile);
}

function renderConnectivityMessage(message, type = 'warn') {
  const box = document.getElementById('connectivity-result');
  if (!box) return;
  box.className = 'connectivity-result';
  box.innerHTML = `<div class="connectivity-line"><span>Validação</span><span class="${type === 'fail' ? 'conn-fail' : 'conn-warn'}">${message}</span></div>`;
}

function canSaveCamera(form) {
  if (!form.elements.ip.value.trim() || !form.elements.login.value.trim() || !form.elements.password.value) {
    renderConnectivityMessage('IP, Login e Senha são obrigatórios.', 'fail');
    return false;
  }
  if (!lastConnectivityResult.tested) {
    renderConnectivityMessage('Execute o teste de conexão antes de salvar.', 'warn');
    return false;
  }
  if (!lastConnectivityResult.icmpOk) {
    renderConnectivityMessage('ICMP falhou. Cadastro bloqueado para evitar câmera inacessível.', 'fail');
    return false;
  }
  if (!lastConnectivityResult.protocols.rtsp) {
    renderConnectivityMessage('RTSP falhou. Cadastro bloqueado para evitar câmera sem vídeo.', 'fail');
    return false;
  }
  if (!lastConnectivityResult.protocols.onvif) {
    renderConnectivityMessage('ONVIF falhou. Execute a identificação automática da câmera antes de salvar.', 'fail');
    return false;
  }
  if (!lastConnectivityResult.detectedProfile) {
    renderConnectivityMessage('Perfil da câmera não detectado. O app precisa reconhecer o modelo pela própria câmera.', 'fail');
    return false;
  }
  return true;
}

async function testConnectivityFromForm() {
  const form = document.getElementById('camera-form');
  if (!form) return;
  const payload = buildCameraPayloadFromForm(form, { forTest: true });
  const response = await fetch('/api/cameras/test-connectivity', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!response.ok) throw new Error(`test_connectivity_failed:${response.status}`);
  const result = await response.json();
  renderConnectivityResult(result);
}

async function saveCameraFromForm(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (!canSaveCamera(form)) return;
  const body = buildCameraPayloadFromForm(form);

  const response = await fetch('/api/cameras', {
    method: 'POST',
    headers: withOpsAuth({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(body)
  });
  if (!response.ok) throw new Error(`save_camera_failed:${response.status}`);

  await refreshRegistry();
  await refreshFromApi();
  renderAll();
  closeCameraModal();
}

function bindInteractions() {
  document.querySelectorAll('[data-ui-action="toggle-side-nav"]').forEach((button) => {
    button.addEventListener('click', toggleSidebar);
  });
  document.getElementById('nav-scrim').addEventListener('click', closeSidebar);
  document.querySelectorAll('.nav-item[data-view]').forEach((item) => {
    item.addEventListener('click', (event) => {
      event.preventDefault();
      openView(item.dataset.view || 'dashboard');
    });
  });

  document.querySelectorAll('.filter').forEach((button) => {
    button.addEventListener('click', () => {
      activeFilter = button.dataset.filter || 'all';
      updateFilterButtons();
      renderCameraGrid();
    });
  });

  document.getElementById('camera-search').addEventListener('input', (event) => {
    activeSearch = event.target.value.trim();
    renderCameraGrid();
  });

  const telegramForm = document.getElementById('telegram-settings-form');
  if (telegramForm) {
    telegramForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const saveButton = document.getElementById('save-telegram-settings');
      if (saveButton instanceof HTMLButtonElement) {
        saveButton.setAttribute('disabled', 'disabled');
      }

      try {
        await saveTelegramSettings();
      } catch (error) {
        console.error(error);
        setTelegramSettingsFeedback(formatTelegramApiError(error.message || error), 'error');
      } finally {
        if (saveButton instanceof HTMLButtonElement) {
          saveButton.removeAttribute('disabled');
        }
      }
    });

    telegramForm.addEventListener('input', () => {
      telegramSettingsDirty = true;
      setTelegramSettingsFeedback(
        'Alterações pendentes. Salve para persistir ou use o teste para validar o canal antes de operar.',
        'empty'
      );
    });
  }

  const telegramTestButton = document.getElementById('test-telegram-settings');
  if (telegramTestButton) {
    telegramTestButton.addEventListener('click', async () => {
      if (!(telegramTestButton instanceof HTMLButtonElement)) return;
      telegramTestButton.setAttribute('disabled', 'disabled');
      try {
        await testTelegramSettings();
      } catch (error) {
        console.error(error);
        setTelegramSettingsFeedback(formatTelegramApiError(error.message || error), 'error');
      } finally {
        telegramTestButton.removeAttribute('disabled');
      }
    });
  }

  document.querySelectorAll('[data-ui-action="open-camera-modal"]').forEach((button) => {
    button.addEventListener('click', () => openCameraModal(null));
  });
  window.addEventListener('hashchange', syncViewFromLocation);
  window.addEventListener('popstate', syncViewFromLocation);
  window.addEventListener('resize', handleViewportChange);

  document.getElementById('close-camera-modal').addEventListener('click', closeCameraModal);
  document.getElementById('camera-modal-backdrop').addEventListener('click', (event) => {
    if (event.target.id === 'camera-modal-backdrop') closeCameraModal();
  });
  document.getElementById('camera-form').addEventListener('submit', async (event) => {
    try {
      await saveCameraFromForm(event);
    } catch (error) {
      console.error(error);
    }
  });
  document.getElementById('camera-form').addEventListener('input', () => {
    lastConnectivityResult.tested = false;
  });
  document.getElementById('test-camera-connectivity').addEventListener('click', async () => {
    try {
      await testConnectivityFromForm();
    } catch (error) {
      console.error(error);
      const box = document.getElementById('connectivity-result');
      if (box) {
        box.className = 'connectivity-result';
        box.innerHTML = '<div class="connectivity-line"><span>Erro</span><span class="conn-fail">Falha no teste de conectividade</span></div>';
      }
    }
  });

  document.getElementById('camera-grid').addEventListener('click', async (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const action = target.dataset.action;
    const cameraId = target.dataset.cameraId;
    if (!action || !cameraId) return;

    if (action === 'details') {
      const camera = registryCameras.find((item) => item.id === cameraId);
      openCameraModal(camera || null);
      return;
    }

    if (action === 'manual-reboot') {
      try {
        target.setAttribute('disabled', 'disabled');
        await triggerManualReboot(cameraId);
      } catch (error) {
        console.error(error);
      } finally {
        target.removeAttribute('disabled');
      }
      return;
    }

    if (action === 'toggle-maintenance') {
      try {
        target.setAttribute('disabled', 'disabled');
        await toggleMaintenance(cameraId);
      } catch (error) {
        console.error(error);
      } finally {
        target.removeAttribute('disabled');
      }
      return;
    }

    if (action === 'delete-camera') {
      if (!window.confirm(`Remover câmera ${cameraId}?`)) return;
      try {
        target.setAttribute('disabled', 'disabled');
        await removeCamera(cameraId);
      } catch (error) {
        console.error(error);
      } finally {
        target.removeAttribute('disabled');
      }
    }
  });
}

function renderAll() {
  renderRuntimeHealth();
  renderNotificationSettings();
  renderKpis();
  renderIncidents();
  renderEvents();
  renderObservability();
  renderTimeline();
  renderWatchdogHistory();
  renderAuditHistory();
  renderCameraGrid();
}

async function init() {
  bindInteractions();
  hydrateSidebarPreference();
  openView(getViewFromLocation(), { replace: true });
  syncViewFromLocation();
  updateFilterButtons();

  try {
    await refreshRegistry();
    await refreshRuntimeHealth();
    await refreshNotificationSettings();
    await refreshAuditEvents();
    await refreshObservability();
    await refreshFromApi();
    renderAll();
  } catch (error) {
    console.error(error);
  }

  setInterval(async () => {
    try {
      await refreshRegistry();
      await refreshRuntimeHealth();
      await refreshNotificationSettings();
      await refreshAuditEvents();
      await refreshObservability();
      await refreshFromApi();
      renderAll();
    } catch (error) {
      console.error(error);
    }
  }, 5000);
}

init();
