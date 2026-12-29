/* 데이터 탭 · 아르마 DB(12-19): 모든 세팅의 아르마 목록 · 걸러 보기 · 낀 캐릭터 · 복제 · 고치기 · 지우기 · 파일로 내보내기. node test/ui/arma_db.js [m] */
const H = require('./h');
const arma = (id, n, sp, set) => ({ el: { id, n, t: 'Magic Item', src: ['아르마'], sp: Object.assign({ 'Magic Item Type': 'Arma', '슬롯': '1' }, sp), r: [['statadd', { name: 'AC', value: '1', type: 'Arma' }]] }, set, by: '시험', at: 1 });
(async () => {
  const mobile = process.argv[2] === 'm';
  const t = await H.start(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  const p = t.page, tag = mobile ? 'm_' : 'd_', out = {};
  const base = p.url();
  const doc = { name: '낀 사람', level: 6, owner: '시험', ownerHash: '', team: '', priv: false, choices: {}, abilities: {}, sum: {}, set: 'set_bidan', eq: { arma: ['ID_HOUSE_ARMA_T1'] } };
  const house = {
    ID_HOUSE_ARMA_T1: arma('ID_HOUSE_ARMA_T1', '세그만타타', { '부위': '주 방어구', 'Property': '저항 2(무기 공격)' }, 'set_bidan'),
    ID_HOUSE_ARMA_T2: arma('ID_HOUSE_ARMA_T2', '열정의 토템', { '부위': '공격성', 'Level': '5' }, 'set_bidan'),
    ID_HOUSE_ARMA_T3: arma('ID_HOUSE_ARMA_T3', '넓은 허리띠', { '부위': '장식품' }),
    ID_HOUSE_ARMA_T4: arma('ID_HOUSE_ARMA_T4', '다른 세팅 반지', { '부위': '장식품' }, 'set_other')
  };
  await p.context().addInitScript((d) => {
    window.__FAKE_DB = { dnd4e_char: { c_o: d.doc }, dnd4e_house: d.house, dnd4e_cfg: { team_a: { name: '가 팀', at: 1 }, team_b: { name: '나 팀', at: 1 } } };
  }, { doc, house });
  const said = [];
  p.on('dialog', (d) => {
    said.push(d.message());
    d.accept().catch(() => {});
  });
  await p.goto(base);
  await p.waitForFunction(() => window.D4EApp && D4EApp.db && D4EApp.db() && window.D4EHouse && D4EHouse.count() > 0, null, { timeout: 60000 });
  await p.click('.tabs [data-tab="data"]');
  await p.waitForSelector('#adbList .adb-row');
  await p.waitForFunction(() => /낌/.test(document.getElementById('adbList').textContent), null, { timeout: 10000 });
  const names = () => p.$$eval('#adbList .adb-row b', (x) => x.map((e) => e.textContent));
  /* 12-30 캠페인 단추 줄: 처음에는 지금 보는 세팅의 캠페인 + 공통만, 「전체」 를 눌러야 섞인다 */
  out.camps = await p.$$eval('#adbParts [data-adb-set]', (x) => x.map((e) => e.textContent + (e.classList.contains('on') ? ' ●' : '')));
  out.first = await names();
  await p.screenshot({ path: 'shots/' + tag + 'arma_camp.png' });
  await p.click('[data-adb-set=""]');
  out.all = await names();
  await p.click('[data-adb-set="_common"]'); out.common = await names();
  await p.click('[data-adb-set=""]'); await p.fill('#adbQ', '토템'); out.q = await names();
  await p.fill('#adbQ', ''); await p.selectOption('#adbSort', 'lv'); out.lv = await names();
  await p.click('#adbList [data-adb-id="ID_HOUSE_ARMA_T1"]');
  out.view = (await p.innerText('#adbView')).replace(/\s+/g, ' ');
  await p.screenshot({ path: 'shots/' + tag + 'arma_db.png', fullPage: !mobile });
  /* 12-22 카드 아래에서 분류를 바로 바꾸기 — 세팅은 그대로 */
  await p.click('#adbView [data-adb-setkind="보조"]');
  await p.waitForFunction(() => window.__FAKE_DB.dnd4e_house.ID_HOUSE_ARMA_T1.el.sp['분류'] === '보조', null, { timeout: 10000 });
  await p.waitForFunction(() => document.querySelector('#adbView [data-adb-setkind="보조"].on'), null, { timeout: 10000 });
  out.setKind = await p.evaluate(() => [window.__FAKE_DB.dnd4e_house.ID_HOUSE_ARMA_T1.set, window.__FAKE_DB.dnd4e_house.ID_HOUSE_ARMA_T1.el.sp['부위']]);
  /* 12-22 분류 고치기: 이름 바꾸면 카드도 같이 · 차례 · 더하기 · 없애면 저절로 정하는 분류로 */
  await p.click('#adbParts [data-adb="kinds"]');
  /* 폰에서 ↑ ↓ × 가 창 밖으로 잘리던 것 */
  out.kindFit = await p.evaluate(() => document.querySelector('#armaKind [data-ak="del"]').getBoundingClientRect().right < document.querySelector('#armaKind .mtin').getBoundingClientRect().right);
  if (!out.kindFit) t.errors.push('분류 고치기 창: 단추가 잘림');
  await p.fill('#armaKind [data-ak-n="5"]', '');
  await p.click('#armaKind [data-ak="save"]');
  out.kindWrong = await p.textContent('#armaKind [data-ak-msg]');
  await p.fill('#armaKind [data-ak-n="5"]', '기타');
  await p.click('#armaKind [data-ak="up"][data-i="5"]');
  await p.click('#armaKind [data-ak="add"]');
  await p.fill('#armaKind [data-ak-n="6"]', '비전');
  await p.click('#armaKind [data-ak="del"][data-i="3"]');
  await p.screenshot({ path: 'shots/' + tag + 'arma_kinds.png' });
  await p.click('#armaKind [data-ak="save"]');
  await p.waitForFunction(() => window.__FAKE_DB.dnd4e_house.ID_HOUSE_ARMA_T1.el.sp['분류'] === '기타', null, { timeout: 10000 });
  await p.waitForFunction(() => document.getElementById('armaKind').style.display === 'none');
  out.kinds = await p.$$eval('#adbParts [data-adb-kind]', (x) => x.map((e) => e.textContent));
  out.kindDoc = await p.evaluate(() => window.__FAKE_DB.dnd4e_cfg.arma_kinds.list.map((x) => x.k + ':' + x.n));
  /* 12-19 닫기 묻기: 그대로면 바로 닫히고, 고친 뒤 Esc 면 묻고 닫는다 */
  await p.click('#adbView [data-adb="edit"]');
  await p.waitForSelector('#armaEd #arN');
  await p.keyboard.press('Escape');
  out.closeClean = [await p.isVisible('#armaEd'), said.length];
  await p.click('#adbView [data-adb="edit"]');
  await p.fill('#armaEd #arN', '세그만타타 고침');
  await p.keyboard.press('Escape');
  out.closeDirty = [await p.isVisible('#armaEd'), said.slice(-1)[0]];
  /* 복제 → 고치는 창(이름에 「(복제)」) → 저장하면 목록에 하나 더 */
  await p.click('#adbView [data-adb="copy"]');
  await p.waitForSelector('#armaEd #arN');
  out.copyName = await p.inputValue('#armaEd #arN');
  await p.screenshot({ path: 'shots/' + tag + 'arma_db_edit.png' });
  await p.click('#armaEd [data-ar-save]');
  await p.waitForFunction(() => document.querySelectorAll('#adbList .adb-row').length === 5, null, { timeout: 10000 });
  out.afterCopy = await names();
  out.sel = await p.$eval('#adbList .adb-row.on b', (b) => b.textContent);
  /* 12-22 맵툴 가방에 실을 아르마: 팀별 설정 — 가 팀만 「고른 것만」, 나 팀은 기본(전체) 그대로 · 팀 이름을 바꿔도 설정이 남는다 */
  await p.selectOption('#adbTeam', 'team_a');
  await p.selectOption('#adbPack', 'pick');
  await p.waitForSelector('#adbList [data-adb-pack]');
  await p.click('#adbList [data-adb-pack="ID_HOUSE_ARMA_T2"]');
  await p.waitForFunction(() => D4EArmaPack.ruleOf('team_a').ids.length === 1, null, { timeout: 10000 });
  await p.screenshot({ path: 'shots/' + tag + 'arma_pack.png' });
  out.pack = await p.evaluate(async () => {
    await D4EHouse.saveTeam('team_a', { name: '가 팀 새 이름' });
    const all = D4EHouse.all().map((d) => d.el);
    return ['team_a', 'team_b', ''].map((t) => D4EArmaPack.filter(t, all).length).concat([(await D4EShare.get('team_a', D4EHouse.CFG)).data]);
  });
  await p.selectOption('#adbTeam', 'team_b');
  out.packB = [await p.inputValue('#adbPack'), await p.$$eval('#adbList [data-adb-pack]', (x) => x.length)];
  /* 고르고 지우기 */
  await p.click('#adbView [data-adb="del"]');
  await p.waitForFunction(() => document.querySelectorAll('#adbList .adb-row').length === 4, null, { timeout: 10000 });
  out.afterDel = await names();
  const dl = p.waitForEvent('download');
  await p.click('#adbBar [data-adb="export"]');
  out.file = (await dl).suggestedFilename();
  /* 12-19 데이터 탭 안의 작은 탭: 한 번에 한 칸만 · 상태변화 아이콘 */
  const shown = () => p.$$eval('#tab-data [data-dsub-of]', (x) => x.filter((e) => !e.hidden).map((e) => e.getAttribute('data-dsub-of')));
  out.sub0 = await shown();
  await p.click('#dataSubs [data-dsub="stat"]');
  out.subStat = await shown();
  out.icons = await p.$$eval('#statBody img.sdi', (x) => x.filter((e) => e.complete && e.naturalWidth > 0).length);
  await p.screenshot({ path: 'shots/' + tag + 'data_stat.png', fullPage: !mobile });
  await p.click('#dataSubs [data-dsub="dex"]');
  await p.waitForSelector('#dexList > *');
  out.subDex = await shown();
  await p.screenshot({ path: 'shots/' + tag + 'data_dex.png' });
  out.subKept = await p.evaluate(() => localStorage.getItem('d4e_dsub'));
  console.log(JSON.stringify(out, null, 1));
  console.log('errors', t.errors);
  await t.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
