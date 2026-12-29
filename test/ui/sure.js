/* 확정 명중(굴림 없는 공격) · 영역 전개(12-30): 시트 「성능 고치기」 · 아르마 공격 칸 · 몬스터 파워 칸 → 맵툴 자료(vs 확정 · 영역 구문). node test/ui/sure.js [m] */
const H = require('./h');
const PW = 'Power (Encounter): Standard Action. ';
const arma = (id, n, line) => ({ el: { id, n, t: 'Magic Item', src: ['아르마'], sp: { 'Magic Item Type': 'Arma', '슬롯': '1', 'Power': PW + '\n공격: ' + line }, r: [] }, set: 'set_bidan', by: '시험', at: 1 });
const house = {
  ID_HOUSE_ARMA_A: arma('ID_HOUSE_ARMA_A', '유도탄', '고정 확정 명중 · 거리 범위 폭발 1 (10칸 안) · 피해 2d6+4 화염'),
  ID_HOUSE_ARMA_B: arma('ID_HOUSE_ARMA_B', '마탄', '사용자 도구 지혜/지능 확정 명중 · 거리 원거리 20 · 피해 5+능력'),
  ID_HOUSE_ARMA_C: arma('ID_HOUSE_ARMA_C', '작은 침', '고정 확정 명중 · 피해 5')
};
const ZTEXT = '근거리 폭발 2; 확정 명중; 10 화염 피해.\n효과: 폭발이 이 몬스터의 다음 턴 끝까지 지속되는 영역을 만든다. 영역은 적에게 험한 지형이다. 영역에 들어오거나 안에서 턴을 시작하는 적은 5 화염 피해를 받는다.';
(async () => {
  const mobile = process.argv[2] === 'm', tag = mobile ? 'm_' : 'd_';
  const mon = { n: '화염 술사', lv: 8, tier: 'Elite', role: 'Artillery', hp: '100', type: '중형 자연 인간형', pw: [{ k: 'A', n: '폭격', act: '표준', use: '무제한', t: '범위 폭발 1 (10칸 안); +11 vs. Ref; 2d8 + 5 화염 피해.' }, { k: 'C', n: '불의 영역', act: '표준', use: '조우', kw: '화염, 영역', t: ZTEXT }] };
  const t = await H.start(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  const p = t.page, out = {}, fail = [], base = p.url();
  const eq = (name, a, b) => { out[name] = a; if (JSON.stringify(a) !== JSON.stringify(b)) fail.push([name, b]); };
  await p.waitForFunction(() => D4EApp.db && D4EApp.db(), null, { timeout: 60000 });
  const basic = await p.evaluate(() => Object.values(D4EApp.db().byId).filter((e) => e.t === 'Power' && /^(Melee|Ranged) Basic Attack$/.test(e.n)).map((e) => e.id));
  const ed = { [basic[0]]: { f: { 'Attack': '확정 명중', 'Attack Type': 'Area burst 1 within 10 squares', 'Keywords': 'Force', 'Hit': '2 + Wisdom modifier force damage.\nLevel 11: 3 + Wisdom modifier force damage.' } } };
  const doc = { name: '확정 시험', level: 12, owner: '시험', ownerHash: '', team: '', priv: false, choices: {}, abilities: { Strength: 10, Constitution: 12, Dexterity: 14, Intelligence: 12, Wisdom: 18, Charisma: 10 }, sum: {}, set: 'set_bidan', ed, eq: { arma: Object.keys(house) }, equip: Object.keys(house) };
  await p.context().addInitScript((d) => { window.__FAKE_DB = window.__FAKE_DB || d; }, { dnd4e_char: { c_a: doc }, dnd4e_house: house, dnd4e_mon: { m1: mon } });
  p.on('dialog', (d) => d.accept().catch(() => {}));
  await p.goto(base + '?sheet=c_a&edit=1');
  await p.waitForFunction(() => document.getElementById('chName') && document.getElementById('chName').value && document.querySelector('#sheet [data-why="ac"]'), null, { timeout: 60000 });
  await p.waitForTimeout(500);
  /* 시트 → 맵툴 자료 */
  const pw = () => p.evaluate(() => JSON.parse(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(D4EMt.pasteText()), (c) => c.charCodeAt(0)))).list[0].props.pw4e));
  const pick = (list, n) => { const x = list.find((y) => y.n === n); return x && [x.vs, x.am, x.dt, x.dd, x.dm, x.rng]; };
  const list = await pw();
  const wis = await p.evaluate(() => Math.floor((+document.querySelector('#sheet [data-why="Wisdom"], #sheet [data-why="wisdom"]')?.textContent || 18) / 2) - 5);
  out.wis = wis;
  out.names = list.filter((x) => x.vs).map((x) => [x.n, x.vs, x.am, x.ah, x.dt, x.dd, x.dm, x.rng]);
  eq('유도탄', pick(list, '유도탄'), ['확정', 0, 2, 'd6', 4, '범위 폭발 1 (10칸 안)']);
  eq('작은 침', pick(list, '작은 침').slice(0, 5), ['확정', 0, 1, 'd1', 4]);
  eq('마탄', pick(list, '마탄').slice(0, 2), ['확정', 0]);
  out.cards = await p.$$eval('#sheet .pc', (x) => x.filter((e) => /확정/.test(e.textContent)).map((e) => e.querySelector('summary').textContent.replace(/\s+/g, ' ').trim() + ' / ' + (e.querySelector('.pa') || {}).textContent));
  if (out.cards.length !== 4 || out.cards.some((x) => !/확정 명중/.test(x) || /치명타|vs/.test(x))) fail.push(['cards']);
  /* 성능 고치기: 다른 기본 공격을 화면에서 확정 명중으로 */
  await p.evaluate((id) => { const c = document.querySelector('#sheet .pc[data-pc="' + id + '"]'); c.open = true; c.querySelector('[data-tr="ped"]').click(); }, basic[1]);
  const pf = p.locator('#sheet .pedform');
  await pf.locator('[data-a="ab"]').selectOption('확정');
  eq('성능 칸', [await pf.locator('[data-pk="Attack"]').inputValue(), await pf.locator('[data-a="def"]').isVisible()], ['확정 명중', false]);
  await pf.locator('[data-a="ab"]').scrollIntoViewIfNeeded();
  await p.screenshot({ path: 'shots/' + tag + 'sure_ped.png' });
  await pf.locator('[data-tr="pedsave"]').click();
  await p.waitForTimeout(400);
  eq('성능 고침', pick(await pw(), '원거리 기본 공격').slice(0, 2), ['확정', 0]);
  await p.evaluate(() => { const c = [...document.querySelectorAll('#sheet .pc')].find((x) => /유도탄/.test(x.textContent)); c.open = true; c.scrollIntoView({ block: 'center' }); });
  await p.screenshot({ path: 'shots/' + tag + 'sure_card.png' });
  /* 몬스터 고치기 창 */
  await H.openMon(p, 'list');
  await p.fill('#monQ', '화염 술사');
  await p.click('#monList .mrow >> nth=0');
  await p.click('[data-mact="edit"]');
  const c0 = p.locator('[data-pi="0"]');
  await c0.locator('[data-mf="px.vs"]').selectOption('확정');
  eq('명중 칸 숨김', await c0.locator('[data-mf="px.bonus"]').count(), 0);
  await c0.scrollIntoViewIfNeeded();
  await p.screenshot({ path: 'shots/' + tag + 'sure_mon.png' });
  await p.locator('[data-pi="1"]').scrollIntoViewIfNeeded();
  await p.screenshot({ path: 'shots/' + tag + 'zone_mon.png' });
  eq('영역 추천', await p.locator('[data-pi="1"] [data-mf="pw.fx"]').inputValue().catch(() => ''), '영역 불의 영역 | 적 | 험지 | 진입·시작: 피해 5 화염');
  out.over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  /* 되돌리면 표준 명중이 채워진다 */
  await c0.locator('[data-mf="px.vs"]').selectOption('Ref');
  out.back = await c0.locator('[data-mf="px.bonus"]').inputValue();
  if (!+out.back) fail.push(['back']);
  await c0.locator('[data-mf="px.vs"]').selectOption('확정');
  await p.click('[data-mact="save"]');
  await p.waitForTimeout(500);
  const m = await p.evaluate(() => { const x = D4EMon.all().find((y) => y.n === '화염 술사'); const d = D4EMon.tokenData(x); return { t: x.pw[0].t, pw: JSON.parse(d.props.pw4e), tip: d.macros.find((y) => y.label === '폭격').tip }; });
  eq('몬스터 글', m.t, '범위 폭발 1 (10칸 안); 확정 명중; 2d8 + 5 화염 피해.');
  eq('몬스터 자료', [m.pw[0].vs, m.pw[0].am, m.pw[0].dt, m.pw[0].dd, m.pw[0].rng], ['확정', 0, 2, 'd8+5', '범위 폭발 1 (10칸 안)']);
  eq('고정 피해', [m.pw[1].vs, m.pw[1].dt, m.pw[1].dd], ['확정', 10, 'd1']);
  out.zone = m.pw[1].fx; out.tip = m.tip;
  if (!m.pw[1].fx || m.pw[1].fx[0].k !== 'zone' || m.pw[1].fx[0].ev[0].on !== 'is') fail.push(['zone']);
  /* 자료집 문장 속 낱말은 확정 명중으로 읽지 않는다 */
  eq('문장', await p.evaluate(() => D4EMon.pwSplit({ t: '이 공격은 자동 명중 판정을 무시한다.' }).noatk), true);
  /* 틀 둘 */
  out.preset = await p.evaluate(() => ['sure', 'zone'].map((k) => { const m = D4EMon.all().find((y) => y.n === '화염 술사'); const q = D4EMonPw.make(k, m, D4EMon.math(m.lv, 'Artillery', m.tier), D4EMon.dice || ((a) => '2d8+5')); return [q.t, D4EMonFx.compileAll({ lv: 8, pw: [q] }).pw[0].fx.map((f) => f.lab || f.k)]; })).catch((e) => String(e).slice(0, 200));
  console.log(JSON.stringify(out, null, 1));
  console.log('fail', JSON.stringify(fail));
  console.log('errors', JSON.stringify(t.errors));
  await t.close();
  if (fail.length || t.errors.length) process.exit(1);
})().catch((e) => { console.error(e.message.slice(0, 900)); process.exit(1); });
