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

function listCameraModelProfiles() {
  return CAMERA_MODEL_PROFILES;
}

function findCameraModelProfile(profileId) {
  return CAMERA_MODEL_PROFILES.find((item) => item.profileId === profileId) || null;
}

module.exports = {
  listCameraModelProfiles,
  findCameraModelProfile
};
