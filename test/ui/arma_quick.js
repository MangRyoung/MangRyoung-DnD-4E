/* 아르마 여러 개 등록 · 맵툴로 보내기 · 분류로 거르기 · 시트 줄의 슬롯 ± (12-22). node test/ui/arma_quick.js [m] */
const H = require('./h');
const arma = (id, n, sp) => ({ el: { id, n, t: 'Magic Item', src: ['아르마'], sp: Object.assign({ 'Magic Item Type': 'Arma', '슬롯': '1' }, sp), r: [], img: 'img/arma/arena_01.webp' }, set: 'set_bidan', by: '시험', at: 1 });
const TEXT = [
  '세그만타타 (주 방어구)',
  'AC와 반사 방어에 +1 아르마 보너스. 저항 2(무기 공격).',
  '설명: 금속판 방어구',
  '',
  '도약의 샌달 [기동, 5레벨]',
  '순보 중 험지를 무시합니다.',
  '조우 간략: 3칸 순보합니다.',
  '',
  '열정의 토템 (공격성)',
  '피해 +4, 명중 +1',
  '같이 못 끼는 부위: 주 방어구'
].join('\n');
const TABLE = '이름\t부위\t효과\n표에서 온 것\t기동\t이동력 +1\n"두 줄 효과"\t\t"AC +2\n조우 · 자유: ""빠른"" 걸음"\n';
(async () => {
  const mobile = process.argv[2] === 'm';
  const t = await H.start(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  t.page.setDefaultTimeout(12000);
  const p = t.page, tag = mobile ? 'm_' : 'd_', out = {};
  const base = p.url();
  const char = (name) => ({ name, level: 6, owner: '시험', ownerHash: '', team: 'team_a', priv: false, choices: {}, abilities: { Strength: 16 }, sum: {}, set: 'set_bidan', eq: {}, at: 1 });
  await p.context().addInitScript((d) => {
    window.__FAKE_DB = window.__FAKE_DB || d;
  }, { dnd4e_char: { c_a: char('가나'), c_b: char('다라') }, dnd4e_house: { ID_HOUSE_ARMA_T1: arma('ID_HOUSE_ARMA_T1', '세그만타타', { '부위': '옛 부위', '장비 조건': '남을 조건' }), ID_HOUSE_ARMA_T2: arma('ID_HOUSE_ARMA_T2', '승냥이의 향유', { '부위': '공격성', 'Property': '피해에 +4' }), ID_HOUSE_ARMA_T3: arma('ID_HOUSE_ARMA_T3', '사리풀 영약', { 'Power': 'Power (Encounter): Minor Action. 회복합니다.' }) }, dnd4e_cfg: { team_a: { name: '가 팀', at: 1, armaPack: { m: 'pick', ids: ['ID_HOUSE_ARMA_T1'] } } } });
  p.on('dialog', (d) => d.accept().catch(() => {}));
  await p.goto(base);
  await p.waitForFunction(() => window.D4EApp && D4EApp.db && D4EApp.db() && window.D4EHouse && D4EHouse.count() > 0, null, { timeout: 60000 });
  await p.click('.tabs [data-tab="data"]');
  await p.waitForSelector('#adbList .adb-row');
  await p.click('#adbBar [data-adb="quick"]');
  await p.fill('#armaQuick [data-aq-x]', TABLE);
  out.table = await p.evaluate((x) => D4EArmaQuick.read(x).map((e) => [e.n, e.sp, e.r]), TABLE);
  await p.fill('#armaQuick [data-aq-x]', TEXT);
  out.preview = await p.$$eval('#armaQuick .ar-li', (x) => x.map((e) => e.innerText.replace(/\s+/g, ' ')));
  await p.screenshot({ path: 'shots/' + tag + 'arma_quick.png' });
  await p.click('#armaQuick [data-aq="save"]');
  await p.waitForFunction(() => document.querySelectorAll('#adbList .adb-row').length === 5, null, { timeout: 10000 });
  out.saved = await p.evaluate(() => Object.values(window.__FAKE_DB.dnd4e_house).map((d) => [d.el.n, d.el.sp, d.el.r.map((r) => r[1].name + r[1].value), d.el.img || '', d.el.fl, d.set]));
  out.pack = await p.evaluate(() => D4EArmaPack.ruleOf('team_a').ids.length);
  /* 분류 단추 */
  out.kinds = await p.$$eval('#adbParts [data-adb-kind]', (x) => x.map((e) => e.textContent + (e.disabled ? ':꺼짐' : '')));
  await p.click('#adbParts [data-adb-kind="기동"]');
  out.kindList = await p.$$eval('#adbList .adb-row b', (x) => x.map((e) => e.textContent));
  await p.screenshot({ path: 'shots/' + tag + 'arma_kind.png' });
  await p.click('#adbParts [data-adb-kind=""]');
  /* 맵툴로 보내기 */
  await p.click('#adbPackBar [data-adb="send"]');
  await p.waitForSelector('#armaSend [data-as="copy"]', { timeout: 60000 });
  out.send = (await p.innerText('#armaSend')).replace(/\s+/g, ' ');
  await p.screenshot({ path: 'shots/' + tag + 'arma_send.png' });
  out.payload = await p.evaluate(async () => {
    const r = await D4EMt.armaPasteText('team_a');
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(r.text), (c) => c.charCodeAt(0))));
    return [o.v, o.list.map((x) => [x.name, x.pw.length, x.arma.map((a) => [a.n, a.c, a.pw, a.mk.map((m) => m.i), a.h, a.on])])];
  });
  await p.click('#armaSend .mtx');
  /* 저장하고 하나 더: 부위가 남은 빈 칸 */
  await p.click('#adbBar [data-adb="new"]');
  await p.fill('#armaEd #arN', '이어서 하나');
  await p.click('#armaEd [data-ar-tg="arP"][data-v="장식품"]');
  await p.click('#armaEd [data-ar-again]');
  await p.waitForFunction(() => document.querySelector('#armaEd #arN') && !document.querySelector('#armaEd #arN').value, null, { timeout: 10000 });
  out.again = [await p.inputValue('#armaEd #arP'), await p.isVisible('#armaEd')];
  await p.click('#armaEd [data-ar-x]');
  /* 팀 시트: 낀 것이 없어도 아르마 줄이 보이고 ± 가 바로 저장된다 */
  await p.goto(base + '?sheet=c_a');
  await p.waitForSelector('#teamSheet .gmain.arma', { timeout: 60000 });
  await p.click('#teamSheet [data-arma-slot="1"]');
  await p.waitForFunction(() => /5/.test(document.querySelector('#teamSheet .gm-s.ar-adj b').textContent), null, { timeout: 10000 });
  await p.click('#teamSheet [data-arma-slot="1"]');
  await p.waitForFunction(() => /6/.test(document.querySelector('#teamSheet .gm-s.ar-adj b').textContent), null, { timeout: 10000 });
  await p.$eval('#teamSheet .gmain.arma', (e) => e.scrollIntoView({ block: 'center' }));
  await p.screenshot({ path: 'shots/' + tag + 'arma_team.png' });
  out.team = await p.evaluate(() => [window.__FAKE_DB.dnd4e_char.c_a.eq, window.__FAKE_DB.dnd4e_char.c_a.sum.arma]);
  /* 줄을 누르면 만들기 화면의 아르마 창 → 분류로 거르기 · 시트 줄의 ± */
  await p.click('#teamSheet .gmain.arma .gm-l');
  await p.waitForSelector('#armaBox .ar-flt');
  await p.click('#armaBox [data-arma-kind="공격성"]');
  out.shelf = await p.$$eval('#armaBox .ar-shelf .ar-chip', (x) => x.map((e) => e.textContent));
  await p.click('#armaBox [data-arma-kind=""]');
  await p.click('#armaBox [data-arma="pw"]');
  out.shelfPw = await p.$$eval('#armaBox .ar-shelf .ar-chip', (x) => x.map((e) => e.textContent));
  await p.click('#armaBox [data-arma="pw"]');
  await p.screenshot({ path: 'shots/' + tag + 'arma_filter.png' });
  await p.click('#armaBox .mtx');
  await p.click('#sheet [data-arma-slot="-1"]');
  await p.waitForTimeout(300);
  out.own = [await p.textContent('#sheet .gm-s.ar-adj b'), await p.isVisible('#armaBox')];
  out.wide = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log(JSON.stringify(out, null, 1));
  console.log('errors', t.errors);
  await t.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
