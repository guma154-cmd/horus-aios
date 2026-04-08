'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const readline = require('node:readline');
const { OnvifProbe } = require('../packages/camera-watchdog/src/protocols/onvifProbe');

function startOnvifServer() {
  const childScript = `
    const http = require('node:http');

    function buildDeviceInformationResponse(host) {
      return (
        '<?xml version="1.0" encoding="utf-8" standalone="yes" ?>' +
        '<s:Envelope xmlns:s="http://www.w3.org/2003/05/soap-envelope" xmlns:tds="http://www.onvif.org/ver10/device/wsdl">' +
        '<s:Header/><s:Body><tds:GetDeviceInformationResponse>' +
        '<tds:Manufacturer>BenchCam</tds:Manufacturer>' +
        '<tds:Model>ONVIF Probe Test</tds:Model>' +
        '<tds:FirmwareVersion>1.0</tds:FirmwareVersion>' +
        '<tds:SerialNumber>ABC123</tds:SerialNumber>' +
        '<tds:HardwareId>1.0</tds:HardwareId>' +
        '</tds:GetDeviceInformationResponse></s:Body></s:Envelope>'
      );
    }

    function buildCapabilitiesResponse(host) {
      return (
        '<?xml version="1.0" encoding="utf-8" standalone="yes" ?>' +
        '<s:Envelope xmlns:s="http://www.w3.org/2003/05/soap-envelope" xmlns:tt="http://www.onvif.org/ver10/schema" xmlns:tds="http://www.onvif.org/ver10/device/wsdl">' +
        '<s:Header/><s:Body><tds:GetCapabilitiesResponse><tds:Capabilities>' +
        '<tt:Device>' +
        '<tt:XAddr>http://' + host + '/onvif/device_service</tt:XAddr>' +
        '<tt:Security>' +
        '<tt:TLS1.1>false</tt:TLS1.1>' +
        '<tt:TLS1.2>false</tt:TLS1.2>' +
        '<tt:Extension>' +
        '<tt:TLS1.0>false</tt:TLS1.0>' +
        '<tt:Extension>' +
        '<tt:Dot1X>false</tt:Dot1X>' +
        '<tt:SupportedEAPMethod>0</tt:SupportedEAPMethod>' +
        '<tt:RemoteUserHandling>false</tt:RemoteUserHandling>' +
        '</tt:Extension>' +
        '</tt:Extension>' +
        '</tt:Security>' +
        '</tt:Device>' +
        '<tt:Events><tt:XAddr>http://' + host + '/onvif/event_service</tt:XAddr></tt:Events>' +
        '<tt:Media>' +
        '<tt:XAddr>http://' + host + '/onvif/media_service</tt:XAddr>' +
        '<tt:StreamingCapabilities>' +
        '<tt:RTPMulticast>true</tt:RTPMulticast>' +
        '<tt:RTP_TCP>true</tt:RTP_TCP>' +
        '<tt:RTP_RTSP_TCP>true</tt:RTP_RTSP_TCP>' +
        '</tt:StreamingCapabilities>' +
        '<tt:Extension><tt:ProfileCapabilities><tt:MaximumNumberOfProfiles>9</tt:MaximumNumberOfProfiles></tt:ProfileCapabilities></tt:Extension>' +
        '</tt:Media>' +
        '<tt:Imaging><tt:XAddr>http://' + host + '/onvif/imaging_service</tt:XAddr></tt:Imaging>' +
        '<tt:PTZ><tt:XAddr>http://' + host + '/onvif/ptz_service</tt:XAddr></tt:PTZ>' +
        '</tds:Capabilities></tds:GetCapabilitiesResponse></s:Body></s:Envelope>'
      );
    }

    function buildProfilesResponse() {
      return (
        '<?xml version="1.0" encoding="utf-8" standalone="yes" ?>' +
        '<s:Envelope xmlns:s="http://www.w3.org/2003/05/soap-envelope" xmlns:tt="http://www.onvif.org/ver10/schema" xmlns:trt="http://www.onvif.org/ver10/media/wsdl">' +
        '<s:Header/><s:Body><trt:GetProfilesResponse>' +
        '<trt:Profiles token="MediaProfile00000" fixed="true"><tt:Name>BenchCam_Main</tt:Name></trt:Profiles>' +
        '<trt:Profiles token="MediaProfile00001" fixed="true"><tt:Name>BenchCam_Sub</tt:Name></trt:Profiles>' +
        '</trt:GetProfilesResponse></s:Body></s:Envelope>'
      );
    }

    function buildStreamUriResponse(host) {
      return (
        '<?xml version="1.0" encoding="utf-8" standalone="yes" ?>' +
        '<s:Envelope xmlns:s="http://www.w3.org/2003/05/soap-envelope" xmlns:tt="http://www.onvif.org/ver10/schema" xmlns:trt="http://www.onvif.org/ver10/media/wsdl">' +
        '<s:Header/><s:Body><trt:GetStreamUriResponse>' +
        '<trt:MediaUri>' +
        '<tt:Uri>rtsp://' + host + ':554/cam/realmonitor?channel=1&amp;subtype=0&amp;unicast=true&amp;proto=Onvif</tt:Uri>' +
        '<tt:InvalidAfterConnect>false</tt:InvalidAfterConnect>' +
        '<tt:InvalidAfterReboot>false</tt:InvalidAfterReboot>' +
        '<tt:Timeout>PT60S</tt:Timeout>' +
        '</trt:MediaUri>' +
        '</trt:GetStreamUriResponse></s:Body></s:Envelope>'
      );
    }

    const server = http.createServer((req, res) => {
      let body = '';
      req.setEncoding('utf8');
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        console.log(['REQ', req.method, req.url, req.headers.authorization ? 'AUTH' : 'NOAUTH', body.replace(/\\s+/g, ' ').trim()].join('|'));

        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end('method_not_allowed');
          return;
        }

        if (req.url !== '/onvif/device_service' && req.url !== '/onvif/DeviceService' && req.url !== '/onvif/media_service') {
          res.statusCode = 404;
          res.end('not_found');
          return;
        }

        if (!req.headers.authorization) {
          res.statusCode = 401;
          res.setHeader(
            'WWW-Authenticate',
            'Digest realm="onvif-test", qop="auth", algorithm="MD5", nonce="abc123", opaque="", stale="false"'
          );
          res.end();
          return;
        }

        const host = req.headers.host || '127.0.0.1';
        if (body.includes('GetDeviceInformation')) {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/soap+xml; charset=utf-8');
          res.end(buildDeviceInformationResponse(host));
          return;
        }

        if (body.includes('GetCapabilities')) {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/soap+xml; charset=utf-8');
          res.end(buildCapabilitiesResponse(host));
          return;
        }

        if (body.includes('GetProfiles')) {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/soap+xml; charset=utf-8');
          res.end(buildProfilesResponse());
          return;
        }

        if (body.includes('GetStreamUri')) {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/soap+xml; charset=utf-8');
          res.end(buildStreamUriResponse(host));
          return;
        }

        res.statusCode = 400;
        res.end('unsupported_operation');
      });
    });

    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      console.log('PORT:' + port);
    });

    process.on('SIGTERM', () => {
      server.close(() => process.exit(0));
    });
  `;

  const child = spawn(process.execPath, ['-e', childScript], {
    stdio: ['ignore', 'pipe', 'pipe']
  });

  child.stdout.setEncoding('utf8');
  child.stderr.setEncoding('utf8');

  const lines = [];
  let stderr = '';

  const ready = new Promise((resolve, reject) => {
    const handleExit = (code, signal) => {
      reject(new Error(`onvif test server exited early (code=${code}, signal=${signal})`));
    };

    child.once('exit', handleExit);

    const rl = readline.createInterface({ input: child.stdout });
    rl.on('line', (line) => {
      lines.push(line);
      if (line.startsWith('PORT:')) {
        child.off('exit', handleExit);
        resolve({
          child,
          port: Number(line.slice('PORT:'.length)),
          lines,
          getStderr: () => stderr
        });
      }
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
  });

  return ready;
}

async function stopOnvifServer(child) {
  if (child.exitCode !== null || child.signalCode !== null) {
    return;
  }

  child.kill();
  await new Promise((resolve) => {
    child.once('exit', resolve);
  });
}

async function main() {
  const server = await startOnvifServer();
  const probe = new OnvifProbe();

  try {
    const inspection = probe.inspect({
      ip: '127.0.0.1',
      login: 'admin',
      password: 'tlm4tlm4',
      onvifPorts: [server.port],
      capabilities: {
        supports_onvif: true
      }
    });

    await new Promise((resolve) => setTimeout(resolve, 250));

    const requestLines = server.lines.filter((line) => line.startsWith('REQ|'));
    const parsedRequests = requestLines.map((line) => {
      const [, method, url, auth, ...bodyParts] = line.split('|');
      return {
        method,
        url,
        authorization: auth === 'AUTH',
        body: bodyParts.join('|')
      };
    });

    assert.equal(inspection.ok, true);
    assert.equal(inspection.deviceInformation.manufacturer, 'BenchCam');
    assert.equal(inspection.deviceInformation.model, 'ONVIF Probe Test');
    assert.match(inspection.capabilities.mediaXAddr, new RegExp(`http://127\\.0\\.0\\.1:${server.port}/onvif/media_service`));
    assert.equal(inspection.capabilities.media.rtpRtspTcp, true);
    assert.equal(inspection.capabilities.security.tls11Enabled, false);
    assert.equal(inspection.capabilities.security.dot1xEnabled, false);
    assert.equal(inspection.profiles.count >= 1, true);
    assert.ok(inspection.profiles.tokens.includes('MediaProfile00000'));
    assert.match(inspection.streamingUri, /rtsp:\/\/127\.0\.0\.1:.*subtype=0/);
    assert.ok(parsedRequests.some((request) => request.body.includes('GetDeviceInformation')));
    assert.ok(parsedRequests.some((request) => request.body.includes('GetCapabilities')));
    assert.ok(parsedRequests.some((request) => request.body.includes('GetProfiles')));
    assert.ok(parsedRequests.some((request) => request.body.includes('GetStreamUri')));
    assert.ok(parsedRequests.some((request) => request.url === '/onvif/media_service'));
    assert.ok(parsedRequests.some((request) => request.authorization));
    assert.ok(parsedRequests.some((request) => !request.authorization));
    assert.equal(server.getStderr(), '');
    assert.equal(probe.check({
      ip: '127.0.0.1',
      login: 'admin',
      password: 'tlm4tlm4',
      onvifPorts: [server.port],
      capabilities: {
        supports_onvif: true
      }
    }), true);
  } finally {
    await stopOnvifServer(server.child);
  }

  console.log('onvif-probe tests: ok');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
