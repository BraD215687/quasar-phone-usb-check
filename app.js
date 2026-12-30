import { browserSupport, probe } from './probe.js?v=0.1.1';
const $ = id => document.getElementById(id);
let busy = false;
function stage(title, detail, state = '') {
  $('status').textContent = title;
  $('status').dataset.state = state;
  $('detail').textContent = detail;
}
function showResult(result) {
  stage(result.title, result.detail, result.state);
  $('device').replaceChildren();
  $('device').hidden = !result.info;
  if (result.info) for (const [key, value] of Object.entries(result.info)) {
    const term = document.createElement('dt'), description = document.createElement('dd');
    term.textContent = key[0].toUpperCase() + key.slice(1); description.textContent = value;
    $('device').append(term, description);
  }
  $('interfaces').replaceChildren();
  for (const item of result.results || []) {
    const row = document.createElement('li');
    row.dataset.state = item.ok ? 'ok' : item.skipped ? '' : 'warning';
    row.textContent = `Interface ${item.number}: ${item.detail}`;
    $('interfaces').append(row);
  }
}
const unsupported = browserSupport(window.isSecureContext, navigator.usb);
stage(unsupported ? 'Browser USB unavailable' : 'Ready to check', unsupported || 'One tap checks whether Chrome can open the command interface.', unsupported ? 'warning' : '');
$('platform').textContent = /Android/i.test(navigator.userAgent) ? 'Android browser' : 'Open this on your phone to check its USB connection';
function setButtonsDisabled(disabled) {
  $('check').disabled = disabled;
  $('show-all').disabled = disabled;
}
setButtonsDisabled(Boolean(unsupported));
async function runCheck(showAll) {
  if (busy) return;
  busy = true; setButtonsDisabled(true);
  $('device').hidden = true;
  $('interfaces').replaceChildren();
  try { showResult(await probe(navigator.usb, stage, { showAll })); }
  finally { busy = false; setButtonsDisabled(Boolean(browserSupport(window.isSecureContext, navigator.usb))); }
}
$('check').addEventListener('click', () => runCheck(false));
$('show-all').addEventListener('click', () => runCheck(true));
