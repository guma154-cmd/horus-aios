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

let activeFilter = 'all';
let activeSearch = '';
let registryCameras = [];
let lastConnectivityResult = {
  tested: false,
  icmpOk: false,
  protocols: { rtsp: false, onvif: false, snmp: false },
  detectedProfile: null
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
            <button class="btn btn-ghost" data-action="details" data-camera-id="${camera.id}">Detalhes</button>
            <button class="btn btn-ghost" data-action="manual-reboot" data-camera-id="${camera.id}">Ação manual</button>
            <button class="btn btn-ghost" data-action="toggle-maintenance" data-camera-id="${camera.id}">Manutenção</button>
            <button class="btn btn-ghost" data-action="delete-camera" data-camera-id="${camera.id}">Remover</button>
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
  const chip = document.getElementById('runtime-health-chip');
  if (!chip || !runtimeHealth) return;
  const telegramLabel = runtimeHealth.telegramEnabled ? 'Telegram ON' : 'Telegram OFF';
  const authLabel = runtimeHealth.opsAuthEnabled ? 'Auth ON' : 'Auth OFF';
  chip.textContent = `Runtime: ${runtimeHealth.camerasConfigured} cams • ${telegramLabel} • ${authLabel}`;
  chip.classList.toggle('chip-alert', !runtimeHealth.telegramEnabled);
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

async function triggerTelegramTest() {
  const response = await fetch('/api/alerts/telegram/test', {
    method: 'POST',
    headers: withOpsAuth({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({})
  });
  if (!response.ok) throw new Error(`telegram_test_failed:${response.status}`);
  const payload = await response.json();
  const chip = document.getElementById('runtime-health-chip');
  if (chip && payload.success) {
    chip.textContent = `Runtime: alerta de teste enviado às ${payload.sentAt.slice(11, 19)}`;
  }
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
    detectedProfile: null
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
    supports_onvif: testing ? true : Boolean(lastConnectivityResult.protocols.onvif),
    supports_snmp: testing ? false : Boolean(lastConnectivityResult.protocols.snmp)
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
  const snmp = payload.protocols?.snmp ? 'OK' : 'FALHA';
  const latency = payload.icmp?.latencyMs ? `${payload.icmp.latencyMs}ms` : '--';
  const detectedProfile = payload.detectedProfile || null;
  box.innerHTML = `
    <div class="connectivity-line"><span>ICMP</span><span class="${payload.icmp?.ok ? 'conn-ok' : 'conn-fail'}">${icmp} (${latency})</span></div>
    <div class="connectivity-line"><span>RTSP</span><span class="${payload.protocols?.rtsp ? 'conn-ok' : 'conn-fail'}">${rtsp}</span></div>
    <div class="connectivity-line"><span>ONVIF</span><span class="${payload.protocols?.onvif ? 'conn-ok' : 'conn-fail'}">${onvif}</span></div>
    <div class="connectivity-line"><span>SNMP</span><span class="${payload.protocols?.snmp ? 'conn-ok' : 'conn-fail'}">${snmp}</span></div>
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
    detectedProfile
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
  document.getElementById('set-ops-token').addEventListener('click', () => {
    const current = getOpsToken();
    const next = window.prompt('Informe OPS_API_TOKEN (deixe vazio para remover):', current);
    if (next === null) return;
    const trimmed = next.trim();
    if (!trimmed) {
      window.localStorage.removeItem('ops_api_token');
    } else {
      window.localStorage.setItem('ops_api_token', trimmed);
    }
  });
  document.getElementById('test-telegram-alert').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    if (!(button instanceof HTMLButtonElement)) return;
    try {
      button.setAttribute('disabled', 'disabled');
      await triggerTelegramTest();
      await refreshRuntimeHealth();
      renderRuntimeHealth();
    } catch (error) {
      console.error(error);
    } finally {
      button.removeAttribute('disabled');
    }
  });

  document.getElementById('open-camera-modal').addEventListener('click', () => openCameraModal(null));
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
  updateFilterButtons();

  try {
    await refreshRegistry();
    await refreshRuntimeHealth();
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
