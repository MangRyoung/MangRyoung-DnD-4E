/* 아르마 파워의 공격(12-23): 고치기 창의 고정 · 사용자 명중 칸 → 저장 글 → 시트 카드 · 맵툴 자료(낀 것 · 가방 것). node test/ui/arma_atk.js [m] */
const H = require('./h');
const arma = (id, n, power, r, auto) => ({ el: { id, n, t: 'Magic Item', src: ['아르마'], sp: { 'Magic Item Type': 'Arma', '슬롯': '1', 'Power': power }, r: r || [], ...(auto ? { auto } : {}) }, set: 'set_bidan', by: '시험', at: 1 });
const HIT = ['statadd', { name: 'attack rolls', value: '2', type: 'Arma' }];
const PW = 'Power (Encounter): Standard Action. ';
const house = {
  ID_HOUSE_ARMA_F: arma('ID_HOUSE_ARMA_F', '센트리건', PW + '포탑이 쏩니다.\n공격: 고정 +12 vs AC · 거리 원거리 10 · 피해 2d6+4 화염 · 빗나가면 절반', [], { pw: '상태 감속 대상 내성', pas: '' }),
  ID_HOUSE_ARMA_U: arma('ID_HOUSE_ARMA_U', '빌린 칼날', PW + '\n공격: 사용자 +1 vs 반사 · 거리 근접 1 · 피해 2W+3+능력', [HIT]),
  ID_HOUSE_ARMA_B: arma('ID_HOUSE_ARMA_B', '가방 총', PW + '\n공격: 사용자 무기 민첩/근력 vs AC · 피해 5\nPower (Daily): Minor Action. 회복합니다.', [HIT], { pw: '명중: 상태 멍함 대상 내성\n회복 5 자신', pas: '' }),
  ID_HOUSE_ARMA_G: arma('ID_HOUSE_ARMA_G', '화염 포탑', PW + '불을 뿜습니다.\n공격: 고정 +8 vs 반사 · 피해 1d10 화염 · 버프 적용'),
  ID_HOUSE_ARMA_O: arma('ID_HOUSE_ARMA_O', '옛 신발', 'Power (Encounter): Minor Action. 3칸 순보합니다.')
};
house.ID_HOUSE_ARMA_U.el.sp['Property'] = '날이 푸르게 빛납니다.';
(async () => {
  const mobile = process.argv[2] === 'm';
  const t = await H.start(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  t.page.setDefaultTimeout(15000);
  const p = t.page, tag = mobile ? 'm_' : 'd_', out = {};
  const base = p.url();
  await p.waitForFunction(() => D4EApp.db && D4EApp.db(), null, { timeout: 60000 });
  const sword = await p.evaluate(() => Object.values(D4EApp.db().byId).find((e) => e.t === 'Weapon' && e.n === 'Longsword').id);
  const eq = { main: sword, arma: ['ID_HOUSE_ARMA_F', 'ID_HOUSE_ARMA_U'], armaBag: ['ID_HOUSE_ARMA_B', 'ID_HOUSE_ARMA_G', 'ID_HOUSE_ARMA_O'] };
  const doc = { name: '공격 시험', level: 6, owner: '시험', ownerHash: '', team: '', priv: false, choices: {}, abilities: { Strength: 18, Constitution: 14, Dexterity: 14, Intelligence: 10, Wisdom: 12, Charisma: 10 }, sum: {}, set: 'set_bidan', eq, equip: [sword].concat(eq.arma) };
  await p.context().addInitScript((d) => {
    window.__FAKE_DB = window.__FAKE_DB || d;
  }, { dnd4e_char: { c_a: doc }, dnd4e_house: house });
  p.on('dialog', (d) => d.accept().catch(() => {}));
  await p.goto(base + '?sheet=c_a&edit=1');
  await p.waitForFunction(() => document.getElementById('chName') && document.getElementById('chName').value && document.querySelector('#sheet [data-why="ac"]'), null, { timeout: 60000 });
  await p.waitForTimeout(500);
  out.cards = await p.$$eval('#sheet .pc', (x) => x.filter((e) => /센트리건|빌린 칼날/.test(e.textContent)).map((e) => e.textContent.replace(/\s+/g, ' ')));
  await p.$$eval('#sheet .pc', (x) => x.filter((e) => /센트리건|빌린 칼날/.test(e.textContent)).forEach((e) => { e.open = true; e.scrollIntoView({ block: 'center' }); }));
  await p.screenshot({ path: 'shots/' + tag + 'arma_atk_card.png' });
  const mt = await p.evaluate(() => {
    const pk = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(D4EMt.pasteText()), (c) => c.charCodeAt(0)))).list[0].props;
    return { hit: pk.hit, hit2: pk.Hit2, pw: JSON.parse(pk.pw4e).filter((x) => x.ar) };
  });
  out.hit = [mt.hit, mt.hit2];
  out.pw = mt.pw.map((x) => [x.n, x.vs, x.ah, x.am, x.dt, x.dd, x.dm, x.half, x.rng, x.tgt, x.hit, x.miss, x.eff, x.off || 0, (x.fx || []).map((f) => (f.w || '') + ':' + f.k)]);
  /* 시트의 패시브 고치기: 「단추로 조합」 을 펴서 상시 줄을 넣는다 — 넣은 뒤에도 펴져 있어야 한다 */
  await p.evaluate(() => document.querySelector('#sheet .pas [data-pased^="fx:"]').click());
  await p.waitForSelector('#sheet [data-fxb-open]', { state: 'attached' });
  await p.evaluate(() => { const b = document.querySelector('#sheet [data-fxb-open]'); b.scrollIntoView({ block: 'center' }); b.click(); });
  const ps = '#sheet .fxb ';
  await p.selectOption(ps + '[data-fb="when"]', '상시');
  await p.selectOption(ps + '[data-fb="act"]', 'stat');
  await p.selectOption(ps + '[data-fb="statT"]', '방패');
  await p.click(ps + '[data-fxb-add]');
  await p.waitForFunction(() => [...document.querySelectorAll('#sheet [data-pasfx]')].some((x) => /수치 AC\+1 방패/.test(x.value)));
  await p.selectOption(ps + '[data-fb="when"]', '상시');
  await p.selectOption(ps + '[data-fb="act"]', 'mod');
  await p.fill(ps + '[data-fb="has"]', '격노');
  await p.dispatchEvent(ps + '[data-fb="has"]', 'change');
  await p.locator(ps).scrollIntoViewIfNeeded();
  await p.screenshot({ path: 'shots/' + tag + 'pas_fxb.png' });
  await p.click(ps + '[data-fxb-add]');
  await p.waitForFunction(() => [...document.querySelectorAll('#sheet [data-pasfx]')].some((x) => /걸림:격노/.test(x.value)));
  out.pas = await p.evaluate(() => [...document.querySelectorAll('#sheet [data-pasfx]')].map((x) => x.value).filter(Boolean).join('|') + '|열림 ' + document.querySelectorAll('#sheet .fxb').length);
  await p.evaluate(() => document.querySelector('#sheet .pas [data-pasdo="done"]').click());
  /* 고치기 창 */
  await p.evaluate(() => D4EArma.edit(null, 'set_bidan'));
  await p.fill('#armaEd #arN', '새 포탑');
  await p.click('#armaEd [data-ar-add="pw"]');
  const row = '#armaEd [data-ar="pw"] ';
  out.vis = [];
  const vis = async () => out.vis.push(await p.$$eval(row + '.ar-atk [data-k]', (x) => x.filter((e) => e.offsetParent).map((e) => e.dataset.k).join()));
  await vis();
  await p.selectOption(row + '[data-k="aMode"]', 'user'); await vis();
  await p.check(row + '[data-k="aAb"][value="민첩"]');
  await p.fill(row + '[data-k="aDmg"]', '2W+능력');
  await p.locator(row).scrollIntoViewIfNeeded();
  await p.screenshot({ path: 'shots/' + tag + 'arma_atk_user.png' });
  await p.selectOption(row + '[data-k="aMode"]', 'fix'); await vis();
  await p.fill(row + '[data-k="aHit"]', '9');
  await p.selectOption(row + '[data-k="aVs"]', 'Will');
  await p.click('#armaEd [data-ar-save]');
  await p.waitForFunction(() => /못 써요/.test(document.querySelector('#armaEd #arMsg').textContent));
  out.err = await p.textContent('#armaEd #arMsg');
  await p.fill(row + '[data-k="aDmg"]', '1d8+2');
  await p.check(row + '[data-k="aTy"][value="냉기"]');
  await p.check(row + '[data-k="aTy"][value="화염"]');
  await p.fill(row + '[data-k="aRng"]', '원거리 10');
  await p.check(row + '[data-k="aBuf"]');
  /* 구문 조합기: 단추로 고른 줄이 구문 칸에 들어가는지 */
  const fb = '#armaEd .fxb[data-fxb="arFxPw"] ', fp = '#armaEd .fxb[data-fxb="arFxPas"] ';
  await p.locator(fb).scrollIntoViewIfNeeded();
  await p.selectOption(fb + '[data-fb="when"]', '명중');
  await p.check(fb + '[data-fb="st"][value="멍함"]');
  await p.check(fb + '[data-fb="st"][value="감속"]');
  await p.selectOption(fb + '[data-fb="to"]', '대상');
  await p.selectOption(fb + '[data-fb="dur"]', '내성');
  await p.screenshot({ path: 'shots/' + tag + 'arma_fxb.png' });
  await p.click(fb + '[data-fxb-add]');
  await p.selectOption(fb + '[data-fb="when"]', '빗나감');
  await p.selectOption(fb + '[data-fb="act"]', 'half');
  await p.click(fb + '[data-fxb-add]');
  await p.selectOption(fb + '[data-fb="when"]', '');
  await p.selectOption(fb + '[data-fb="act"]', 'heal');
  out.fxbBad = await p.isDisabled(fb + '[data-fxb-add]');
  await p.selectOption(fb + '[data-fb="healK"]', '서지');
  await p.click(fb + '[data-fxb-tok="1d6"]');
  await p.click(fb + '[data-fxb-tok="레벨"]');
  await p.selectOption(fb + '[data-fb="to"]', '자신');
  await p.selectOption(fb + '[data-fb="dur"]', '');
  await p.click(fb + '[data-fxb-add]');
  await p.selectOption(fp + '[data-fb="when"]', '상시');
  await p.selectOption(fp + '[data-fb="act"]', 'mod');
  await p.selectOption(fp + '[data-fb="modK"]', '피해');
  await p.fill(fp + '[data-fb="modN"]', '3');
  await p.selectOption(fp + '[data-fb="cnd"]', '전투우위');
  await p.click(fp + '[data-fxb-add]');
  const fxv = await p.evaluate(() => [document.querySelector('#armaEd #arFxPw').value, document.querySelector('#armaEd #arFxPas').value]);
  out.fxb = [fxv[0].split('\n')[0], fxv[1], fxv[0].split('\n')[1], fxv[0].split('\n')[2]].join('|');
  out.fxbFit = await p.evaluate(() => [...document.querySelectorAll('#armaEd .fxb *')].filter((e) => e.offsetParent).every((e) => e.getBoundingClientRect().right <= document.querySelector('#armaEd .ar-ed-main').getBoundingClientRect().right + 1));
  await p.locator(row).scrollIntoViewIfNeeded();
  await p.screenshot({ path: 'shots/' + tag + 'arma_atk_fix.png' });
  out.fit = await p.evaluate(() => [...document.querySelectorAll('#armaEd .ar-atk [data-k]')].filter((e) => e.offsetParent).every((e) => e.getBoundingClientRect().right <= document.querySelector('#armaEd .ar-ed-main').getBoundingClientRect().right));
  await p.click('#armaEd [data-ar-save]');
  await p.waitForFunction(() => Object.values(window.__FAKE_DB.dnd4e_house).some((d) => d.el.n === '새 포탑'));
  out.saved = await p.evaluate(() => {
    const e = Object.values(window.__FAKE_DB.dnd4e_house).find((d) => d.el.n === '새 포탑').el;
    return [e.sp['Power'], D4EArma.powerRows(e.sp['Power'])[0].atk.hit];
  });
  const ty = await p.evaluate(() => { const a = D4EArmaAtk.split('x\n공격: 고정 +5 vs AC · 피해 2d6 화염 냉기').atk; return [D4EArmaAtk.typesKo(a), D4EArmaAtk.toSp(a)['Keywords'], D4EArmaAtk.split('x\n공격: 고정 +5 vs AC · 피해 2d6 불').err]; });
  out.kw = ty[0] + '|' + ty[1]; out.tyErr = ty[2];
  /* 부르는 이름 바꾸기: 조사까지 맞는지 · 박힌 글(탭 이름)과 그려지는 글(시트 칸)이 바뀌는지 */
  out.term = await p.evaluate(async () => {
    const set = D4EHouse.curSet();
    await D4EHouse.saveCfg('arma_kinds', { names: { [set]: '유물', set_other: '성유물' }, list: D4EArmaKind.list() });
    D4EArmaKind.paint(document);
    const a = [D4EArmaKind.term('아르마를 아르마가 아르마는 아르마로 새 아르마'), document.querySelector('[data-dsub="arma"]').textContent, D4EArmaKind.name('set_other'), D4EArmaKind.name('set_none')];
    D4EArma.edit(null, 'set_bidan');
    a.push(document.querySelector('#armaEd h3, #armaEd .ar-ed-h, #armaEd header').textContent.trim().slice(0, 4));
    const pk = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(D4EMt.pasteText()), (c) => c.charCodeAt(0)))).list[0];
    a.push(pk.props.ar_nm, pk.macros.filter((m) => /arma\|solo/.test(m.command)).map((m) => m.label).join());
    await D4EHouse.saveCfg('arma_kinds', { list: D4EArmaKind.list() });
    D4EArmaKind.paint(document);
    a.push(document.querySelector('[data-dsub="arma"]').textContent);
    return a.join('|');
  });
  out.quick = await p.evaluate(() => D4EArmaQuick.read('포 (공격성)\n조우 표준: 쏜다.\n공격: 사용자 도구 지능 +2 vs 의지 · 피해 1d10')[0].sp['Power']);
  out.ok =
    out.pw[0].slice(0, 8).join() === '센트리건,AC,fix,12,2,d6,4,1' &&
    out.pw.length === 7 && out.pw.find((x) => x[0] === '화염 포탑').slice(1, 4).join() === 'Ref,fixb,8' && out.pw.find((x) => x[0] === '옛 신발')[1] === '' &&
    mt.pw.find((x) => x.n === '빌린 칼날').am - mt.pw.find((x) => x.n === '가방 총 (1)').am === 1 &&
    out.vis.join('|') === 'aMode|' + 'aMode,aTool,' + 'aAb,'.repeat(6) + 'aHit,aVs,aRng,aTgt,aDmg,' + 'aTy,'.repeat(10) + 'aHalf|aMode,aHit,aVs,aRng,aTgt,aDmg,' + 'aTy,'.repeat(10) + 'aHalf,aBuf' &&
    out.saved[1] === 9 && /피해 1d8\+2 화염,냉기 · 버프 적용$/.test(out.saved[0]) && out.fxb === '명중: 상태 멍함,감속 대상 내성|상시: 보정 피해+3 전투우위|빗나감: 반감|회복 서지+1d6+레벨 자신' && out.kw === '화염, 냉기|Fire, Cold' && out.pas === '상시: 수치 AC+1 방패\n상시: 보정 명중+2 걸림:격노|열림 1' && out.term === '유물을 유물이 유물은 유물로 새 유물|유물 DB|성유물|아르마|새 유물|{"n":"유물","r":"유물을","g":"유물이","u":"유물은"}|유물|아르마 DB' && out.fit && out.fxbFit && out.fxbBad && /못 읽었어요/.test(out.tyErr) && /공격: 사용자 도구 지능 \+2 vs 의지/.test(out.quick);
  console.log(JSON.stringify(out, null, 1));
  console.log('errors', t.errors);
  await t.close();
  if (!out.ok || t.errors.length) process.exit(1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
