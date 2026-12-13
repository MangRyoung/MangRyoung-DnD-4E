/* 조우 판: 토큰의 「오른쪽 오버레이」 체크 → 판 표시 · 저장 · 토큰 속성 ov4e */
const H = require('./h');
(async () => {
  const t = await H.start({});
  const p = t.page, out = {};
  await H.openMon(p, 'enc');
  await p.click('#encNew');
  await p.click('#encPick .mrow >> nth=0');
  await p.click('.etok >> nth=0');
  await p.selectOption('[data-tov="0"]', '초대형');
  out.mark = await p.$$eval('.etok.ov', (e) => e.length);
  out.ring = await p.$eval('.etok.ov', (e) => getComputedStyle(e).boxShadow.slice(0, 40));
  await p.fill('#encName', '오버레이 시험');
  await p.click('#encSave');
  await p.waitForFunction(() => /저장했어요/.test(document.getElementById('encMsg').textContent));
  out.saved = await p.evaluate(() => Object.values(window.__FAKE_DB.dnd4e_enc)[0].toks.map((x) => [x.ov || 0, x.ovsz || '']));
  out.xml = await p.evaluate(async () => { const m = Object.values(window.__FAKE_DB.dnd4e_enc)[0].mons; const k = Object.keys(m)[0]; const a = await D4EMon.tokenPart(m[k], 'X', { x: 0, y: 0, z: 1, size: 1, ov: 1, ovsz: '초대형' }); const b = await D4EMon.tokenPart(m[k], 'Y', { x: 0, y: 0, z: 1, size: 1, ov: 0 }); return { on: /<key>ov4e<\/key>\s*<value class="string">1</.test(a.xml), sz: /<key>ov4esz<\/key>\s*<value class="string">초대형</.test(a.xml), off: /ov4e/.test(b.xml) }; });
  await p.selectOption('[data-tov="0"]', '');
  out.unmark = await p.$$eval('.etok.ov', (e) => e.length);
  await p.selectOption('[data-tov="0"]', '대형');
  out.sel = await p.$eval('[data-tov="0"]', (e) => e.value);
  await p.screenshot({ path: 'shots/d_enc_ov.png' });
  out.errors = t.errors;
  console.log(JSON.stringify(out, null, 1));
  await t.close();
})();
