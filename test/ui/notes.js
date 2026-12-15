/* 세션 노트에서 들어오는 주소(js/app/20_from_notes.js): 새 시트 · 액자 · 고치기 */
const H = require('./h');
(async () => {
  const mobile = process.argv[2] === 'm';
  const t = await H.start(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  const p = t.page, tag = mobile ? 'm_' : 'd_', out = {};
  const base = p.url();
  /* 앱의 저장 길로 올라간 시트 한 장을 만들어 두고, 새로 여는 화면마다 가짜 DB 에 넣는다 */
  const doc = { name: '시험 레인저', level: 6, owner: '시험', ownerHash: 'x', team: '', priv: false, choices: {}, abilities: { Strength: 18, Constitution: 12, Dexterity: 16, Intelligence: 10, Wisdom: 14, Charisma: 10 }, sum: {}, set: 'set_bidan', grants: ['ID_HOUSE_INHERENT'] };
  await p.context().addInitScript((d) => { window.__FAKE_DB = { dnd4e_char: { c_t: d, c_p: Object.assign({}, d, { priv: true }) } }; }, doc);
  const ready = () => p.waitForFunction(() => window.D4EApp && D4EApp.db && D4EApp.db() && !/데이터를 찾는 중/.test(document.getElementById('status').textContent), null, { timeout: 60000 });
  await p.goto(base + '?newch=1&set=set_bidan&name=' + encodeURIComponent('노트에서'));
  await ready();
  await p.waitForTimeout(500);
  out.newch = [await p.inputValue('#chName'), p.url().includes('newch')];
  await p.goto(base + '?sheet=c_t&embed=1');
  await p.waitForSelector('#teamSheet .shead', { timeout: 60000 });
  out.embed = { top: await p.isVisible('header.top'), edit: await p.$$eval('#teamSheet [data-ts]', (b) => b.map((x) => x.textContent)), name: await p.$eval('#teamSheet h2', (h) => h.innerText), inh: await p.$$eval('#teamSheet .inh', (x) => x.length) };
  await p.screenshot({ path: 'shots/' + tag + 'notes_embed.png', fullPage: true });
  await p.goto(base + '?sheet=c_p&embed=1');
  await p.waitForFunction(() => /올리지 않은/.test(document.getElementById('teamSheet').textContent), null, { timeout: 60000 });
  out.priv = true;
  await p.goto(base + '?sheet=c_none');
  await p.waitForFunction(() => /없어요/.test(document.getElementById('teamSheet').textContent), null, { timeout: 60000 });
  out.none = true;
  console.log(JSON.stringify(out, null, 1)); console.log('errors', t.errors);
  await t.close();
})().catch((e) => { console.error(e); process.exit(1); });
