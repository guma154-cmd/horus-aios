'use strict';

const assert = require('node:assert/strict');

const {
  SnmpProbe,
  resolveCameraSnmpConfig,
  hasSnmpCredentials
} = require('../packages/camera-watchdog/src/protocols/snmpProbe');

function restoreEnv(snapshot) {
  for (const [key, value] of Object.entries(snapshot)) {
    if (typeof value === 'undefined') {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
}

async function main() {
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
    delete process.env.CAMERA_SNMP_USERNAME;
    delete process.env.CAMERA_SNMP_AUTH_PROTOCOL;
    delete process.env.CAMERA_SNMP_AUTH_PASSWORD;
    delete process.env.CAMERA_SNMP_PRIV_PROTOCOL;
    delete process.env.CAMERA_SNMP_PRIV_PASSWORD;
    delete process.env.CAMERA_SNMP_PORT;
    delete process.env.CAMERA_SNMP_TRAP_PORT;

    const noConfigProbe = new SnmpProbe({
      workerRunner() {
        throw new Error('worker should not run without credentials');
      }
    });
    const missingResult = noConfigProbe.inspect({
      ip: '100.0.4.12',
      capabilities: { supports_snmp: true }
    });
    assert.equal(missingResult.ok, false);
    assert.equal(missingResult.configured, false);
    assert.equal(missingResult.error, 'snmp_credentials_missing');

    process.env.CAMERA_SNMP_USERNAME = 'env-user';
    process.env.CAMERA_SNMP_AUTH_PROTOCOL = 'SHA';
    process.env.CAMERA_SNMP_AUTH_PASSWORD = 'env-auth';
    process.env.CAMERA_SNMP_PRIV_PROTOCOL = 'AES';
    process.env.CAMERA_SNMP_PRIV_PASSWORD = 'env-priv';
    process.env.CAMERA_SNMP_PORT = '161';
    process.env.CAMERA_SNMP_TRAP_PORT = '162';

    const resolved = resolveCameraSnmpConfig({});
    assert.equal(resolved.username, 'env-user');
    assert.equal(resolved.authProtocol, 'SHA');
    assert.equal(resolved.privacyProtocol, 'AES');
    assert.equal(resolved.port, 161);
    assert.equal(hasSnmpCredentials(resolved), true);

    let capturedPayload = null;
    const probe = new SnmpProbe({
      workerRunner(payload) {
        capturedPayload = payload;
        return {
          stdout: JSON.stringify({
            ok: true,
            configured: true,
            oid: '1.3.6.1.2.1.1.1.0',
            value: 'Intelbras Camera'
          })
        };
      }
    });

    const result = probe.inspect({
      ip: '100.0.4.12',
      capabilities: { supports_snmp: true }
    });

    assert.equal(result.ok, true);
    assert.equal(result.configured, true);
    assert.equal(capturedPayload.ip, '100.0.4.12');
    assert.equal(capturedPayload.username, 'env-user');
    assert.equal(capturedPayload.authProtocol, 'SHA');
    assert.equal(capturedPayload.privacyProtocol, 'AES');

    const overrideResult = probe.inspect({
      ip: '100.0.4.13',
      capabilities: { supports_snmp: true },
      snmp: {
        username: 'camera-user',
        authProtocol: 'SHA',
        authPassword: 'camera-auth',
        privacyProtocol: 'AES',
        privacyPassword: 'camera-priv',
        port: 30161,
        trapPort: 30162
      }
    });

    assert.equal(overrideResult.ok, true);
    assert.equal(capturedPayload.username, 'camera-user');
    assert.equal(capturedPayload.port, 30161);
    assert.equal(capturedPayload.trapPort, 30162);
  } finally {
    restoreEnv(envSnapshot);
  }

  console.log('snmp-probe tests: ok');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
