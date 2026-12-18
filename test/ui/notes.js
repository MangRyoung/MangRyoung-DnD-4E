/* 세션 노트에서 들어오는 주소(js/app/20_from_notes.js): 새 시트 · 액자 · 고치기 */
const H = require('./h');
(async () => {
  const mobile = process.argv[2] === 'm';
  const t = await H.start(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  const p = t.page, tag = mobile ? 'm_' : 'd_', out = {};
  const base = p.url();
  /* 앱의 저장 길로 올라간 시트 한 장을 만들어 두고, 새로 여는 화면마다 가짜 DB 에 넣는다 */
  const doc = { name: '시험 레인저', level: 6, owner: '시험', ownerHash: 'x', team: '', priv: false, choices: {}, abilities: { Strength: 18, Constitution: 12, Dexterity: 16, Intelligence: 10, Wisdom: 14, Charisma: 10 }, sum: {}, set: 'set_bidan', grants: ['ID_HOUSE_INHERENT'] };
  await p.context().addInitScript((d) => {
    const enc = { id: 'e_t', name: '시험 조우', plv: 6, pn: 4, w: 1000, h: 700, cell: 50, ox: 0, oy: 0, mons: [], toks: [], note: '' };
    const mon = { id: 'm_t', n: '시험 괴물', lv: 6, role: 'Brute', tier: 'Standard', hp: 80, ac: 18, fort: 18, ref: 17, will: 16, pw: [] };
    window.__FAKE_DB = { dnd4e_char: { c_t: d, c_o: Object.assign({}, d, { ownerHash: '' }), c_p: Object.assign({}, d, { priv: true }) }, dnd4e_enc: { e_t: enc }, dnd4e_mon: { m_t: mon } };
  }, doc);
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
  /* 12-16: 노트 안에서 조우 · 몬스터 · 시트를 고치는 액자. 부모 창 대신 두는 틀이 제작기가 보내는 알림을 모은다 */
  const frame = async (q, sel) => {
    await p.goto(base.replace('index.html', 'css/app.css'));
    await p.evaluate((u) => { document.body.innerHTML = '<iframe id="fr" style="position:fixed;inset:0;width:100%;height:100%;border:0"></iframe>'; window.__got = []; window.addEventListener('message', (e) => e.data && e.data.d4e && window.__got.push(e.data)); document.getElementById('fr').src = u; }, base + q + '&embed=1');
    const f = await (await p.waitForSelector('#fr')).contentFrame();
    await f.waitForSelector(sel, { timeout: 60000 }); await p.waitForTimeout(400);
    return f;
  };
  const got = () => p.evaluate(() => window.__got.filter((x) => x.d4e !== 'size').map((x) => x.d4e + ':' + x.kind + ':' + x.id));
  let f = await frame('?enc=e_t', '#encName');
  out.enc = { name: await f.inputValue('#encName'), back: await f.isVisible('#encBack'), top: await f.isVisible('header.top') };
  await f.fill('#encName', '바꾼 이름'); out.encDirty = await f.evaluate(() => D4ENotes.unsaved());
  await f.click('#encSave'); await p.waitForTimeout(700); out.encSaved = [await f.evaluate(() => D4ENotes.unsaved()), await got()];
  await p.screenshot({ path: 'shots/' + tag + 'notes_enc.png' });
  f = await frame('?newenc=1&fold=f1&name=' + encodeURIComponent('새 판') + '&plv=6&pn=4', '#encName');
  out.newenc = [await f.inputValue('#encName')]; await f.click('#encSave'); await p.waitForTimeout(700); out.newenc.push((await got()).length);
  /* 12-19: 이 브라우저가 「조우 판」을 기억하고 있어도 몬스터를 열면 몬스터가 보여야 한다 */
  await p.evaluate(() => localStorage.setItem('d4e_monview', 'enc'));
  f = await frame('?mon=m_t', '#monView [data-mact=edit]'); await p.screenshot({ path: 'shots/' + tag + 'notes_mon.png' });
  out.mon = { list: await f.isVisible('#monList'), edit: await f.isVisible('#monView [data-mact=edit]'), enc: await f.isVisible('#encWrap') };
  await f.click('#monView [data-mact=edit]'); out.monDirty = await f.evaluate(() => D4ENotes.unsaved());
  await p.screenshot({ path: 'shots/' + tag + 'notes_mon2.png' });
  f = await frame('?newmon=1', '.mform'); out.newmon = true;
  f = await frame('?sheet=c_t&edit=1', '#teamSheet .hint'); await f.waitForFunction(() => /고칠 수 있어요/.test(document.getElementById('teamSheet').textContent), null, { timeout: 30000 }); out.editNo = true;
  f = await frame('?sheet=c_o&edit=1', '#chName'); await f.waitForFunction(() => document.getElementById('chName').value, null, { timeout: 30000 }); out.edit = [await f.inputValue('#chName'), await f.isVisible('#chDel'), await f.evaluate(() => D4ENotes.unsaved())];
  await p.screenshot({ path: 'shots/' + tag + 'notes_edit.png' });
  /* 12-16 PL 시험에서 찾은 것: 창 안에서 서명하면 멈췄던 「팀에 올리기」가 이어진다 */
  p.on('dialog', (d) => d.accept().catch(() => {}));
  f = await frame('?newch=1&set=set_bidan&name=' + encodeURIComponent('창에서'), '#chName'); await f.waitForFunction(() => document.getElementById('chName').value, null, { timeout: 30000 });
  out.sign = [await f.isVisible('#signBtn2')]; await f.click('#chShare'); await f.waitForSelector('#signBox:not([hidden])');
  await f.fill('#sgName', '시험 PL'); await f.fill('#sgSecret', 'abc'); await f.click('#sgSave'); await p.waitForTimeout(1500);
  out.sign.push(await f.isVisible('#signBox'), await f.isVisible('#signBtn2'), await f.textContent('#syncState'), (await got()).length);
  await p.screenshot({ path: 'shots/' + tag + 'notes_sign.png' });
  /* 12-18: 미리 띄워 둔 창 — ready 를 알리고, {d4n:'open'} 을 받을 때마다 새로 부르지 않고 그 화면을 편다 */
  f = await frame('?warm=1', 'body.embed');
  await p.waitForFunction(() => window.__got.some((x) => x.d4e === 'ready'), null, { timeout: 30000 });
  const send = (q) => p.evaluate((q) => document.getElementById('fr').contentWindow.postMessage({ d4n: 'open', q }, location.origin), q);
  await send('?enc=e_t'); await f.waitForSelector('#encName', { timeout: 30000 });
  out.warm = [await f.inputValue('#encName')];
  await send('?sheet=c_o&edit=1'); await f.waitForFunction(() => document.getElementById('chName').value && !document.getElementById('tab-edit').hidden, null, { timeout: 30000 });
  out.warm.push(await f.inputValue('#chName'), await f.isVisible('#tab-mon'));
  await send('?sheet=c_t'); await f.waitForSelector('#teamSheet .shead', { timeout: 30000 });
  out.warm.push(await f.isVisible('#tab-edit'), (await p.evaluate(() => window.__got.filter((x) => x.d4e === 'opened').length)));
  await p.screenshot({ path: 'shots/' + tag + 'notes_warm.png' });
  console.log(JSON.stringify(out, null, 1)); console.log('errors', t.errors);
  await t.close();
})().catch((e) => { console.error(e); process.exit(1); });
