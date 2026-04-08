'use strict';

const { spawnSync } = require('node:child_process');

const CURL_COMMAND = process.platform === 'win32' ? 'curl.exe' : 'curl';
const ONVIF_ENDPOINTS = ['/onvif/device_service', '/onvif/DeviceService'];
const ONVIF_SOAP_ACTION = 'http://www.onvif.org/ver10/device/wsdl/GetDeviceInformation';

function buildGetDeviceInformationEnvelope() {
  return `<?xml version="1.0" encoding="utf-8"?>
<s:Envelope xmlns:s="http://www.w3.org/2003/05/soap-envelope" xmlns:tds="http://www.onvif.org/ver10/device/wsdl">
  <s:Body>
    <tds:GetDeviceInformation />
  </s:Body>
</s:Envelope>
`;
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

function postOnvifSoap({ ip, port, login, password, endpoint }) {
  const soapEnvelope = buildGetDeviceInformationEnvelope();
  const args = [
    '-sS',
    '--max-time',
    '8',
    '--anyauth',
    ...(login && password ? ['-u', `${login}:${password}`] : []),
    '-H',
    `Content-Type: application/soap+xml; charset=utf-8; action="${ONVIF_SOAP_ACTION}"`,
    '--data-raw',
    soapEnvelope,
    '--write-out',
    '\\n__HTTP_STATUS__:%{http_code}',
    `http://${ip}:${port}${endpoint}`
  ];

  const result = spawnSync(CURL_COMMAND, args, {
    encoding: 'utf8',
    timeout: 10000,
    maxBuffer: 1024 * 1024
  });

  return parseCurlSoapResponse(result);
}

function checkOnvifEndpoint(ip, port, login, password) {
  for (const endpoint of ONVIF_ENDPOINTS) {
    const result = postOnvifSoap({ ip, port, login, password, endpoint });
    if (result.ok && /GetDeviceInformationResponse/i.test(result.body)) {
      return true;
    }
  }

  return false;
}

class OnvifProbe {
  check(camera) {
    if (!camera.capabilities.supports_onvif) return false;
    const ports = camera.onvifPorts || [80, 8899];
    for (const port of ports) {
      if (checkOnvifEndpoint(camera.ip, port, camera.login, camera.password)) return true;
    }
    return false;
  }
}

module.exports = { OnvifProbe };
