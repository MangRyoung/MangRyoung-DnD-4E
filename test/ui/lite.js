/* 12-19 망령 「supa 용량 문제도 검토」: 시트 목록은 큰 그림(초상 · 스탠딩 · 컷신) 없이 읽고, 연 시트 한 장만 통째로. 목록에서 고쳐 올려도 그림이 안 날아간다. node test/ui/lite.js */
const H = require('./h');
const crypto = require('crypto');
const GM = crypto.createHash('sha256').update('d4e:abc').digest('hex').slice(0, 24);
const IMG = (n) => 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#' + 'a'.repeat(n);
const BIG = 300000;
const doc = (name, hash) => ({ name, level: 6, owner: name + ' 주인', ownerHash: hash, team: '', priv: false, choices: {}, abilities: { Strength: 18, Constitution: 12, Dexterity: 16, Intelligence: 10, Wisdom: 14, Charisma: 10 }, sum: { hp: 50, ac: 18 }, set: 'set_bidan', setInit: 'set_bidan', grants: [], port: IMG(50), tok: IMG(50), face: IMG(BIG), stand: IMG(BIG), cut: IMG(BIG), vers: [{ label: '판', at: 1, snap: {} }], at: 1000 });
(async () => {
  const t = await H.start({});
  const p = t.page, base = p.url(), bad = [];
  const check = (what, ok, got) => { console.log(ok ? 'ok ' : 'BAD', what, got === undefined ? '' : JSON.stringify(got)); if (!ok) bad.push(what); };
  p.on('dialog', (d) => d.accept().catch(() => {}));
  await p.context().addInitScript(() => {
    const s = sessionStorage.getItem('fdb');
    if (s) window.__FAKE_DB = JSON.parse(s);
  });
  await p.evaluate(([a, b, gm]) => {
    window.__FAKE_DB = { dnd4e_char: { c_a: a, c_b: b }, dnd4e_cfg: { gm: { hashes: [gm], names: ['GM'] } } };
    sessionStorage.setItem('fdb', JSON.stringify(window.__FAKE_DB));
    localStorage.setItem('d4e_sign', JSON.stringify({ name: 'GM', secret: 'abc' }));
  }, [doc('가', 'x'), doc('나', GM), GM]);
  await p.goto(base);
  await p.waitForFunction(() => window.D4EApp && D4EApp.db && D4EApp.db() && !/데이터를 찾는 중/.test(document.getElementById('status').textContent), null, { timeout: 60000 });
  await p.waitForTimeout(2500);
  const reads = () => p.evaluate(() => window.__FAKE_READS.filter((r) => r.kind === 'dnd4e_char').map((r) => [r.cols.slice(0, 22), r.bytes]));
  let r0 = await reads();
  /* 시작할 때: 내 시트(나)는 처음이라 통째로 한 번, 남의 시트(가)는 안 받는다 */
  check('시작: 큰 읽기는 내 시트 하나만', r0.filter((x) => x[1] > BIG).length === 1 && r0.filter((x) => x[1] > BIG * 4).length === 0, r0);
  await p.click('[data-tab="team"]');
  await p.waitForSelector('#teamList .tcard', { timeout: 30000 });
  await p.waitForTimeout(500);
  const r1 = (await reads()).slice(r0.length);
  check('팀 목록: 그림 없이', r1.every((x) => x[1] < 20000) && r1.length > 0, r1);
  check('팀 카드 둘 · 초상 보임', (await p.$$eval('#teamList .tcard', (c) => c.length)) === 2 && (await p.$$eval('#teamList .tc-top img', (c) => c.length)) === 2);
  /* 시트 보기 · 한 장 요약은 목록에서 받은 것으로 — 더 읽지 않는다 */
  const card = (n) => p.locator('#teamList .tcard', { hasText: n });
  await card('가').locator('.tc-act button', { hasText: '시트 보기' }).click();
  await p.waitForSelector('#teamSheet:not([hidden]) .tsbar', { timeout: 30000 });
  const r2 = (await reads()).slice(r0.length + r1.length);
  check('시트 보기: 더 안 읽음', r2.length === 0 && /가/.test(await p.textContent('#teamSheet .tsbar')), r2);
  /* GM 이 목록에서 내리기 → 그림 · 버전이 남는다 */
  /* 「이 시트 고치기」는 그 한 장을 통째로(그림째) 받아 내 브라우저로 */
  await p.click('#teamSheet [data-ts=edit]');
  await p.waitForTimeout(1500);
  const r4 = (await reads()).slice(r0.length + r1.length);
  const ed = await p.evaluate(() => new Promise((ok) => { const q = indexedDB.open('d4e'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('chars'); g.onsuccess = () => { q.result.close(); ok(g.result.c_a || null); }; }; }));
  check('시트 고치기: 한 장만 통째로 · 그림째', r4.length === 1 && r4[0][1] > BIG * 3 && ed && ed.stand.length > BIG, [r4, ed && ed.stand.length]);
  await p.click('[data-tab="team"]');
  await p.waitForSelector('#teamList .tcard', { timeout: 30000 });
  await card('가').locator('.tc-act button', { hasText: '내리기' }).click();
  await p.waitForTimeout(1200);
  const a = await p.evaluate(() => window.__FAKE_DB.dnd4e_char.c_a);
  check('내리기: 그림 · 버전 그대로', a.priv === true && a.stand.length > BIG && a.cut.length > BIG && (a.vers || []).length === 1, [a.priv, a.stand.length, (a.vers || []).length]);
  /* 다시 열 때: 바뀐 것만 통째로 — 내리기로 바뀐 「가」(가져온 사본) 하나, 그대로인 내 시트 「나」는 안 받는다 */
  await p.evaluate(() => sessionStorage.setItem('fdb', JSON.stringify(window.__FAKE_DB)));
  await p.goto(base);
  await p.waitForFunction(() => window.D4EApp && D4EApp.db && D4EApp.db() && !/데이터를 찾는 중/.test(document.getElementById('status').textContent), null, { timeout: 60000 });
  await p.waitForTimeout(2500);
  const r3 = await reads();
  check('다시 열기: 바뀐 한 장만 통째로', r3.filter((x) => x[1] > BIG).length === 1 && r3.filter((x) => x[1] > BIG * 4).length === 0, r3);
  const total = r0.concat(r1, r2, r3).reduce((a, x) => a + x[1], 0);
  console.log('시트 문서 읽은 양', Math.round(total / 1024) + 'KB');
  console.log('errors', t.errors);
  await t.close();
  if (bad.length || t.errors.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
