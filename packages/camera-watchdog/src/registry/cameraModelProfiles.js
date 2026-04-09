'use strict';

const CAMERA_MODEL_PROFILES = [
  {
    profileId: 'intelbras-vip-1230-d-g4',
    vendor: 'Intelbras',
    model: 'VIP 1230 D G4',
    firmware: 'generic',
    capabilities: {
      supports_cgi: true,
      supports_rtsp_main: true,
      supports_onvif: true,
      supports_snmp: false
    },
    rtspPort: 554,
    onvifPorts: [80, 8899],
    recovery: { cgiRebootEndpoint: '/cgi-bin/magicBox.cgi?action=reboot' }
  },
  {
    profileId: 'intelbras-vip-3230-b-sl',
    vendor: 'Intelbras',
    model: 'VIP 3230 B SL',
    firmware: 'generic',
    capabilities: {
      supports_cgi: true,
      supports_rtsp_main: true,
      supports_onvif: true,
      supports_snmp: true
    },
    rtspPort: 554,
    onvifPorts: [80, 8899],
    recovery: { cgiRebootEndpoint: '/cgi-bin/magicBox.cgi?action=reboot' }
  },
  {
    profileId: 'intelbras-vhd-compat-bridge',
    vendor: 'Intelbras',
    model: 'VHD Compat Bridge',
    firmware: 'generic',
    capabilities: {
      supports_cgi: true,
      supports_rtsp_main: true,
      supports_onvif: false,
      supports_snmp: false
    },
    rtspPort: 554,
    onvifPorts: [80],
    recovery: { cgiRebootEndpoint: '/cgi-bin/magicBox.cgi?action=reboot' }
  },
  {
    profileId: 'intelbras-ref-100-0-4-24',
    vendor: 'Intelbras',
    model: 'Referencia Campo 100.0.4.24',
    firmware: 'unknown',
    defaultLogin: 'admin',
    capabilities: {
      supports_cgi: true,
      supports_rtsp_main: true,
      supports_onvif: true,
      supports_snmp: false
    },
    rtspPort: 554,
    onvifPorts: [80, 8899],
    recovery: { cgiRebootEndpoint: '/cgi-bin/magicBox.cgi?action=reboot' }
  }
];

function normalizeProfileText(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function buildCameraModelProfileId(deviceInformation = {}, context = {}) {
  const vendorSlug = normalizeProfileText(deviceInformation.manufacturer);
  const modelSlug = normalizeProfileText(deviceInformation.model);
  const ipSlug = normalizeProfileText(context.ip);
  const parts = [vendorSlug, modelSlug].filter(Boolean);
  if (parts.length > 0) return parts.join('-');
  if (ipSlug) return `camera-${ipSlug}`;
  return 'camera-profile';
}

function matchesKnownProfile(profile, deviceInformation = {}, context = {}) {
  const vendorSlug = normalizeProfileText(deviceInformation.manufacturer);
  const modelSlug = normalizeProfileText(deviceInformation.model);
  const ipSlug = normalizeProfileText(context.ip);
  const profileIdSlug = normalizeProfileText(profile.profileId);
  const profileVendorSlug = normalizeProfileText(profile.vendor);
  const profileModelSlug = normalizeProfileText(profile.model);

  if (vendorSlug && modelSlug) {
    if (profileVendorSlug === vendorSlug && profileModelSlug === modelSlug) return true;
    if (profileVendorSlug === vendorSlug && profileModelSlug.includes(modelSlug)) return true;
    if (profileVendorSlug === vendorSlug && modelSlug.includes(profileModelSlug)) return true;
  }

  if (ipSlug && (profileIdSlug.includes(ipSlug) || profileModelSlug.includes(ipSlug))) {
    return true;
  }

  return false;
}

function listCameraModelProfiles() {
  return CAMERA_MODEL_PROFILES;
}

function findCameraModelProfile(profileId) {
  return CAMERA_MODEL_PROFILES.find((item) => item.profileId === profileId) || null;
}

function findCameraModelProfileByDeviceInformation(deviceInformation, context = {}) {
  if (!deviceInformation) return null;

  const knownProfile = CAMERA_MODEL_PROFILES.find((profile) => matchesKnownProfile(profile, deviceInformation, context));
  if (knownProfile) {
    return {
      ...knownProfile,
      detectedFrom: 'catalog'
    };
  }

  const profileId = buildCameraModelProfileId(deviceInformation, context);
  return {
    profileId,
    vendor: deviceInformation.manufacturer || 'Desconhecido',
    model: deviceInformation.model || profileId,
    firmware: deviceInformation.firmwareVersion || 'unknown',
    defaultLogin: context.defaultLogin || 'admin',
    capabilities: {
      supports_cgi: true,
      supports_rtsp_main: Boolean(context.capabilities?.supports_rtsp_main ?? true),
      supports_onvif: Boolean(context.capabilities?.supports_onvif ?? true),
      supports_snmp: Boolean(context.capabilities?.supports_snmp ?? false)
    },
    rtspPort: Number(context.rtspPort || 554),
    onvifPorts: Array.isArray(context.onvifPorts) && context.onvifPorts.length > 0 ? context.onvifPorts : [80, 8899],
    recovery: context.recovery || { cgiRebootEndpoint: '/cgi-bin/magicBox.cgi?action=reboot' },
    detectedFrom: 'device_information'
  };
}

module.exports = {
  buildCameraModelProfileId,
  findCameraModelProfileByDeviceInformation,
  listCameraModelProfiles,
  findCameraModelProfile,
  normalizeProfileText
};
