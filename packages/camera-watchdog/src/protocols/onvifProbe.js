'use strict';

const { runPowerShell, escapePowerShellSingleQuoted } = require('./protocolCommandUtils');

function checkOnvifEndpoint(ip, port, login, password, timeoutMs) {
  const safeIp = escapePowerShellSingleQuoted(ip);
  const safeLogin = escapePowerShellSingleQuoted(login || '');
  const safePassword = escapePowerShellSingleQuoted(password || '');
  const command = `
  try {
    $username = '${safeLogin}'
    $plainPassword = '${safePassword}'
    if ($username -and $plainPassword) {
      $secure = ConvertTo-SecureString $plainPassword -AsPlainText -Force
      $cred = New-Object System.Management.Automation.PSCredential($username, $secure)
      $resp = Invoke-WebRequest -Uri "http://${safeIp}:${port}/onvif/device_service" -Method Get -Credential $cred -TimeoutSec 3 -UseBasicParsing
    } else {
      $resp = Invoke-WebRequest -Uri "http://${safeIp}:${port}/onvif/device_service" -Method Get -TimeoutSec 3 -UseBasicParsing
    }
    if ($resp.StatusCode -ge 200 -and $resp.StatusCode -lt 500) { Write-Output "true" } else { Write-Output "false" }
  } catch {
    if ($_.Exception.Response -and $_.Exception.Response.StatusCode) {
      $code = [int]$_.Exception.Response.StatusCode
      if ($code -eq 401 -or $code -eq 403 -or $code -eq 405) { Write-Output "true" } else { Write-Output "false" }
    } else {
      Write-Output "false"
    }
  }`;
  const result = runPowerShell(command, timeoutMs);
  const out = String(result.stdout || '').trim().toLowerCase();
  return out === 'true';
}

class OnvifProbe {
  check(camera) {
    if (!camera.capabilities.supports_onvif) return false;
    const ports = camera.onvifPorts || [80, 8899];
    for (const port of ports) {
      if (checkOnvifEndpoint(camera.ip, port, camera.login, camera.password, 4500)) return true;
    }
    return false;
  }
}

module.exports = { OnvifProbe };
