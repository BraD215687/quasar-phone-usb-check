import { browserSupport, probe } from './probe.js';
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
$('check').disabled = Boolean(unsupported);
$('check').addEventListener('click', async () => {
  if (busy) return;
  busy = true; $('check').disabled = true;
  try { showResult(await probe(navigator.usb, stage)); }
  finally { busy = false; $('check').disabled = Boolean(browserSupport(window.isSecureContext, navigator.usb)); }
});
