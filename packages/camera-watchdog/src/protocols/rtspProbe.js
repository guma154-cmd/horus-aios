'use strict';

const { runPowerShell, parseBooleanStdout } = require('./protocolCommandUtils');

class RtspProbe {
  check(camera) {
    if (!camera.capabilities.supports_rtsp_main) return false;
    const port = camera.rtspPort || 554;
    const command = `Test-NetConnection -ComputerName ${camera.ip} -Port ${port} -InformationLevel Quiet`;
    const result = runPowerShell(command, 3500);
    const boolValue = parseBooleanStdout(result);
    return boolValue === true;
  }
}

module.exports = { RtspProbe };
