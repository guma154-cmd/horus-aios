'use strict';

const INCIDENT_LABELS = {
  camera_offline_confirmed: 'Camera offline confirmada pelo watchdog.',
  service_normalized: 'Servico restabelecido e comunicacao normalizada.',
  manual_reboot_requested: 'Reboot manual solicitado pelo operador.'
};

const ACTION_STATUS_LABELS = {
  executed: 'EXECUTADA',
  failed: 'FALHOU',
  blocked: 'BLOQUEADA'
};

const ACTION_REASON_LABELS = {
  offline_confirmed: 'Reinicializacao automatica disparada apos confirmacao da indisponibilidade.',
  recovery_command_failed: 'Falha ao enviar o comando CGI de recuperacao.',
  watchdog_mode_alert_only: 'Watchdog configurado apenas para alerta; nenhuma acao automatica foi executada.',
  cgi_not_supported: 'Modelo sem suporte a CGI para reinicializacao remota.',
  missing_recovery_endpoint: 'Recovery CGI sem endpoint configurado; reboot automatico bloqueado.',
  missing_camera_credentials: 'Credenciais da camera ausentes; reboot automatico bloqueado.',
  camera_partially_available: 'Camera ainda responde por protocolo operacional; reboot automatico bloqueado.',
  camera_in_cooldown: 'Camera em janela de cooldown; nova recuperacao automatica bloqueada.',
  max_auto_reboots_reached: 'Limite de reinicializacoes automaticas atingido.',
  unknown_block_reason: 'Recuperacao automatica bloqueada por politica operacional.',
  manual_request: 'Acao manual solicitada pelo operador.',
  manual_request_failed: 'Acao manual falhou ao executar o comando de recuperacao.'
};

const SEVERITY_LABELS = {
  high: 'Alta',
  medium: 'Media',
  low: 'Baixa',
  info: 'Informativa'
};

function formatSeverity(severity) {
  return SEVERITY_LABELS[severity] || 'Operacional';
}

function formatIncidentType(type) {
  return INCIDENT_LABELS[type] || `Evento operacional: ${type || 'desconhecido'}.`;
}

function formatActionStatus(status) {
  return ACTION_STATUS_LABELS[status] || String(status || 'N/A').toUpperCase();
}

function formatActionReason(reason) {
  return ACTION_REASON_LABELS[reason] || reason || 'Sem detalhe adicional.';
}

function buildWatchdogTelegramMessage(camera, incident, action) {
  const restored = incident?.type === 'service_normalized';
  const title = restored ? '4BPM OPS | SERVICO RESTABELECIDO' : '4BPM OPS | ALERTA OPERACIONAL';
  const lines = [
    `Camera: ${camera.name}`,
    `IP: ${camera.ip}`,
    `Evento: ${formatIncidentType(incident?.type)}`,
    `Severidade: ${formatSeverity(incident?.severity)}`,
    `Origem: ${String(incident?.source || 'watchdog').toUpperCase()}`,
    `Horario: ${incident?.observedAt || new Date().toISOString()}`
  ];

  if (action) {
    lines.push(`Watchdog: ${formatActionStatus(action.status)}`);
    lines.push(`Detalhe: ${formatActionReason(action.reason)}`);
    lines.push(`Tentativa: ${action.attemptNumber ?? 0}`);
  } else if (restored) {
    lines.push('Watchdog: NORMALIZADO');
    lines.push('Detalhe: A camera voltou a responder no monitoramento.');
  }

  return {
    cameraId: camera.id,
    title,
    text: lines.join('\n'),
    createdAt: incident?.observedAt || new Date().toISOString()
  };
}

function buildTelegramTestMessage(payload = {}) {
  const createdAt = payload.createdAt || new Date().toISOString();
  const cameraName = payload.cameraName || '4BPM Ops Center';
  const cameraIp = payload.cameraIp || 'n/a';
  const actor = payload.actor || 'api';

  return {
    title: '4BPM OPS | TESTE DE TELEGRAM',
    text: [
      `Camera: ${cameraName}`,
      `IP: ${cameraIp}`,
      'Evento: Validacao manual do canal Telegram.',
      'Severidade: Informativa',
      `Origem: ${actor}`,
      `Horario: ${createdAt}`,
      'Resultado esperado: recebimento desta mensagem no chat configurado.'
    ].join('\n'),
    createdAt
  };
}

module.exports = {
  buildWatchdogTelegramMessage,
  buildTelegramTestMessage,
  formatActionReason
};
