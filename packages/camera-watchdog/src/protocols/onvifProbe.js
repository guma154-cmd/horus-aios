'use strict';

const { spawnSync } = require('node:child_process');

const CURL_COMMAND = process.platform === 'win32' ? 'curl.exe' : 'curl';
const ONVIF_ENDPOINTS = ['/onvif/device_service', '/onvif/DeviceService'];
const ONVIF_DEVICE_ACTION = 'http://www.onvif.org/ver10/device/wsdl/GetDeviceInformation';
const ONVIF_CAPABILITIES_ACTION = 'http://www.onvif.org/ver10/device/wsdl/GetCapabilities';
const ONVIF_PROFILES_ACTION = 'http://www.onvif.org/ver10/media/wsdl/GetProfiles';
const ONVIF_STREAM_URI_ACTION = 'http://www.onvif.org/ver10/media/wsdl/GetStreamUri';

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function decodeXmlEntities(value) {
  return String(value)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function buildSoapEnvelope(namespacePrefix, innerXml) {
  return `<?xml version="1.0" encoding="utf-8"?>
<s:Envelope xmlns:s="http://www.w3.org/2003/05/soap-envelope" xmlns:tt="http://www.onvif.org/ver10/schema" xmlns:${namespacePrefix}="http://www.onvif.org/ver10/${namespacePrefix === 'trt' ? 'media' : 'device'}/wsdl">
  <s:Body>
    ${innerXml}
  </s:Body>
</s:Envelope>
`;
}

function buildGetDeviceInformationEnvelope() {
  return buildSoapEnvelope('tds', '<tds:GetDeviceInformation />');
}

function buildGetCapabilitiesEnvelope() {
  return buildSoapEnvelope('tds', '<tds:GetCapabilities><tds:Category>All</tds:Category></tds:GetCapabilities>');
}

function buildGetProfilesEnvelope() {
  return buildSoapEnvelope('trt', '<trt:GetProfiles />');
}

function buildGetStreamUriEnvelope(profileToken) {
  return buildSoapEnvelope(
    'trt',
    `<trt:GetStreamUri>
      <trt:StreamSetup>
        <tt:Stream>RTP-Unicast</tt:Stream>
        <tt:Transport>
          <tt:Protocol>RTSP</tt:Protocol>
        </tt:Transport>
      </trt:StreamSetup>
      <trt:ProfileToken>${profileToken}</trt:ProfileToken>
    </trt:GetStreamUri>`
  );
}

function extractSection(xml, localName) {
  if (!xml) return null;
  const pattern = new RegExp(
    `<(?:[A-Za-z0-9_.-]+:)?${escapeRegExp(localName)}\\b[^>]*>([\\s\\S]*?)</(?:[A-Za-z0-9_.-]+:)?${escapeRegExp(localName)}>`,
    'i'
  );
  const match = pattern.exec(xml);
  return match ? match[1] : null;
}

function extractTagValue(xml, localName) {
  const section = extractSection(xml, localName);
  return section ? decodeXmlEntities(section.trim()) : null;
}

function extractBooleanTag(xml, localName) {
  return extractTagValue(xml, localName) === 'true';
}

function extractDeviceInformationSummary(xml) {
  return {
    manufacturer: extractTagValue(xml, 'Manufacturer'),
    model: extractTagValue(xml, 'Model'),
    firmwareVersion: extractTagValue(xml, 'FirmwareVersion'),
    serialNumber: extractTagValue(xml, 'SerialNumber'),
    hardwareId: extractTagValue(xml, 'HardwareId')
  };
}

function extractCapabilitiesSummary(xml) {
  const deviceSection = extractSection(xml, 'Device') || '';
  const mediaSection = extractSection(xml, 'Media') || '';
  const eventsSection = extractSection(xml, 'Events') || '';
  const imagingSection = extractSection(xml, 'Imaging') || '';
  const ptzSection = extractSection(xml, 'PTZ') || '';
  const securitySection = extractSection(deviceSection, 'Security') || '';
  const securityExtension = extractSection(securitySection, 'Extension') || '';
  const securityNestedExtension = extractSection(securityExtension, 'Extension') || '';
  const mediaStreamingSection = extractSection(mediaSection, 'StreamingCapabilities') || '';
  const mediaExtensionSection = extractSection(mediaSection, 'Extension') || '';
  const mediaProfileSection = extractSection(mediaExtensionSection, 'ProfileCapabilities') || '';

  return {
    deviceXAddr: extractTagValue(deviceSection, 'XAddr'),
    mediaXAddr: extractTagValue(mediaSection, 'XAddr'),
    eventXAddr: extractTagValue(eventsSection, 'XAddr'),
    imagingXAddr: extractTagValue(imagingSection, 'XAddr'),
    ptzXAddr: extractTagValue(ptzSection, 'XAddr'),
    media: {
      rtpMulticast: extractBooleanTag(mediaStreamingSection, 'RTPMulticast'),
      rtpTcp: extractBooleanTag(mediaStreamingSection, 'RTP_TCP'),
      rtpRtspTcp: extractBooleanTag(mediaStreamingSection, 'RTP_RTSP_TCP'),
      maximumProfiles: Number(extractTagValue(mediaProfileSection, 'MaximumNumberOfProfiles') || 0) || null
    },
    security: {
      tls10Enabled: extractBooleanTag(securityNestedExtension, 'TLS1.0'),
      tls11Enabled: extractBooleanTag(securitySection, 'TLS1.1'),
      tls12Enabled: extractBooleanTag(securitySection, 'TLS1.2'),
      dot1xEnabled: extractBooleanTag(securityNestedExtension, 'Dot1X')
    }
  };
}

function extractProfilesSummary(xml) {
  const profilePattern = /<(?:[A-Za-z0-9_.-]+:)?Profiles\b[^>]*token="([^"]+)"[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9_.-]+:)?Profiles>/gi;
  const tokens = [];
  const names = [];

  let match;
  while ((match = profilePattern.exec(xml)) !== null) {
    const token = match[1];
    const block = match[2];
    tokens.push(token);
    names.push(extractTagValue(block, 'Name') || token);
  }

  return {
    count: tokens.length,
    tokens,
    names
  };
}

function extractStreamUriSummary(xml) {
  return extractTagValue(xml, 'Uri');
}

function parseCurlSoapResponse(result) {
  if (!result || result.error || result.status !== 0) {
    return { ok: false, statusCode: 0, body: '', error: result?.error?.message || 'curl_failed' };
  }

  const output = String(result.stdout || '');
  const marker = '\n__HTTP_STATUS__:';
  const markerIndex = output.lastIndexOf(marker);
  if (markerIndex === -1) {
    return { ok: false, statusCode: 0, body: output, error: 'missing_http_status' };
  }

  const body = output.slice(0, markerIndex);
  const statusCodeText = output.slice(markerIndex + marker.length).trim();
  const statusCode = Number(statusCodeText);
  if (!Number.isFinite(statusCode)) {
    return { ok: false, statusCode: 0, body, error: 'invalid_http_status' };
  }

  return {
    ok: statusCode >= 200 && statusCode < 300,
    statusCode,
    body,
    error: null
  };
}

function postOnvifSoap({ url, login, password, soapAction, soapEnvelope }) {
  const args = [
    '-sS',
    '--max-time',
    '8',
    '--anyauth',
    ...(login && password ? ['-u', `${login}:${password}`] : []),
    '-H',
    `Content-Type: application/soap+xml; charset=utf-8; action="${soapAction}"`,
    '--data-raw',
    soapEnvelope,
    '--write-out',
    '\\n__HTTP_STATUS__:%{http_code}',
    url
  ];

  const result = spawnSync(CURL_COMMAND, args, {
    encoding: 'utf8',
    timeout: 10000,
    maxBuffer: 1024 * 1024
  });

  return parseCurlSoapResponse(result);
}

function buildDeviceServiceUrl(ip, port, endpoint) {
  return `http://${ip}:${port}${endpoint}`;
}

function inspectOnvifEndpoint({ url, login, password }) {
  const deviceInformationResult = postOnvifSoap({
    url,
    login,
    password,
    soapAction: ONVIF_DEVICE_ACTION,
    soapEnvelope: buildGetDeviceInformationEnvelope()
  });

  if (!deviceInformationResult.ok || !/GetDeviceInformationResponse/i.test(deviceInformationResult.body)) {
    return {
      ok: false,
      step: 'device_information',
      error: deviceInformationResult.error || 'device_information_missing',
      url,
      deviceInformation: null,
      capabilities: null,
      profiles: null
    };
  }

  const deviceInformation = extractDeviceInformationSummary(deviceInformationResult.body);

  const capabilitiesResult = postOnvifSoap({
    url,
    login,
    password,
    soapAction: ONVIF_CAPABILITIES_ACTION,
    soapEnvelope: buildGetCapabilitiesEnvelope()
  });

  if (!capabilitiesResult.ok || !/GetCapabilitiesResponse/i.test(capabilitiesResult.body)) {
    return {
      ok: false,
      step: 'capabilities',
      error: capabilitiesResult.error || 'capabilities_missing',
      url,
      deviceInformation,
      capabilities: null,
      profiles: null
    };
  }

  const capabilities = extractCapabilitiesSummary(capabilitiesResult.body);
  if (!capabilities.mediaXAddr) {
    return {
      ok: false,
      step: 'capabilities_media_xaddr_missing',
      error: 'media_xaddr_missing',
      url,
      deviceInformation,
      capabilities,
      profiles: null
    };
  }

  const profilesResult = postOnvifSoap({
    url: capabilities.mediaXAddr,
    login,
    password,
    soapAction: ONVIF_PROFILES_ACTION,
    soapEnvelope: buildGetProfilesEnvelope()
  });

  if (!profilesResult.ok || !/GetProfilesResponse/i.test(profilesResult.body)) {
    return {
      ok: false,
      step: 'profiles',
      error: profilesResult.error || 'profiles_missing',
      url,
      deviceInformation,
      capabilities,
      profiles: null
    };
  }

  const profiles = extractProfilesSummary(profilesResult.body);
  if (profiles.count < 1) {
    return {
      ok: false,
      step: 'profiles_empty',
      error: 'profiles_empty',
      url,
      deviceInformation,
      capabilities,
      profiles
    };
  }

  const streamUriResult = postOnvifSoap({
    url: capabilities.mediaXAddr,
    login,
    password,
    soapAction: ONVIF_STREAM_URI_ACTION,
    soapEnvelope: buildGetStreamUriEnvelope(profiles.tokens[0])
  });

  if (!streamUriResult.ok || !/GetStreamUriResponse/i.test(streamUriResult.body)) {
    return {
      ok: false,
      step: 'stream_uri',
      error: streamUriResult.error || 'stream_uri_missing',
      url,
      deviceInformation,
      capabilities,
      profiles,
      streamingUri: null
    };
  }

  const streamingUri = extractStreamUriSummary(streamUriResult.body);
  if (!streamingUri) {
    return {
      ok: false,
      step: 'stream_uri_missing',
      error: 'stream_uri_missing',
      url,
      deviceInformation,
      capabilities,
      profiles,
      streamingUri: null
    };
  }

  return {
    ok: true,
    step: 'ok',
    error: null,
    url,
    deviceInformation,
    capabilities,
    profiles,
    streamingUri
  };
}

function inspectOnvifCamera(camera) {
  if (!camera.capabilities.supports_onvif) {
    return {
      ok: false,
      step: 'onvif_not_supported',
      error: 'onvif_not_supported',
      url: null,
      deviceInformation: null,
      capabilities: null,
      profiles: null
    };
  }

  const ports = camera.onvifPorts || [80, 8899];
  for (const port of ports) {
    for (const endpoint of ONVIF_ENDPOINTS) {
      const inspection = inspectOnvifEndpoint({
        url: buildDeviceServiceUrl(camera.ip, port, endpoint),
        login: camera.login,
        password: camera.password
      });

      if (inspection.ok) {
        return inspection;
      }
    }
  }

  return {
    ok: false,
    step: 'all_endpoints_failed',
    error: 'all_endpoints_failed',
    url: null,
    deviceInformation: null,
    capabilities: null,
    profiles: null
  };
}

class OnvifProbe {
  inspect(camera) {
    return inspectOnvifCamera(camera);
  }

  check(camera) {
    return this.inspect(camera).ok;
  }
}

module.exports = { OnvifProbe };
