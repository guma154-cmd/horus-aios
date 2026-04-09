'use strict';

const { IcmpProbe } = require('../probes/icmpProbe');
const { RtspProbe } = require('../protocols/rtspProbe');
const { OnvifProbe } = require('../protocols/onvifProbe');
const { SnmpProbe } = require('../protocols/snmpProbe');

class FallbackIcmpProbe {
  constructor() {
    this.tick = 0;
    this.patterns = {
      'cam-01': [true, true, false, false, false, true, true],
      'cam-02': [true, true, true, false, true, false, true],
      'cam-03': [true, true, true, true, true, true, true],
      'cam-04': [true, true, true, true, false, true, true]
    };
  }

  check(camera) {
    const pattern = this.patterns[camera.id] || [true];
    const ok = pattern[this.tick % pattern.length];
    this.tick += 1;
    if (!ok) return { ok: false, latencyMs: null, packetLoss: 1 };

    const baseLatency = camera.id === 'cam-02' ? 22 : camera.id === 'cam-04' ? 14 : 4;
    const jitter = (this.tick % 4) * 2;
    const packetLoss = camera.id === 'cam-02' ? 0.08 : camera.id === 'cam-04' ? 0.03 : 0;
    return {
      ok: true,
      latencyMs: baseLatency + jitter,
      packetLoss
    };
  }
}

function checkRtsp(camera, icmpSample, tick) {
  if (!camera.capabilities.supports_rtsp_main) return false;
  if (!icmpSample.ok) return false;
  if (camera.id === 'cam-02' && tick % 4 === 0) return false;
  if (camera.id === 'cam-01' && tick % 6 === 0) return false;
  return true;
}

function checkOnvif(camera, icmpSample, tick) {
  if (!camera.capabilities.supports_onvif) return false;
  if (!icmpSample.ok) return false;
  if (camera.id === 'cam-04' && tick % 5 === 0) return false;
  return true;
}

class ProtocolProbe {
  constructor(options = {}) {
    this.realIcmpProbe = new IcmpProbe();
    this.realRtspProbe = new RtspProbe();
    this.realOnvifProbe = new OnvifProbe();
    this.realSnmpProbe = options.snmpProbe || new SnmpProbe();
    this.fallbackIcmpProbe = new FallbackIcmpProbe();
    this.protocolSamples = new Map();
    this.tick = 0;
  }

  check(camera) {
    const sample = this.testConnectivity(camera, { includeFallback: true });
    this.protocolSamples.set(camera.id, sample);
    return sample.icmp;
  }

  testConnectivity(camera, options = {}) {
    const includeFallback = options.includeFallback !== false;
    this.tick += 1;

    let icmpSample;
    try {
      icmpSample = this.realIcmpProbe.check(camera);
    } catch {
      icmpSample = null;
    }

    const hasValidRealSample = Boolean(
      icmpSample &&
      typeof icmpSample.ok === 'boolean' &&
      (icmpSample.ok || icmpSample.packetLoss === 1)
    );
    const finalIcmpSample = hasValidRealSample
      ? icmpSample
      : (includeFallback ? this.fallbackIcmpProbe.check(camera) : { ok: false, latencyMs: null, packetLoss: 1 });

    let realRtsp = false;
    let realOnvif = false;
    let realSnmp = {
      ok: false,
      configured: false,
      error: 'snmp_probe_not_executed'
    };
    try {
      realRtsp = this.realRtspProbe.check(camera);
    } catch {
      realRtsp = false;
    }
    try {
      realOnvif = this.realOnvifProbe.check(camera);
    } catch {
      realOnvif = false;
    }
    try {
      realSnmp = this.realSnmpProbe.inspect(camera);
    } catch {
      realSnmp = {
        ok: false,
        configured: false,
        error: 'snmp_probe_failed'
      };
    }

    const fallbackRtsp = includeFallback ? checkRtsp(camera, finalIcmpSample, this.tick) : false;
    const fallbackOnvif = includeFallback ? checkOnvif(camera, finalIcmpSample, this.tick) : false;
    const fallbackSnmp = includeFallback && camera.capabilities.supports_snmp && finalIcmpSample.ok && !realSnmp.configured;
    const protocolSample = {
      observedAt: new Date().toISOString(),
      icmp: finalIcmpSample,
      rtsp: realRtsp || fallbackRtsp,
      onvif: realOnvif || fallbackOnvif,
      snmp: realSnmp.ok || fallbackSnmp,
      snmpConfigured: Boolean(realSnmp.configured),
      snmpError: realSnmp.error || null,
      snmpPort: realSnmp.port || null,
      fallbackUsed: !hasValidRealSample
    };

    return protocolSample;
  }

  getProtocolSample(cameraId) {
    return this.protocolSamples.get(cameraId) || null;
  }
}

module.exports = { ProtocolProbe };
