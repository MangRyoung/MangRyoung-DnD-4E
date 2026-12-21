/* 아르마(12-19): 시트의 아르마 줄 → 끼기 · 빼기 · 부위 막기 · 착용 때 고르기 · 수치 반영 · GM 새 아르마. node test/ui/arma.js [m] */
const H = require('./h');
const arma = (id, n, sp, r, extra) => ({ el: Object.assign({ id, n, t: 'Magic Item', src: ['아르마'], sp: Object.assign({ 'Magic Item Type': 'Arma', '슬롯': '1' }, sp), r: r || [] }, extra || {}), by: '시험', at: 1 });
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const add = (name, value, type) => ['statadd', { name, value: String(value), type: type == null ? 'Arma' : type }];
(async () => {
  const mobile = process.argv[2] === 'm';
  const t = await H.start(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  const p = t.page, tag = mobile ? 'm_' : 'd_', out = {};
  const base = p.url();
  const doc = { name: '아르마 시험', level: 6, owner: '시험', ownerHash: '', team: '', priv: false, choices: {}, abilities: { Strength: 16, Constitution: 14, Dexterity: 14, Intelligence: 10, Wisdom: 12, Charisma: 10 }, sum: {}, set: 'set_bidan' };
  const house = {
    ID_HOUSE_ARMA_T1: arma('ID_HOUSE_ARMA_T1', '세그만타타', { '부위': '주 방어구', 'Property': '저항 2(무기 공격)' }, [add('AC', 1), add('Reflex Defense', 1)]),
    ID_HOUSE_ARMA_T2: arma('ID_HOUSE_ARMA_T2', '강철 흉갑', { '부위': '주 방어구' }, [add('AC', 2), add('Speed', -1, '')], { pick: [{ n: '체질 +2', r: [add('Fortitude Defense', 2)] }, { n: '반사 +2', r: [add('Reflex Defense', 2)] }] }),
    ID_HOUSE_ARMA_T3: arma('ID_HOUSE_ARMA_T3', '속보의 신발', { '부위': '기동', 'Power': 'Power (Encounter): Minor Action. 3칸 순보합니다.' }, [add('Speed', 1, '')]),
    ID_HOUSE_ARMA_T4: arma('ID_HOUSE_ARMA_T4', '열정의 토템', { '부위': '공격성', '착용 불가 부위': '주 방어구' }, [add('damage rolls', 4)]),
    ID_HOUSE_ARMA_T5: arma('ID_HOUSE_ARMA_T5', '넓은 허리띠', { '부위': '장식품', '슬롯 더함': '1' }, [])
  };
  await p.context().addInitScript((d) => {
    window.__FAKE_DB = { dnd4e_char: { c_o: d.doc }, dnd4e_house: d.house };
  }, { doc, house });
  p.on('dialog', (d) => d.accept().catch(() => {}));
  await p.goto(base + '?sheet=c_o&edit=1');
  await p.waitForFunction(() => document.getElementById('chName') && document.getElementById('chName').value && document.querySelector('#sheet [data-why="ac"]'), null, { timeout: 60000 });
  await p.waitForTimeout(500);
  /* 맵툴 내보내기 값으로 본다(이 시험 캐릭터는 종족이 없어 시트의 이동 칸이 비어 있다) */
  const stats = () =>
    p.evaluate(() => {
      const P = D4EApp.mtData().props;
      return { ac: P.AC, ref: P.Reflex, fort: P.Fort, speed: P.Mov };
    });
  out.before = await stats();
  out.row = await p.$$eval('#sheet .gmain.arma', (x) => x.map((e) => e.innerText.replace(/\s+/g, ' ')));
  /* 시트 줄을 누르면 아르마 창 → 「+ 아르마 끼기」 → 고르는 창에서 하나 골라 끼기 */
  const open = async () => {
    if (!(await p.isVisible('#armaBox'))) await p.click('#sheet .gmain.arma .gm-l');
  };
  /* 12-21: 목록 꼴에서 이름을 누르면 카드가 뜬다 → 카드의 단추 · 못 끼는 까닭을 읽고, 「끼기」면 눌러 낀다 */
  const wear = async (name) => {
    await open();
    if (!(await p.$('#armaBox [data-arma="view"].on'))) await p.click('#armaBox [data-arma="view"]');
    await p.click('#armaBox .ar-li b >> text=' + name);
    const btn = await p.$$eval('#armaCard [data-arma-do], #armaCard .bad', (b) => b.map((x) => x.textContent));
    if (btn[0] === '끼기') await p.click('#armaCard [data-arma-do="on"]');
    else await p.click('#armaCard .mtx');
    await p.waitForTimeout(300);
    return btn;
  };
  out.wear1 = await wear('세그만타타');
  out.after1 = await stats();
  out.box = await p.$eval('#armaBoxIn', (b) => b.innerText.replace(/\s+/g, ' '));
  await p.screenshot({ path: 'shots/' + tag + 'arma_box.png' });
  out.block = await wear('강철 흉갑');
  out.block2 = await wear('열정의 토템');
  out.wear3 = await wear('속보의 신발');
  out.after3 = await stats();
  await p.click('#armaBox .mtx');
  out.itemPw = await p.$$eval('#sheet .pn', (c) => c.filter((x) => /속보의 신발/.test(x.textContent)).length);
  out.passive = /저항 2/.test(await p.textContent('#sheet'));
  /* 세그만타타를 빼고 강철 흉갑(고르기 있음)으로 */
  await open();
  await p.click('#armaBox [data-arma-off="ID_HOUSE_ARMA_T1"]');
  await p.waitForTimeout(300);
  out.wear2 = await wear('강철 흉갑');
  out.pick0 = await stats();
  await p.selectOption('#armaBox [data-arma-pick="ID_HOUSE_ARMA_T2"]', '1');
  await p.waitForTimeout(400);
  out.pick1 = await stats();
  await p.screenshot({ path: 'shots/' + tag + 'arma_pick.png' });
  await p.click('#armaBox .mtx');
  await p.screenshot({ path: 'shots/' + tag + 'arma_sheet.png', fullPage: true });
  out.sum = await p.evaluate(() => {
    const r = window.__FAKE_DB.dnd4e_char.c_o;
    const d = Object.assign({}, r, { eq: { arma: ['ID_HOUSE_ARMA_T2', 'ID_HOUSE_ARMA_T3'], armaPick: { ID_HOUSE_ARMA_T2: 1 } }, equip: ['ID_HOUSE_ARMA_T2', 'ID_HOUSE_ARMA_T3'] });
    const s = D4EApp.sumOfRow({ id: 'c_o', data: d }),
      s0 = D4EApp.sumOfRow({ id: 'c_o', data: r });
    return [s.ac - s0.ac, s.ref - s0.ref, s.fort - s0.fort, s.arma];
  });
  /* GM(이 가짜 DB 에는 GM 이 없어 누구나) — 새 아르마를 만들어 저장하면 고르는 창에 보인다 */
  await open();
  await p.click('#armaBox [data-arma="new"]');
  await p.fill('#arN', '시험 투구');
  /* 12-19 고치기 창: 부위 단추 → 글 칸 · 미리 보기 카드가 적는 대로 바뀜 */
  await p.click('#armaEd [data-ar-tg="arP"][data-v="기동"]');
  out.tagPart = [await p.inputValue('#arP'), await p.textContent('#arPv .arc-part'), await p.textContent('#arPv h3')];
  await p.fill('#arP', '');
  await p.click('#armaEd [data-ar-add="stat"]');
  await p.fill('#armaEd [data-ar="stat"] [data-k="value"]', '3');
  /* 12-21 고를 것 하나에 수치 여러 줄 · 이름이 비면 점검 줄 */
  await p.click('#armaEd [data-ar-add="pick"]');
  await p.click('#armaEd [data-ar="pick"] [data-ar-add="pst"]');
  await p.selectOption('#armaEd [data-ar="pick"] [data-ar="pst"]:nth-child(2) [data-k="name"]', 'Speed');
  await p.click('#armaEd [data-ar-add="pick"]');
  await p.fill('#armaEd [data-ar="pick"]:nth-child(2) [data-k="n"]', '글로만 고르기');
  await p.click('#armaEd [data-ar="pick"]:nth-child(2) [data-ar="pst"] [data-ar-del]');
  await p.fill('#arN', '');
  out.check = [await p.$$eval('#arChk li', (x) => x.map((e) => e.className + ':' + e.textContent)), await p.$$eval('#arPv .arc-picks span', (x) => x.map((e) => e.textContent))];
  /* 12-21 「+ 자주 쓰는 줄 넣기」: 고르면 그 줄이 자동화 칸 끝에 붙는다 */
  await p.$eval('#armaEd [data-ar-tpl="arFxPas"]', (sel) => {
    sel.value = '상시: 보정 피해+2 대상만피';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  });
  out.tpl = [await p.$eval('#arFxPas', (e) => e.value), await p.$$eval('#armaEd [data-ar-tpl="arFxPw"] optgroup', (g) => g.length), await p.$$eval('#arChk li.bad', (x) => x.length)];
  await p.$eval('#arFxPas', (e) => {
    e.value = '';
    e.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.fill('#arN', '시험 투구');
  await p.click('#armaEd [data-ar-add="pw"]');
  await p.fill('#armaEd [data-ar="pw"] [data-k="text"]', '우선권을 굴릴 때 임시 HP 5.');
  /* 12-19 그림 · 자동화 구문: 그림은 자르기 창을 거쳐 그림 저장소로, 틀린 구문은 저장을 막는다 */
  await p.setInputFiles('#arImgF', { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from(PNG, 'base64') });
  await p.click('.crop-back [data-crop="ok"]');
  await p.waitForSelector('#armaEd .ar-pic-pick img');
  /* 12-19 자동화 추천: 파워 글 「임시 HP 5」 → 추천 줄 · 「추천 넣기」 */
  out.sug = (await p.textContent('#arSug')).trim();
  await p.click('#armaEd [data-ar-sug]');
  out.sugPw = [await p.inputValue('#arFxPw'), await p.isVisible('#arSug')];
  await p.fill('#arFxPas', '상시: 보정 피해+2 엉터리조건');
  await p.click('#armaEd [data-ar-save]');
  await p.waitForTimeout(300);
  out.autoErr = await p.textContent('#arMsg');
  await p.fill('#arFxPas', '상시: 보정 피해+2 전투우위');
  await p.fill('#arFxPw', '회복 서지+1d6 자신');
  await p.screenshot({ path: 'shots/' + tag + 'arma_edit.png', fullPage: true });
  await p.click('#armaEd [data-ar-save]');
  await p.waitForSelector('#armaEd', { state: 'hidden', timeout: 20000 });
  out.saved = await p.evaluate(() =>
    Object.values(window.__FAKE_DB.dnd4e_house)
      .filter((d) => d.el && d.el.n === '시험 투구')
      .map((d) => [d.el.id.slice(0, 15), d.el.sp['Power'], JSON.stringify(d.el.r), JSON.stringify(d.el.pick), d.set || '', (d.el.img || '').replace(/^blob:[^#]*#/, 'blob#').slice(0, 24), d.el.auto])
  );
  out.list = await p.evaluate(() => D4EApp.db().byType['Magic Item'].filter((e) => e.sp['Magic Item Type'] === 'Arma').map((e) => e.n));
  out.homebrew = await p.evaluate(() => D4EHouse.custom(D4EApp.db()).map((e) => e.n));
  /* 한 장 요약에도 아르마 줄 */
  await p.evaluate(() => D4EApp.onePage());
  await p.waitForTimeout(500);
  out.onePage = await p.evaluate(() => [...document.querySelectorAll('.op-gr')].map((x) => x.innerText.replace(/\s+/g, ' ')).filter((x) => /아르마/.test(x)));
  /* 12-19 편의: 부위별 단추 한 번으로 끼기 · 못 끼는 것은 흐림 · 대투기장 카드 들여오기 */
  await p.goto(base + '?sheet=c_o&edit=1');
  await p.waitForFunction(() => document.querySelector('#sheet .gmain.arma'), null, { timeout: 60000 });
  await p.waitForTimeout(400);
  await open();
  out.viewKept = !!(await p.$('#armaBox [data-arma="view"].on'));
  await p.click('#armaBox [data-arma="view"]');
  await p.click('#armaBox [data-arma-on="ID_HOUSE_ARMA_T1"]');
  await p.waitForTimeout(400);
  out.quick = await p.$$eval('#armaBox .ar-chip', (b) => b.map((x) => x.textContent + (x.classList.contains('no') ? ':no' : x.classList.contains('swap') ? ':swap' : '')));
  out.quickWorn = await p.$$eval('#armaBox .ar-card b', (b) => b.map((x) => x.textContent));
  await p.click('#armaBox [data-arma-on="ID_HOUSE_ARMA_T4"]');
  await p.waitForTimeout(300);
  out.quickNo = [await p.textContent('#status'), await p.$$eval('#armaBox .ar-card b', (b) => b.length)];
  await p.screenshot({ path: 'shots/' + tag + 'arma_shelf.png' });
  /* 12-21 바꿔 끼기: 같은 부위(주 방어구)의 강철 흉갑을 누르면 세그만타타가 가방으로 가고 낀다 · 찾기 칸은 커서를 잃지 않는다 */
  await p.click('#armaBox [data-arma-on="ID_HOUSE_ARMA_T2"]');
  await p.waitForTimeout(400);
  out.swap = [await p.textContent('#status'), await p.$$eval('#armaBox .ar-card b', (b) => b.map((x) => x.textContent)), await p.$$eval('#armaBox .ar-bag .ar-chip', (b) => b.map((x) => x.textContent.trim()))];
  await p.click('#armaBox .ar-bag [data-arma-on="ID_HOUSE_ARMA_T1"]');
  await p.waitForTimeout(400);
  await p.click('#armaBox [data-arma-bagdel="ID_HOUSE_ARMA_T2"]');
  await p.waitForTimeout(300);
  await p.fill('#armaBox [data-arma-q]', '신발');
  out.find = [await p.$$eval('#armaBox .ar-shelf [data-arma-on]', (b) => b.map((x) => x.textContent.trim())), await p.evaluate(() => document.activeElement.hasAttribute('data-arma-q'))];
  await p.fill('#armaBox [data-arma-q]', '');
  if (await p.$('#armaBox [data-arma="view"].on')) await p.click('#armaBox [data-arma="view"]');
  /* 12-19 망령 「슬롯 갯수 편집」: −/+ 로 캐릭터 슬롯 · 「슬롯 더함」 아르마 */
  const slotText = () => p.$eval('#armaBox .ar-h', (x) => x.innerText.replace(/\s+/g, ' '));
  await p.click('#armaBox [data-arma="more"]');
  await p.waitForTimeout(300);
  out.slotMore = await slotText();
  await p.click('#armaBox [data-arma-on="ID_HOUSE_ARMA_T5"]');
  await p.waitForTimeout(300);
  out.slotBelt = await slotText();
  for (let i = 0; i < 5; i++) await p.click('#armaBox [data-arma="less"]');
  await p.waitForTimeout(300);
  out.slotLess = [await slotText(), await p.$$eval('#armaBox .ar-pips i.over', (x) => x.length), await p.$eval('#armaBox .arma .bad:not(.ar-n)', (x) => x.innerText)];
  out.slotSaved = await p.evaluate(() => {
    const c = Object.values(D4EApp.storage.chars()).find((x) => x.name === '아르마 시험');
    const r = Object.assign({}, window.__FAKE_DB.dnd4e_char.c_o, { eq: { arma: ['ID_HOUSE_ARMA_T5'], armaSlots: 2 }, equip: ['ID_HOUSE_ARMA_T5'] });
    const m = D4EApp.sumOfRow({ id: 'c_o', data: r }).arma;
    return [c && c.eq && c.eq.armaSlots, m.max, m.add];
  });
  await p.screenshot({ path: 'shots/' + tag + 'arma_slots.png' });
  await p.click('#armaBox [data-arma-off="ID_HOUSE_ARMA_T5"]');
  for (let i = 0; i < 4; i++) await p.click('#armaBox [data-arma="more"]');
  await p.waitForTimeout(300);
  out.slotBack = await slotText();
  await p.click('#armaBox [data-arma="seed"]');
  await p.waitForFunction(() => Object.keys(window.__FAKE_DB.dnd4e_house).filter((k) => /ARENA/.test(k)).length === 23, null, { timeout: 30000 });
  await p.waitForTimeout(800);
  out.seed = await p.evaluate(() => [
    Object.values(window.__FAKE_DB.dnd4e_house).filter((d) => /ARENA/.test(d.el.id))[0].set,
    D4EApp.db().byType['Magic Item'].filter((e) => /ARENA/.test(e.id)).length,
    document.querySelectorAll('#armaBox .ar-chip').length,
    document.querySelectorAll('#armaBox .ar-chip img').length,
    Object.values(window.__FAKE_DB.dnd4e_house).filter((d) => d.el.auto).length,
    Math.max(...Object.values(window.__FAKE_DB.dnd4e_house).map((d) => JSON.stringify(d).length))
  ]);
  /* 그림이 실제로 뜨는지 · 끼면 자동화 구문이 맵툴 단추로 나가는지(사리풀 영약 = 파워, 승냥이의 향유 = 상시) */
  out.seedImg = await p.$$eval('#armaBox .ar-chip img', (x) => x.filter((i) => i.complete && i.naturalWidth > 0).length);
  await p.click('#armaBox [data-arma-on="ID_HOUSE_ARMA_ARENA_15"]');
  await p.waitForTimeout(300);
  await p.click('#armaBox [data-arma-on="ID_HOUSE_ARMA_ARENA_06"]');
  await p.waitForTimeout(400);
  out.mtAuto = await p.evaluate(() => {
    const m = D4EApp.mtData();
    const pw = m.powers.filter((x) => /사리풀/.test(JSON.stringify(x))).map((x) => JSON.stringify(x.args.fx || null));
    return [pw, JSON.parse(m.props.pm4e).filter((x) => /승냥이/.test(x.n))];
  });
  out.cardPic = await p.$$eval('#armaBox .ar-card.pic img', (x) => x.length);
  await p.screenshot({ path: 'shots/' + tag + 'arma_pics.png' });
  await p.screenshot({ path: 'shots/' + tag + 'arma_seed.png' });
  /* 세션 노트의 아르마 목록에서 여는 창(?arma=…&embed=1) — 고치기 · 캠페인 세팅으로 새로 */
  await p.goto(base + '?arma=ID_HOUSE_ARMA_T2&embed=1');
  await p.waitForSelector('#armaEd #arN', { timeout: 60000 });
  out.noteEdit = [await p.inputValue('#arN'), await p.$$eval('#armaEd [data-ar="pick"]', (x) => x.length)];
  await p.goto(base + '?arma=new&set=set_arena&embed=1');
  await p.waitForSelector('#armaEd #arN', { timeout: 60000 });
  await p.fill('#arN', '노트에서 만든 것');
  await p.click('#armaEd [data-ar-save]');
  await p.waitForTimeout(800);
  out.noteNew = await p.evaluate(() =>
    Object.values(window.__FAKE_DB.dnd4e_house)
      .filter((d) => d.el && d.el.n === '노트에서 만든 것')
      .map((d) => d.set)
  );
  console.log(JSON.stringify(out, null, 1));
  console.log('errors', t.errors);
  await t.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
