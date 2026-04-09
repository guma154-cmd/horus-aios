'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { CameraRegistry } = require('../packages/camera-watchdog/src/registry/cameraRegistry');
const {
  buildCameraModelProfileId,
  findCameraModelProfileByDeviceInformation
} = require('../packages/camera-watchdog/src/registry/cameraModelProfiles');

async function main() {
  const benchCameraProfile = findCameraModelProfileByDeviceInformation(
    {
      manufacturer: 'IntelBras',
      model: 'VIP-3225-SD-IR-IA-G2',
      firmwareVersion: '2.821.00IB000.0.T, Build Date 2025-04-16'
    },
    {
      ip: '100.0.4.24',
      rtspPort: 554,
      onvifPorts: [80, 8899]
    }
  );

  assert.equal(benchCameraProfile.profileId, 'intelbras-ref-100-0-4-24');
  assert.equal(benchCameraProfile.vendor, 'Intelbras');
  assert.equal(benchCameraProfile.model, 'Referencia Campo 100.0.4.24');
  assert.equal(benchCameraProfile.detectedFrom, 'catalog');

  const syntheticProfile = findCameraModelProfileByDeviceInformation(
    {
      manufacturer: 'Acme Vision',
      model: 'Cam Pro 42',
      firmwareVersion: '1.0.0'
    },
    {
      ip: '10.44.33.22',
      rtspPort: 8554,
      onvifPorts: [8080]
    }
  );

  assert.equal(syntheticProfile.profileId, buildCameraModelProfileId({
    manufacturer: 'Acme Vision',
    model: 'Cam Pro 42'
  }));
  assert.equal(syntheticProfile.vendor, 'Acme Vision');
  assert.equal(syntheticProfile.model, 'Cam Pro 42');
  assert.equal(syntheticProfile.rtspPort, 8554);
  assert.deepEqual(syntheticProfile.onvifPorts, [8080]);
  assert.equal(syntheticProfile.detectedFrom, 'device_information');

  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'camera-id-'));
  try {
    const registry = new CameraRegistry(tempRoot);
    const saved = registry.upsert({
      name: 'Sem ID',
      ip: '10.55.66.77'
    });

    assert.equal(saved.id, 'cam-10-55-66-77');
    assert.equal(saved.name, 'Sem ID');
    assert.equal(saved.ip, '10.55.66.77');
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }

  console.log('camera-profile-detection tests: ok');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
