# QUASAR phone USB check

[Open the phone check](https://brad215687.github.io/quasar-phone-usb-check/)

This is a standalone browser USB-access diagnostic for the proposed Android-to-MAKCU relay. It is **not a working movement relay**, and it does not update or replace the Windows QUASAR apps.

1. Enable OTG on the phone and connect MAKCU's command/data port using a data-capable cable/adapter. Keep the HID output connected to the gaming PC.
2. Open the HTTPS link above directly in Android Chrome.
3. Tap **Check MAKCU USB** and select the WCH/USB Serial/MAKCU device. Approve Chrome's USB permission yourself.
4. If the list is empty, tap **Show all USB devices**. This removes the manufacturer filter, but browser/Android restrictions still apply. Unknown manufacturers are identified without opening or claiming their interfaces.
5. Read the on-screen result. A successful access check does not confirm the serial protocol, firmware identity, networking or movement output. Hardware verification remains necessary.

The primary picker filters WCH (0x1A86) and Espressif (0x303A) devices. The wider picker uses an empty filter list. Permission-denied errors are reported separately from a canceled/empty chooser. For recognized WCH or Espressif manufacturers, the probe only opens the selected device, reads descriptors, and attempts to claim/release vendor/data interfaces with bulk input/output endpoints. It skips HID interfaces and closes the device at the end. It makes no bulk/control transfers, sends no serial or mouse commands, changes no firmware and does not read screen pixels. It has no telemetry or device-detail uploads. GitHub hosts the static files and may process ordinary hosting request metadata.

Browser access can fail if Android owns an interface or the USB serial implementation is unsupported. A phone appearing in OTG mode alone is not sufficient. USB support requires HTTPS and a user gesture/permission. See [Chrome WebUSB](https://developer.chrome.com/docs/capabilities/usb) and [Chrome serial/Android limitations](https://developer.chrome.com/docs/capabilities/serial).

No dependencies, APK, installation, service worker or device driver. Run software-only checks with `npm test` (Node's built-in test runner). Test fixtures never connect to physical USB hardware. These tests do not validate the OnePlus 11 or MAKCU.

Version 0.1.1. Source is MIT-licensed. Existing [Windows releases](https://github.com/BraD215687/quasar-downloads/releases/tag/v0.11.1) are unchanged.
