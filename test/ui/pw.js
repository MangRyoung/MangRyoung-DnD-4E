/* 몬스터 편집: 파워 틀이 칸으로 열리는지, 칩 · 가져오기 · 접기 · 그림 자르기 */
const H = require('./h');
const fs = require('fs');
(async () => {
  const mobile = process.argv[2] === 'm';
  const t = await H.start(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  const p = t.page, tag = mobile ? 'm_' : 'd_';
  const out = {};
  await H.openMon(p, 'list');
  await p.click('#monNew');
  await p.fill('[data-mf="lv"]', '8'); await p.dispatchEvent('[data-mf="lv"]', 'change');
  await p.click('[data-mact="fill"]');
  await p.click('[data-madd="A"]'); await p.click('[data-madd="C"]');
  const keys = await p.$$eval('[data-mpre]', (b) => b.map((x) => x.getAttribute('data-mpre')));
  for (const k of keys) await p.click('[data-mpre="' + k + '"]');
  out.presets = keys.length;
  out.rawCards = await p.$$eval('.mf-pw', (c) => c.filter((x) => x.querySelector('[data-mpsplit]')).map((x) => x.querySelector('.pw-n').value));
  // 칩: 첫 파워(범위 공격)에 둔화 + 지속 피해, 기간 바꾸기
  await p.click('[data-mchip="0:slowed"]');
  await p.selectOption('.mf-pw[data-pi="0"] [data-mf="px._dur"]', '이 몬스터의 다음 턴 끝까지');
  await p.click('[data-mchip="0:ongo"]');
  await p.click('[data-mphalf="0"]');
  out.hit0 = await p.inputValue('.mf-pw[data-pi="0"] [data-mf="px.hit"]');
  out.miss0 = await p.inputValue('.mf-pw[data-pi="0"] [data-mf="px.miss"]');
  const before = await p.inputValue('.mf-pw[data-pi="0"] [data-mf="px.dice"]');
  await p.click('.mf-pw[data-pi="0"] [data-mpstd][data-mul="1.25"]');
  out.dice = [before, await p.inputValue('.mf-pw[data-pi="0"] [data-mf="px.dice"]')];
  // 가져오기
  await p.click('[data-mact="borrow"]');
  await p.fill('#pwBorrowQ', '놀 악마'); 
  await p.waitForSelector('.pw-brow');
  out.borrowRows = await p.$$eval('.pw-brow', (r) => r.length);
  out.borrowFirst = await p.$eval('.pw-brow', (r) => r.innerText.replace(/\n/g, ' | ').slice(0, 160));
  const n0 = await p.$$eval('.mf-pw', (c) => c.length);
  await p.click('.pw-brow');
  out.afterBorrow = (await p.$$eval('.mf-pw', (c) => c.length)) - n0;
  await p.screenshot({ path: 'shots/' + tag + 'pw_open.png', fullPage: true });
  await p.click('[data-mact="foldall"]');
  out.folded = await p.$$eval('.mf-pw.fold', (c) => c.length);
  // 그림: 세로로 긴 그림을 넣고 자르기 창
  const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 600; const x = c.getContext('2d'); x.fillStyle = '#356'; x.fillRect(0, 0, 300, 600); x.fillStyle = '#fc8'; x.beginPath(); x.arc(150, 120, 80, 0, 7); x.fill(); return c.toDataURL('image/png').split(',')[1]; });
  fs.writeFileSync('/tmp/tall.png', Buffer.from(png, 'base64'));
  const pick = p.waitForEvent('filechooser');
  await p.click('button[data-mpic="file"]');
  await (await pick).setFiles('/tmp/tall.png');
  await p.waitForSelector('.crop-box');
  await p.screenshot({ path: 'shots/' + tag + 'crop.png' });
  await p.click('[data-crop="ok"]');
  await p.waitForSelector('.mf-imgbox img');
  out.img = await p.$eval('.mf-imgbox img', (i) => i.src.slice(0, 22));
  // 붙여넣기
  await p.click('[data-mpic="del"]');
  await p.evaluate(async (b64) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); const dt = new DataTransfer(); dt.items.add(new File([u], 'c.png', { type: 'image/png' })); document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }, png);
  await p.waitForSelector('.crop-box'); await p.keyboard.press('Enter');
  await p.waitForSelector('.mf-imgbox img');
  out.pasted = true;
  await p.fill('[data-mf="n"]', '시험 몬스터');
  await p.screenshot({ path: 'shots/' + tag + 'pw_fold.png', fullPage: true });
  await p.click('[data-mact="save"]');
  await p.waitForSelector('#monView .mblock');
  out.saved = await p.evaluate(() => { const d = Object.values(window.__FAKE_DB.dnd4e_mon)[0]; return { n: d.n, pw: d.pw.length, keys: Object.keys(d.pw[0]).join(','), t0: d.pw[0].t, img: !!d.img }; });
  out.listBack = await p.$eval('.mongrid', (g) => !g.classList.contains('editing'));
  console.log(JSON.stringify(out, null, 1)); console.log('errors', t.errors);
  await t.close();
})().catch((e) => { console.error(e); process.exit(1); });
