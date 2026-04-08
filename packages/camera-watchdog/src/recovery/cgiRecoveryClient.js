'use strict';

class CgiRecoveryClient {
  reboot(camera) {
    const endpoint = camera.recovery && camera.recovery.cgiRebootEndpoint;
    if (!endpoint) {
      return { success: false, detail: 'missing_cgi_endpoint' };
    }

    return { success: true, detail: `reboot_requested:${endpoint}` };
  }
}

module.exports = { CgiRecoveryClient };
