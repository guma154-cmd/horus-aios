'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { DashboardRuntime } = require('../packages/camera-watchdog/src/runtime/dashboardRuntime');

async function main() {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'camera-connectivity-runtime-'));
  const previousCwd = process.cwd();
  const envSnapshot = {
    CAMERA_SNMP_USERNAME: process.env.CAMERA_SNMP_USERNAME,
    CAMERA_SNMP_AUTH_PROTOCOL: process.env.CAMERA_SNMP_AUTH_PROTOCOL,
    CAMERA_SNMP_AUTH_PASSWORD: process.env.CAMERA_SNMP_AUTH_PASSWORD,
    CAMERA_SNMP_PRIV_PROTOCOL: process.env.CAMERA_SNMP_PRIV_PROTOCOL,
    CAMERA_SNMP_PRIV_PASSWORD: process.env.CAMERA_SNMP_PRIV_PASSWORD,
    CAMERA_SNMP_PORT: process.env.CAMERA_SNMP_PORT,
    CAMERA_SNMP_TRAP_PORT: process.env.CAMERA_SNMP_TRAP_PORT
  };

  try {
    process.chdir(tempRoot);

    let probeCandidate = null;
    let inspectArgs = null;
    let profileArgs = null;

    const runtime = new DashboardRuntime({
      protocolProbe: {
        testConnectivity(candidate) {
          probeCandidate = candidate;
          return {
            observedAt: '2026-04-09T00:00:00.000Z',
            icmp: { ok: true, latencyMs: 12, packetLoss: 0 },
            rtsp: true,
            onvif: true,
            snmp: true,
            snmpConfigured: true,
            snmpPort: 161,
            snmpError: null,
            fallbackUsed: false
          };
        },
        getProtocolSample() {
          return null;
        }
      },
      inspectStreamCamera(args) {
        inspectArgs = args;
        return {
          ok: true,
          step: 'ok',
          deviceInformation: {
            manufacturer: 'IntelBras',
            model: 'VIP-3225',
            firmwareVersion: '1.0.0'
          },
          capabilities: {
            mediaXAddr: 'http://100.0.4.12/onvif/media_service'
          },
          profiles: {
            count: 1,
            tokens: ['profile-01'],
            names: ['Main']
          },
          streamingUri: 'rtsp://100.0.4.12:554/cam/realmonitor?channel=1'
        };
      },
      findCameraModelProfileByDeviceInformation(deviceInformation, context) {
        profileArgs = { deviceInformation, context };
        return {
          profileId: 'intelbras-test',
          vendor: 'Intelbras',
          model: 'VIP-3225',
          firmware: '1.0.0',
          capabilities: {
            supports_cgi: true,
            supports_rtsp_main: true,
            supports_onvif: true,
            supports_snmp: true
          },
          rtspPort: 554,
          onvifPorts: [80, 8899],
          recovery: {
            cgiRebootEndpoint: '/cgi-bin/magicBox.cgi?action=reboot'
          },
          detectedFrom: 'catalog'
        };
      }
    });

    const result = runtime.testCameraConnectivity({
      ip: '100.0.4.12',
      name: 'Teste',
      login: 'admin',
      password: 'segredo',
      rtspPort: 554,
      onvifPorts: [80, 8899],
      capabilities: {
        supports_rtsp_main: true,
        supports_onvif: true
      },
      snmp: {
        username: 'cam4bpm_monitor',
        authProtocol: 'SHA',
        authPassword: 'Cam4BPM@2026!',
        privacyProtocol: 'AES',
        privacyPassword: 'Cam4BPM_AES#2026',
        port: 161,
        trapPort: 162
      }
    });

    assert.equal(probeCandidate.login, 'admin');
    assert.equal(probeCandidate.password, 'segredo');
    assert.equal(probeCandidate.capabilities.supports_snmp, true);
    assert.equal(probeCandidate.snmp.username, 'cam4bpm_monitor');
    assert.equal(probeCandidate.snmp.authProtocol, 'SHA');
    assert.equal(probeCandidate.snmp.privacyProtocol, 'AES');
    assert.equal(inspectArgs.cameraLogin, 'admin');
    assert.equal(inspectArgs.cameraPassword, 'segredo');
    assert.equal(profileArgs.context.capabilities.supports_snmp, true);
    assert.equal(result.protocols.onvif, true);
    assert.equal(result.protocols.snmp, true);
    assert.equal(result.protocols.snmpConfigured, true);
    assert.equal(result.snmp.configured, true);
    assert.equal(result.detectedProfile.profileId, 'intelbras-test');

    process.env.CAMERA_SNMP_USERNAME = 'global-user';
    process.env.CAMERA_SNMP_AUTH_PROTOCOL = 'SHA';
    process.env.CAMERA_SNMP_AUTH_PASSWORD = 'global-auth';
    process.env.CAMERA_SNMP_PRIV_PROTOCOL = 'AES';
    process.env.CAMERA_SNMP_PRIV_PASSWORD = 'global-priv';
    process.env.CAMERA_SNMP_PORT = '161';
    process.env.CAMERA_SNMP_TRAP_PORT = '162';

    const normalizedRuntime = new DashboardRuntime({
      protocolProbe: {
        testConnectivity() {
          throw new Error('not needed');
        },
        getProtocolSample() {
          return null;
        }
      }
    });

    const cameras = normalizedRuntime.listCameras();
    assert.ok(cameras.length > 0);
    assert.equal(cameras.every((camera) => camera.capabilities?.supports_snmp === true), true);
    assert.equal(cameras.every((camera) => camera.snmp?.username === 'global-user'), true);
  } finally {
    for (const [key, value] of Object.entries(envSnapshot)) {
      if (typeof value === 'undefined') delete process.env[key];
      else process.env[key] = value;
    }
    process.chdir(previousCwd);
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }

  console.log('camera-connectivity-runtime tests: ok');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
