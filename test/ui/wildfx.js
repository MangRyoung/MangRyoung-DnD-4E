/* 사냥 칸의 자동화 구문 · 파워 붙이기(12-29): 글에서 읽은 추천 → 넣기, 단추로 조합, 새 파워 만들어 붙이기, 다른 몬스터에서 가져와 붙이기 → wild4e 의 ps · bps · bfx · fx. node test/ui/wildfx.js [m] */
const H = require('./h');
(async () => {
  const mobile = process.argv[2] === 'm';
  const pw = [
    { k: 'm', n: '물기', act: '표준', use: '무제한', t: '도달 2; +13 vs AC; 2d8+6 피해' },
    { k: 'C', n: '꼬리 휩쓸기', act: '표준', use: '무제한', t: '근거리 분사 4; +11 vs Fort; 2d10+5 피해', fx: '넘어뜨리기' }
  ];
  const wild = {
    parts: [{ n: '꼬리', z: 'r', ck: 'crit', x: 70, y: 40, on: '꼬리 휩쓸기가 3칸 밀친다', off: '속심이 드러난다 (이동 +2 · 피해 +5 · 전투 우위를 내준다)', pw: [{ n: '꼬리 휩쓸기', e: 'half' }] }],
    cards: [{ n: '꼬리 치기', tr: 'hit_m', st: '0', t: '대상을 2칸 밀어내고 넘어뜨립니다.', pw: '' }],
    rage: { max: '4', n: '포효', t: '대상을 감속시킵니다(내성 종료).', pw: '' }
  };
  const mon = (n, x) => Object.assign({ n, lv: 8, tier: 'Solo', role: 'Brute', hp: '400', type: '거대 자연 야수', pw: JSON.parse(JSON.stringify(pw)) }, x);
  const db = { dnd4e_mon: { big: mon('짱룡', { wild }), other: mon('들쥐', { tier: 'Standard', pw: [{ k: 'm', n: '갉아먹기', act: '표준', use: '무제한', t: '+13 vs AC; 1d8+6 피해' }] }) } };
  const t = await H.start(Object.assign({ db }, mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {}));
  const p = t.page, out = {}, shot = (n) => p.locator('.wild-sec').screenshot({ path: 'shots/' + (mobile ? 'm_' : 'd_') + 'wildfx_' + n + '.png' });
  await H.openMon(p, 'list');
  await p.fill('#monQ', '짱룡');
  await p.click('#monList .mrow >> nth=0');
  await p.click('[data-mact="edit"]');
  const cell = (id) => p.locator('[data-wfx="' + id + '"]');
  const recs = (id) => cell(id).locator('[data-wfxadd]').evaluateAll((L) => L.map((x) => x.getAttribute('data-wfxadd')));
  out.recs = { on: await recs('p.0.fon'), off: await recs('p.0.foff'), card: await recs('c.0.fx'), rage: await recs('r.fx') };
  await shot('recs');
  for (const id of ['p.0.fon', 'p.0.foff', 'c.0.fx', 'r.fx']) while (await cell(id).locator('[data-wfxadd]').count()) await cell(id).locator('[data-wfxadd]').first().click();
  /* 단추로 조합: 성한 동안 저항 5 화염, 그리고 이름으로 고른 파워에 명중 +1 */
  await cell('p.0.fon').locator('[data-fxb-open]').click();
  const b = cell('p.0.fon').locator('.fxb'), f = (k) => b.locator('[data-fb="' + k + '"]');
  await f('act').selectOption('res');
  await f('resN').fill('5');
  await f('resTy').selectOption('화염');
  await b.locator('[data-fxb-add]').click();
  await f('act').selectOption('boost');
  await f('bSel').selectOption('n:물기');
  await f('bHit').fill('1');
  await f('bFx').fill('명중: 밀기 2');
  out.line = await b.locator('.fxb-out').textContent();
  await shot('build');
  await b.locator('[data-fxb-add]').click();
  out.state = await cell('p.0.fon').locator('.st').textContent();
  await cell('r.fx').locator('[data-wfxtpl]').selectOption('상시: 저항 5 화염');
  /* 새 파워 만들어 반응 카드에, 다른 몬스터의 파워를 분노에 */
  await p.selectOption('[data-wnew="c.0"]', 'sweep');
  await p.click('[data-wborrow="r"]');
  await p.fill('#pwBorrowQ', '갉아');
  await shot('borrow');
  await p.click('[data-mborrow="0"]');
  /* 틀린 줄은 바로 알린다 */
  await cell('c.0.fx').locator('textarea').fill('밀기 2\n헛소리');
  out.bad = await cell('c.0.fx').locator('.st').textContent();
  await cell('c.0.fx').locator('textarea').fill('밀기 2');
  out.over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await shot('done');
  await p.click('[data-mact="save"]');
  await p.waitForTimeout(600);
  out.wild = await p.evaluate(() => { const w = JSON.parse(D4EMon.tokenData(D4EMon.all().find((m) => m.n === '짱룡')).props.wild4e); return { part: w.parts[0], card: w.cards[0], rage: w.rage }; });
  out.block = await p.$$eval('.mblock .mb-l', (L) => L.map((x) => x.textContent).filter((x) => /^(부위|반응|분노)/.test(x)));
  console.log(JSON.stringify(out, null, 1));
  console.log('errors', JSON.stringify(t.errors));
  await t.close();
})().catch((e) => { console.error(e.message.slice(0, 600)); process.exit(1); });
