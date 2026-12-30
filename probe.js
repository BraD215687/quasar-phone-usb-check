// WebUSB descriptor/access probe only. No transfers or vendor/serial commands.
export const filters = Object.freeze([{ vendorId: 0x1a86 }, { vendorId: 0x303a }]);
export const hex = value => '0x' + value.toString(16).toUpperCase().padStart(4, '0');

export function browserSupport(secure, usb) {
  if (!secure) return 'Open the HTTPS page in Chrome; USB access is unavailable on this connection.';
  if (!usb || typeof usb.requestDevice !== 'function') return 'This browser does not expose WebUSB. Open this link directly in Chrome on your phone.';
  return '';
}

export async function probe(usb, onStage = () => {}, { showAll = false } = {}) {
  let device;
  let info;
  const results = [];
  try {
    onStage(showAll ? 'Choose a USB device' : 'Choose MAKCU', showAll ? 'This picker removes the manufacturer filter. Select the device connected through MAKCU’s command/data cable.' : 'Select MAKCU, USB Serial or WCH, and allow Chrome access if asked.');
    device = await usb.requestDevice({ filters: showAll ? [] : filters });
    info = { name: device.productName || 'USB device', vendor: hex(device.vendorId), product: hex(device.productId) };
    if (!filters.some(f => f.vendorId === device.vendorId))
      return { state: 'warning', title: 'USB device found', detail: 'This manufacturer was hidden by the first picker. The name and IDs are shown below; this does not confirm it is MAKCU. This device was not opened.', info, results };
    onStage('Opening USB device…', 'Reading interfaces and checking browser access. No commands are sent.');
    await device.open();
    if (!device.configuration) {
      const config = device.configurations?.[0];
      if (!config) throw new Error('This device exposes no USB configuration.');
      await device.selectConfiguration(config.configurationValue);
    }
    const interfaces = device.configuration.interfaces;
    let accessible = 0, candidates = 0;
    for (const iface of interfaces) {
      const alternate = iface.alternate;
      const endpoints = alternate?.endpoints || [];
      const serialLike = [0xff, 0x0a].includes(alternate?.interfaceClass)
        && endpoints.some(e => e.type === 'bulk' && e.direction === 'in')
        && endpoints.some(e => e.type === 'bulk' && e.direction === 'out');
      if (!serialLike) {
        results.push({ number: iface.interfaceNumber, ok: false, skipped: true, detail: alternate?.interfaceClass === 3 ? 'HID interface skipped; use MAKCU’s command/data port.' : 'Not a supported bulk serial interface.' });
        continue;
      }
      candidates++;
      let claimed = false;
      try {
        await device.claimInterface(iface.interfaceNumber); claimed = true;
        await device.releaseInterface(iface.interfaceNumber); claimed = false;
        accessible++;
        results.push({ number: iface.interfaceNumber, ok: true, detail: 'Browser access available.' });
      } catch (error) {
        results.push({ number: iface.interfaceNumber, ok: false, detail: error.message || String(error) });
      } finally {
        if (claimed) { try { await device.releaseInterface(iface.interfaceNumber); } catch { /* Device may have been unplugged. */ } }
      }
    }
    if (accessible > 0) return {
      state: 'ok', title: 'USB access available',
      detail: 'Chrome opened a serial-like interface. This is the first compatibility check—not a working relay or a confirmed MAKCU command exchange.', info, results
    };
    return {
      state: 'warning', title: candidates ? 'USB access blocked' : 'No command interface found',
      detail: candidates ? 'The device is visible, but Chrome could not claim its serial interface. Android may already own it; a browser-only relay is not confirmed.' : 'Check that the phone is connected to MAKCU’s command/data port rather than its mouse-output port.', info, results
    };
  } catch (error) {
    if (!device && error.name === 'NotFoundError') return { state: 'warning', title: 'No device selected', detail: showAll ? 'If this picker was empty too, Chrome is not offering the connected USB device even without a manufacturer filter. Check the command/data port, OTG and a data-capable cable. Canceling also gives this result.' : 'If the picker was empty, try Show all USB devices below. Canceling also gives this result; it does not mean permission was denied.', results };
    if (['NotAllowedError', 'SecurityError'].includes(error.name)) return { state: 'warning', title: 'USB permission denied or blocked', detail: error.message || 'Chrome or Android blocked USB access. Open this HTTPS page directly in Chrome and approve its USB prompt.', info, results };
    return { state: 'error', title: 'USB check could not finish', detail: error.message || String(error), info, results };
  } finally {
    if (device?.opened) { try { await device.close(); } catch { /* Unplugging can close the device before cleanup. */ } }
  }
}
