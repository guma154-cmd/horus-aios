#!/usr/bin/env node
'use strict';

const {
  parsePorts,
  redactRtspUri,
  runStreamDiagnostics
} = require('../packages/camera-watchdog/src/diagnostics/streamDiagnostics');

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

function writeToolOutput(result) {
  if (result.stdout) {
    process.stdout.write(result.stdout.endsWith('\n') ? result.stdout : `${result.stdout}\n`);
  }
  if (result.stderr) {
    process.stderr.write(result.stderr.endsWith('\n') ? result.stderr : `${result.stderr}\n`);
  }
}

function printRedactedFfprobeOutput(result) {
  const raw = result.stdout || '';
  if (!raw.trim()) return;
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.format?.filename) {
      parsed.format.filename = redactRtspUri(parsed.format.filename);
    }
    console.log(JSON.stringify(parsed, null, 2));
  } catch {
    writeToolOutput(result);
  }
}

function printSummary(result) {
  console.log(JSON.stringify({
    ok: result.ok,
    step: result.step,
    mode: result.mode,
    deviceInformation: result.inspection?.deviceInformation || null,
    capabilities: result.inspection?.capabilities || null,
    profiles: result.inspection?.profiles || null,
    streamingUri: result.inspection?.streamingUri || null
  }, null, 2));
}

function main() {
  const mode = (process.argv[2] || process.env.STREAM_DIAG_MODE || 'probe').toLowerCase();
  const cameraIp = process.env.CAMERA_IP;
  const cameraLogin = process.env.CAMERA_LOGIN;
  const cameraPassword = process.env.CAMERA_PASSWORD;

  if (!cameraIp || !cameraLogin || !cameraPassword) {
    printUsageAndExit();
  }

  const result = runStreamDiagnostics({
    mode,
    cameraIp,
    cameraLogin,
    cameraPassword,
    onvifPorts: parsePorts(process.env.CAMERA_ONVIF_PORTS)
  });

  printSummary(result);

  if (!result.ok) {
    throw new Error(`ONVIF inspection failed at step: ${result.step}`);
  }

  if (result.probe) {
    console.log(`\n[ffprobe] ffprobe -v error -hide_banner -rtsp_transport tcp -show_streams -show_format -of json ${redactRtspUri(result.rtspUri)}`);
    printRedactedFfprobeOutput(result.probe);
  }

  if (result.play) {
    console.log(`\n[ffplay] ffplay -an -autoexit -t 5 -loglevel error -rtsp_transport tcp ${redactRtspUri(result.rtspUri)}`);
    writeToolOutput(result.play);
  }
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error.message || error);
    process.exitCode = 1;
  }
}

module.exports = {
  main,
  ...require('../packages/camera-watchdog/src/diagnostics/streamDiagnostics')
};
