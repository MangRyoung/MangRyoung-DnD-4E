/* GM 브라우저에 남은 남의 시트 사본: 팀 그림을 따라가는지, 올린 뒤 주인이 고친 것을 받는지 (2026-12-16) */
const H = require('./h');
const crypto = require('crypto');
const GM = crypto.createHash('sha256').update('d4e:abc').digest('hex').slice(0, 24);
const IMG = (n) => 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7#' + 'a'.repeat(n);
const DOC = { name: '남의 시트', level: 6, owner: '주인', ownerHash: 'x', team: '', priv: false, choices: {}, abilities: { Strength: 18, Constitution: 12, Dexterity: 16, Intelligence: 10, Wisdom: 14, Charisma: 10 }, sum: {}, set: 'set_bidan', setInit: 'set_bidan', grants: [], tok: IMG(9), at: 1000 };
(async () => {
  const t = await H.start({});
  const p = t.page, base = p.url(), bad = [];
  const check = (what, ok, got) => { console.log(ok ? 'ok ' : 'BAD', what, got === undefined ? '' : JSON.stringify(got)); if (!ok) bad.push(what); };
  p.on('dialog', (d) => d.accept().catch(() => {}));
  /* 가짜 DB 를 다음 화면으로 넘긴다 */
  await p.context().addInitScript(() => {
    const s = sessionStorage.getItem('fdb');
    if (s) window.__FAKE_DB = JSON.parse(s);
  });
  /* 화면을 새로 연다. f 로 DB 를 먼저 바꿀 수 있다 */
  const open = async (q, f, arg) => {
    if (f) await p.evaluate(f, arg);
    await p.evaluate(() => sessionStorage.setItem('fdb', JSON.stringify(window.__FAKE_DB)));
    await p.goto(base + (q || ''));
    await p.waitForFunction(() => window.D4EApp && D4EApp.db && D4EApp.db() && !/데이터를 찾는 중/.test(document.getElementById('status').textContent), null, { timeout: 60000 });
    await p.waitForTimeout(1500);
  };
  const loc = () => p.evaluate(() => new Promise((ok) => { const q = indexedDB.open('d4e'); q.onsuccess = () => { const g = q.result.transaction('kv').objectStore('kv').get('chars'); g.onsuccess = () => { q.result.close(); ok(g.result.c_x); }; }; }));
  /* 1. 표가 없는 옛 사본(그림이 옛것) → 열자마자 팀 그림 */
  const old = Object.assign({}, DOC, { id: 'c_x', foreign: true, fat: 1000, mt: 77, tok: IMG(1), level: 4 });
  await open('', ([d, o, gm]) => {
    window.__FAKE_DB = { dnd4e_char: { c_x: d }, dnd4e_cfg: { gm: { hashes: [gm], names: ['GM'] } } };
    localStorage.setItem('d4e_sign', JSON.stringify({ name: 'GM', secret: 'abc' }));
    return new Promise((ok) => { const q = indexedDB.open('d4e'); q.onsuccess = () => { const x = q.result.transaction('kv', 'readwrite'); x.objectStore('kv').put({ c_x: o }, 'chars'); x.oncomplete = () => { q.result.close(); ok(); }; }; });
  }, [DOC, old, GM]);
  let c = await loc();
  check('옛 사본이 팀 그림을 받음', c.tok === IMG(9), c.tok.length);
  check('옛 사본이 팀 판으로 맞춰지고 전 것은 남음', c.level === 6 && c.old && c.old.ch.level === 4 && c.mt === c.fmt, [c.level, c.old && c.old.ch.level]);
  await p.selectOption('#chSel', 'c_x');
  await p.click('#chVer');
  await p.waitForTimeout(500);
  c = await loc();
  check('버전 단추로 되돌림', c.level === 4 && c.old.ch.level === 6, [c.level, c.old.ch.level]);
  await p.click('#chVer');
  await p.waitForTimeout(500);
  c = await loc();
  check('다시 팀 판으로', c.level === 6 && c.old.ch.level === 4, [c.level, c.old.ch.level]);
  /* 2. 가져와서 안 고친 사본은 「고친 것 없음」이고 통째로 따라간다 */
  await open('?sheet=c_x&edit=1');
  await p.selectOption('#chTeam', '');
  c = await loc();
  check('안 고친 사본', c.mt === c.fmt, [c.mt, c.fmt]);
  await open('', () => Object.assign(window.__FAKE_DB.dnd4e_char.c_x, { name: '주인이 고침', at: Date.now() }));
  c = await loc();
  check('주인이 고친 것을 받음', c.name === '주인이 고침', c.name);
  /* 3. GM 이 바꿔 둔 그림은 지키고, 올린 뒤에는 다시 따라간다 */
  await open('?sheet=c_x&edit=1');
  await p.setInputFiles('#tokFile', { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') });
  await p.waitForTimeout(800);
  const mine = (await loc()).tok;
  await open('', (g) => Object.assign(window.__FAKE_DB.dnd4e_char.c_x, { tok: g, at: Date.now() }), IMG(3));
  c = await loc();
  check('GM 이 바꾼 그림은 그대로', c.tok === mine && mine !== IMG(9), [c.tok.length, mine.length]);
  await p.selectOption('#chSel', 'c_x');
  await p.waitForTimeout(400);
  await p.click('#chShare');
  await p.waitForTimeout(1200);
  const up = await p.evaluate(() => window.__FAKE_DB.dnd4e_char.c_x);
  check('GM 이 올려도 주인은 그대로', up.ownerHash === 'x' && up.owner === '주인' && up.tok === mine, up.owner);
  await open('', (g) => Object.assign(window.__FAKE_DB.dnd4e_char.c_x, { name: '주인이 또 고침', tok: g, at: Date.now() }), IMG(5));
  c = await loc();
  check('올린 뒤 주인이 고친 것을 받음', c.name === '주인이 또 고침' && c.tok === IMG(5), [c.name, c.tok.length]);
  console.log('errors', t.errors);
  await t.close();
  if (bad.length || t.errors.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
