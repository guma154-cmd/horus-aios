'use strict';

const { spawnSync } = require('node:child_process');
const { URL } = require('node:url');
const { OnvifProbe } = require('../protocols/onvifProbe');

function normalizeMode(value) {
  const mode = String(value || 'both').toLowerCase();
  if (mode === 'probe' || mode === 'play' || mode === 'both') {
    return mode;
  }
  return 'both';
}

function parsePorts(value) {
  if (Array.isArray(value)) {
    return value
      .map((port) => Number(port))
      .filter((port) => Number.isFinite(port) && port > 0);
  }

  if (!value) return [80, 8899];
  return String(value)
    .split(',')
    .map((item) => Number(item.trim()))
    .filter((port) => Number.isFinite(port) && port > 0);
}

function buildAuthenticatedRtspUri(rtspUri, user, password) {
  const uri = new URL(rtspUri);
  if (user) uri.username = user;
  if (password) uri.password = password;
  return uri.toString();
}

function redactRtspUri(rtspUri) {
  const uri = new URL(rtspUri);
  if (uri.username) uri.username = '***';
  if (uri.password) uri.password = '***';
  return uri.toString();
}

function runCommand(command, args, timeoutMs) {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    timeout: timeoutMs,
    maxBuffer: 10 * 1024 * 1024
  });

  return {
    command,
    args,
    ok: !result.error && result.status === 0,
    status: typeof result.status === 'number' ? result.status : 0,
    stdout: String(result.stdout || ''),
    stderr: String(result.stderr || ''),
    error: result.error ? result.error.message : null,
    timedOut: Boolean(result.error && result.error.code === 'ETIMEDOUT')
  };
}

function runFfprobe(rtspUri, options = {}) {
  return runCommand(
    options.command || 'ffprobe',
    [
      '-v',
      'error',
      '-hide_banner',
      '-rtsp_transport',
      'tcp',
      '-show_streams',
      '-show_format',
      '-of',
      'json',
      rtspUri
    ],
    options.timeoutMs || 30000
  );
}

function runFfplaySmoke(rtspUri, options = {}) {
  const result = runCommand(
    options.command || 'ffplay',
    ['-an', '-autoexit', '-t', '5', '-loglevel', 'error', '-rtsp_transport', 'tcp', rtspUri],
    options.timeoutMs || 15000
  );

  if (result.timedOut) {
    return {
      ...result,
      ok: true,
      status: 0,
      error: null
    };
  }

  return result;
}

function inspectStreamCamera({ cameraIp, cameraLogin, cameraPassword, onvifPorts }) {
  const probe = new OnvifProbe();
  return probe.inspect({
    ip: cameraIp,
    login: cameraLogin,
    password: cameraPassword,
    onvifPorts: parsePorts(onvifPorts),
    capabilities: {
      supports_onvif: true
    }
  });
}

function runStreamDiagnostics(options = {}) {
  const mode = normalizeMode(options.mode);
  const cameraIp = options.cameraIp;
  const cameraLogin = options.cameraLogin;
  const cameraPassword = options.cameraPassword;

  if (!cameraIp || !cameraLogin || !cameraPassword) {
    return {
      ok: false,
      step: 'credentials_required',
      error: 'camera_credentials_required',
      mode,
      inspection: null,
      rtspUri: null,
      probe: null,
      play: null
    };
  }

  const inspection = inspectStreamCamera({
    cameraIp,
    cameraLogin,
    cameraPassword,
    onvifPorts: options.onvifPorts
  });

  if (!inspection.ok) {
    return {
      ok: false,
      step: inspection.step,
      error: inspection.error,
      mode,
      inspection,
      rtspUri: null,
      probe: null,
      play: null
    };
  }

  const rtspUri = buildAuthenticatedRtspUri(inspection.streamingUri, cameraLogin, cameraPassword);
  const result = {
    ok: true,
    step: 'ok',
    error: null,
    mode,
    inspection,
    rtspUri,
    probe: null,
    play: null
  };

  if (mode === 'probe' || mode === 'both') {
    result.probe = runFfprobe(rtspUri, options.ffprobe || {});
    if (!result.probe.ok) {
      return {
        ...result,
        ok: false,
        step: 'ffprobe_failed',
        error: result.probe.error || `ffprobe_exit_${result.probe.status}`
      };
    }
  }

  if (mode === 'play' || mode === 'both') {
    result.play = runFfplaySmoke(rtspUri, options.ffplay || {});
    if (!result.play.ok) {
      return {
        ...result,
        ok: false,
        step: 'ffplay_failed',
        error: result.play.error || `ffplay_exit_${result.play.status}`
      };
    }
  }

  return result;
}

module.exports = {
  normalizeMode,
  parsePorts,
  buildAuthenticatedRtspUri,
  redactRtspUri,
  runCommand,
  runFfprobe,
  runFfplaySmoke,
  inspectStreamCamera,
  runStreamDiagnostics
};
