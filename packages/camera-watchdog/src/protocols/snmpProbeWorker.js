'use strict';

const snmp = require('net-snmp');

const SYS_DESCR_OID = '1.3.6.1.2.1.1.1.0';

function parseJsonArg() {
  const raw = process.argv[2];
  if (!raw) {
    throw new Error('missing_snmp_worker_payload');
  }

  return JSON.parse(Buffer.from(raw, 'base64').toString('utf8'));
}

function mapAuthProtocol(value) {
  const normalized = String(value || 'SHA').trim().toUpperCase();
  if (normalized === 'MD5') return snmp.AuthProtocols.md5;
  return snmp.AuthProtocols.sha;
}

function mapPrivProtocol(value) {
  const normalized = String(value || 'AES').trim().toUpperCase();
  if (normalized === 'DES') return snmp.PrivProtocols.des;
  return snmp.PrivProtocols.aes;
}

function printAndExit(payload, exitCode = 0) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
  process.exit(exitCode);
}

function main() {
  const config = parseJsonArg();
  const user = {
    name: config.username,
    level: snmp.SecurityLevel.authPriv,
    authProtocol: mapAuthProtocol(config.authProtocol),
    authKey: config.authPassword,
    privProtocol: mapPrivProtocol(config.privacyProtocol),
    privKey: config.privacyPassword
  };
  const session = snmp.createV3Session(
    config.ip,
    user,
    {
      port: Number(config.port || 161),
      retries: 0,
      timeout: Number(config.timeoutMs || 4000),
      transport: 'udp4',
      trapPort: Number(config.trapPort || 162)
    }
  );

  let completed = false;

  function finish(payload) {
    if (completed) return;
    completed = true;
    session.close();
    printAndExit(payload);
  }

  session.on('error', (error) => {
    finish({
      ok: false,
      configured: true,
      error: error?.message || 'snmp_session_error'
    });
  });

  session.get([SYS_DESCR_OID], (error, varbinds) => {
    if (error) {
      finish({
        ok: false,
        configured: true,
        error: error.message || 'snmp_get_failed'
      });
      return;
    }

    const [firstVarbind] = Array.isArray(varbinds) ? varbinds : [];
    if (!firstVarbind) {
      finish({
        ok: false,
        configured: true,
        error: 'snmp_empty_response'
      });
      return;
    }

    if (snmp.isVarbindError(firstVarbind)) {
      finish({
        ok: false,
        configured: true,
        error: snmp.varbindError(firstVarbind)
      });
      return;
    }

    finish({
      ok: true,
      configured: true,
      oid: firstVarbind.oid,
      value: String(firstVarbind.value ?? '')
    });
  });
}

try {
  main();
} catch (error) {
  printAndExit({
    ok: false,
    configured: false,
    error: error?.message || 'snmp_worker_failed'
  }, 1);
}
