'use strict';

const { URL } = require('node:url');
const { spawnSync } = require('node:child_process');
const { OnvifProbe } = require('../packages/camera-watchdog/src/protocols/onvifProbe');

function printUsageAndExit() {
  console.log([
    'Usage:',
    '  CAMERA_IP=100.0.4.24 CAMERA_LOGIN=admin CAMERA_PASSWORD=secret npm run diag:stream:probe',
    '  CAMERA_IP=100.0.4.24 CAMERA_LOGIN=admin CAMERA_PASSWORD=secret npm run diag:stream:play',
    '  CAMERA_IP=100.0.4.24 CAMERA_LOGIN=admin CAMERA_PASSWORD=secret npm run diag:stream:both',
    '',
    'Optional env vars:',
    '  CAMERA_ONVIF_PORTS=80,8899',
    '  STREAM_DIAG_MODE=probe|play|both'
  ].join('\n'));
  process.exit(1);
}

function parsePorts(value) {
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

function runTool(command, args, label) {
  console.log(`\n[${label}] ${command} ${args.join(' ')}`);
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    timeout: 30000,
    maxBuffer: 10 * 1024 * 1024
  });

  if (result.stdout) {
    process.stdout.write(result.stdout.endsWith('\n') ? result.stdout : `${result.stdout}\n`);
  }
  if (result.stderr) {
    process.stderr.write(result.stderr.endsWith('\n') ? result.stderr : `${result.stderr}\n`);
  }

  if (result.error) {
    throw result.error;
  }

  if (result.status !== 0) {
    throw new Error(`${label} exited with status ${result.status}`);
  }
}

function runFfplaySmoke(rtspUri) {
  return new Promise((resolve, reject) => {
    // The bench camera has no usable audio path, so ffplay must be driven as a
    // video smoke only. `-an` disables audio, while `-autoexit -t 5` keeps the
    // run bounded even though the RTSP source is live.
    console.log(`\n[ffplay] ffplay -an -autoexit -t 5 -loglevel error -rtsp_transport tcp ${rtspUri}`);
    const child = spawnSync('ffplay', [
      '-an',
      '-autoexit',
      '-t',
      '5',
      '-loglevel',
      'error',
      '-rtsp_transport',
      'tcp',
      rtspUri
    ], {
      encoding: 'utf8',
      timeout: 15000,
      maxBuffer: 10 * 1024 * 1024
    });

    if (child.stdout) {
      process.stdout.write(child.stdout.endsWith('\n') ? child.stdout : `${child.stdout}\n`);
    }
    if (child.stderr) {
      process.stderr.write(child.stderr.endsWith('\n') ? child.stderr : `${child.stderr}\n`);
    }

    if (child.error && child.error.code === 'ETIMEDOUT') {
      resolve();
      return;
    }

    if (child.error) {
      reject(child.error);
      return;
    }

    if (child.status !== 0) {
      const stderrText = String(child.stderr || '');
      if (/Failed to open file|audio open failed/i.test(stderrText)) {
        reject(new Error('ffplay failed to open the RTSP stream'));
        return;
      }
      reject(new Error(`ffplay exited with status ${child.status}`));
      return;
    }

    resolve();
  });
}

async function main() {
  const mode = (process.argv[2] || process.env.STREAM_DIAG_MODE || 'probe').toLowerCase();
  const cameraIp = process.env.CAMERA_IP;
  const cameraLogin = process.env.CAMERA_LOGIN;
  const cameraPassword = process.env.CAMERA_PASSWORD;

  if (!cameraIp || !cameraLogin || !cameraPassword) {
    printUsageAndExit();
  }

  const probe = new OnvifProbe();
  const inspection = probe.inspect({
    ip: cameraIp,
    login: cameraLogin,
    password: cameraPassword,
    onvifPorts: parsePorts(process.env.CAMERA_ONVIF_PORTS),
    capabilities: {
      supports_onvif: true
    }
  });

  console.log(JSON.stringify({
    ok: inspection.ok,
    step: inspection.step,
    deviceInformation: inspection.deviceInformation,
    capabilities: inspection.capabilities,
    profiles: inspection.profiles,
    streamingUri: inspection.streamingUri
  }, null, 2));

  if (!inspection.ok) {
    throw new Error(`ONVIF inspection failed at step: ${inspection.step}`);
  }

  const rtspUri = buildAuthenticatedRtspUri(inspection.streamingUri, cameraLogin, cameraPassword);

  if (mode === 'probe' || mode === 'both') {
    runTool('ffprobe', [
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
    ], 'ffprobe');
  }

  if (mode === 'play' || mode === 'both') {
    await runFfplaySmoke(rtspUri);
  }
}

main().catch((error) => {
  console.error(error.message || error);
  process.exitCode = 1;
});
