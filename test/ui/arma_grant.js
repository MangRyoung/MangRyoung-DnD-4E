/* 아르마에 룰 DB 파워 붙이기(12-29): 고치기 창에서 찾아 붙이고 떼기 → 저장 모양 → 시트 카드 · 맵툴 자료(낀 것은 켜짐, 가방 것은 꺼짐). node test/ui/arma_grant.js [m] */
const H = require('./h');
const arma = (id, n, r) => ({ el: { id, n, t: 'Magic Item', src: ['아르마'], sp: { 'Magic Item Type': 'Arma', '슬롯': '1' }, r }, set: 'set_bidan', by: '시험', at: 1 });
(async () => {
  const mobile = process.argv[2] === 'm';
  const t = await H.start(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  t.page.setDefaultTimeout(15000);
  const p = t.page, tag = mobile ? 'm_' : 'd_', out = {}, base = p.url();
  await p.waitForFunction(() => D4EApp.db && D4EApp.db(), null, { timeout: 60000 });
  const id = await p.evaluate(() => {
    const at = (n) => D4EApp.db().byType['Power'].find((e) => e.n === n).id;
    return { sword: Object.values(D4EApp.db().byId).find((e) => e.t === 'Weapon' && e.n === 'Longsword').id, tide: at('Tide of Iron'), cleave: at('Cleave') };
  });
  const g = (x) => ['grant', { name: x, type: 'Power' }];
  const house = { ID_HOUSE_ARMA_W: arma('ID_HOUSE_ARMA_W', '밀어내는 방패', [g(id.tide)]), ID_HOUSE_ARMA_B: arma('ID_HOUSE_ARMA_B', '가르는 날', [g(id.cleave)]) };
  const eq = { main: id.sword, arma: ['ID_HOUSE_ARMA_W'], armaBag: ['ID_HOUSE_ARMA_B'] };
  const doc = { name: '붙임 시험', level: 6, owner: '시험', ownerHash: '', team: '', priv: false, choices: {}, abilities: { Strength: 18, Constitution: 14, Dexterity: 14, Intelligence: 10, Wisdom: 12, Charisma: 10 }, sum: {}, set: 'set_bidan', eq, equip: [id.sword].concat(eq.arma) };
  await p.context().addInitScript((d) => {
    window.__FAKE_DB = window.__FAKE_DB || d;
  }, { dnd4e_char: { c_a: doc }, dnd4e_house: house });
  p.on('dialog', (d) => d.accept().catch(() => {}));
  await p.goto(base + '?sheet=c_a&edit=1');
  await p.waitForFunction(() => document.getElementById('chName') && document.getElementById('chName').value && document.querySelector('#sheet [data-why="ac"]'), null, { timeout: 60000 });
  await p.waitForTimeout(500);
  out.cards = await p.$$eval('#sheet .pc', (x) => x.filter((e) => /Tide of Iron|Cleave/.test(e.textContent)).length);
  out.pw = await p.evaluate(() => {
    const pk = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(D4EMt.pasteText()), (c) => c.charCodeAt(0)))).list[0].props;
    const ar = JSON.parse(pk.ar4e).list;
    return JSON.parse(pk.pw4e).filter((x) => x.ar).map((x) => [x.n, x.ar, x.off || 0, x.vs, (ar.find((a) => a.id === x.ar) || {}).pw]);
  });
  await p.evaluate(() => D4EArma.edit(D4EApp.db().byId.ID_HOUSE_ARMA_W, 'set_bidan'));
  const ed = '#armaEd .ar-grant ';
  await p.locator(ed).scrollIntoViewIfNeeded();
  out.before = await p.$$eval(ed + '[data-ar-gr]', (x) => x.map((e) => e.textContent));
  await p.fill(ed + '[data-ar-grq]', 'cleav');
  await p.waitForSelector(ed + '[data-ar-gradd]');
  await p.locator(ed + '.ar-grl').scrollIntoViewIfNeeded();
  await p.screenshot({ path: 'shots/' + tag + 'arma_grant_find.png' });
  await p.click(ed + `[data-ar-gradd="${id.cleave}"]`);
  await p.click(ed + `[data-ar-gr="${id.tide}"] [data-ar-grx]`);
  out.after = await p.$$eval(ed + '[data-ar-gr]', (x) => x.map((e) => e.textContent));
  out.over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await p.screenshot({ path: 'shots/' + tag + 'arma_grant.png' });
  await p.click('#armaEd [data-ar-save]');
  await p.waitForTimeout(500);
  out.saved = await p.evaluate(() => JSON.stringify(D4EApp.db().byId.ID_HOUSE_ARMA_W.r));
  console.log(JSON.stringify(out, null, 1), 'errors', JSON.stringify(t.errors));
  await t.close();
})();
