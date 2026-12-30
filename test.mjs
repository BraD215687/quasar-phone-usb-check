import test from 'node:test';
import assert from 'node:assert/strict';
import { probe, browserSupport } from './probe.js';

const bulk = [{ type: 'bulk', direction: 'in' }, { type: 'bulk', direction: 'out' }];
function board({ deviceClass = 255, claimError = null, configured = true } = {}) {
  const calls = [];
  const configuration = { interfaces: [{ interfaceNumber: 0, alternate: { interfaceClass: deviceClass, endpoints: bulk } }] };
  const device = {
    productName: 'Mock command device', vendorId: 0x1a86, productId: 0x55d3,
    opened: false, configuration: configured ? configuration : null, configurations: [{ configurationValue: 1 }],
    async open() { calls.push('open'); this.opened = true; },
    async selectConfiguration(value) { calls.push(['config', value]); this.configuration = configuration; },
    async claimInterface(value) { calls.push(['claim', value]); if (claimError) throw new Error(claimError); },
    async releaseInterface(value) { calls.push(['release', value]); },
    async close() { calls.push('close'); this.opened = false; },
    transferOut() { throw new Error('MUST NOT WRITE'); }, controlTransferOut() { throw new Error('MUST NOT WRITE'); }
  };
  return { device, calls, usb: { async requestDevice(options) { calls.push(['request', options]); return device; } } };
}
test('unsupported/insecure browsers give a visible explanation', () => {
  assert.match(browserSupport(false, {}), /HTTPS/);
  assert.match(browserSupport(true, {}), /Chrome/);
  assert.equal(browserSupport(true, { requestDevice() {} }), '');
});
test('successful probe claims/releases and closes without any USB transfers', async () => {
  const b = board(); const r = await probe(b.usb);
  assert.equal(r.state, 'ok'); assert.equal(r.info.vendor, '0x1A86');
  assert.deepEqual(b.calls.slice(1), ['open', ['claim', 0], ['release', 0], 'close']);
  assert.equal(b.device.opened, false);
});
test('Android denied interface is not falsely reported ready and still closes', async () => {
  const b = board({ claimError: 'Access denied' }); const r = await probe(b.usb);
  assert.equal(r.title, 'USB access blocked'); assert.equal(r.results[0].detail, 'Access denied');
  assert.equal(b.device.opened, false);
});
test('HID interfaces are never claimed', async () => {
  const b = board({ deviceClass: 3 }); const r = await probe(b.usb);
  assert.equal(r.title, 'No command interface found');
  assert.equal(b.calls.some(c => Array.isArray(c) && c[0] === 'claim'), false);
});
test('unconfigured devices use their declared configuration', async () => {
  const b = board({ configured: false }); assert.equal((await probe(b.usb)).state, 'ok');
  assert.deepEqual(b.calls[2], ['config', 1]);
});
test('unknown vendor is not opened', async () => {
  const b = board(); b.device.vendorId = 1; const r = await probe(b.usb);
  assert.equal(r.title, 'USB device found'); assert.equal(b.calls.includes('open'), false);
});
test('canceled picker has a useful result', async () => {
  const r = await probe({ async requestDevice() { throw Object.assign(new Error(), { name: 'NotFoundError' }); } });
  assert.equal(r.title, 'No device selected');
});
test('a failed open never reports serial readiness', async () => {
  const b = board(); b.device.open = async () => { throw new Error('Not permitted'); };
  const r = await probe(b.usb); assert.equal(r.state, 'error'); assert.equal(r.detail, 'Not permitted');
});

test('wide picker removes vendor filters and identifies unknown hardware without opening', async () => {
  const b = board(); b.device.vendorId = 0x1234;
  const r = await probe(b.usb, undefined, { showAll: true });
  assert.deepEqual(b.calls, [['request', { filters: [] }]]);
  assert.equal(r.info.vendor, '0x1234'); assert.equal(r.title, 'USB device found');
});

test('wide picker still checks recognized command hardware', async () => {
  const b = board(); const r = await probe(b.usb, undefined, { showAll: true });
  assert.equal(r.state, 'ok'); assert.equal(b.device.opened, false);
});

test('permission denial is distinguished from an empty or canceled picker', async () => {
  for (const name of ['NotAllowedError', 'SecurityError']) {
    const r = await probe({ async requestDevice() { throw Object.assign(new Error('Blocked'), { name }); } });
    assert.equal(r.title, 'USB permission denied or blocked');
  }
});

test('a vanished device after selection is not mislabeled as a canceled picker', async () => {
  const b = board(); b.device.open = async () => { throw Object.assign(new Error('Device vanished'), { name: 'NotFoundError' }); };
  const r = await probe(b.usb);
  assert.equal(r.title, 'USB check could not finish'); assert.equal(r.info.vendor, '0x1A86');
});
