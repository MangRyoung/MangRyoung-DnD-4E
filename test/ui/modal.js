/* 조우 판에서: 토큰 그림 붙여넣기 · 사본 고치기 창(두 칸) · 토큰 묶음 받기가 그대로 되는지 */
const H = require('./h');
(async () => {
  const t = await H.start();
  const p = t.page, out = {};
  await H.openMon(p, 'enc');
  await p.click('#encNew');
  await p.fill('#encQ', '가즈 정신');
  await p.click('#encPick .mrow >> nth=0');
  const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 200; c.height = 200; c.getContext('2d').fillRect(0, 0, 200, 200); return c.toDataURL('image/png').split(',')[1]; });
  await p.evaluate(async (b64) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); const dt = new DataTransfer(); dt.items.add(new File([u], 'c.png', { type: 'image/png' })); document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }, png);
  await p.waitForSelector('.crop-box'); await p.click('[data-crop="ok"]');
  await p.waitForFunction(() => /url\(/.test(document.querySelector('.etok').style.background));
  out.pasteOnToken = true;
  await p.click('[data-tedit]');
  await p.waitForSelector('#encModal .mform');
  out.modal = await p.evaluate(() => ({ folded: document.querySelectorAll('#encModal .mf-pw.fold').length, pw: document.querySelectorAll('#encModal .mf-pw').length, twoCol: getComputedStyle(document.querySelector('#encModal .mf-cols')).display, raw: document.querySelectorAll('#encModal [data-mpsplit]').length }));
  await p.screenshot({ path: 'shots/d_modal.png' });
  await p.click('#encModal [data-mpre="regen"]');
  await p.click('#encModal [data-mact="save"]');
  await p.waitForFunction(() => !document.getElementById('encModal'));
  out.afterEdit = await p.$eval('#encSel .mblock', (b) => /재생/.test(b.innerText));
  console.log(JSON.stringify(out, null, 1)); console.log('errors', t.errors);
  await t.close();
})().catch((e) => { console.error(e); process.exit(1); });
