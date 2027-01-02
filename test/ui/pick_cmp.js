/* 고르기 창의 「지금 고른 것」 · 나란히 비교(01-02 망령 「현재 골라진거 표시해주고 교체 예정인거랑 비교하기 쉽게 해줘」):
 * 재주 · 파워(여러 개 · 교체 칸) · 장비 · 패러곤 · 종족 · 클래스. node test/ui/pick_cmp.js [m] */
const H = require('./h');
const SHEET = {
  name: '비교 시험', level: 13, owner: '시험', sum: {}, set: '',
  abilities: { Strength: 18, Constitution: 14, Dexterity: 11, Intelligence: 8, Wisdom: 15, Charisma: 10 },
  eq: { body: 'ID_FMP_ARMOR_5', main: 'ID_FMP_WEAPON_19', neck: 'ID_FMP_MAGIC_ITEM_1048' },
  equip: ['ID_FMP_ARMOR_5', 'ID_FMP_WEAPON_19', 'ID_FMP_MAGIC_ITEM_1048'],
  choices: {
    'ID_INTERNAL_LEVEL_1#0': ['ID_FMP_RACE_2'], 'ID_INTERNAL_LEVEL_1#1': ['ID_FMP_CLASS_3'], 'ID_INTERNAL_LEVEL_1#2': ['ID_FMP_FEAT_1'],
    'ID_FMP_CLASS_3#0': ['ID_FMP_POWER_992', 'ID_FMP_POWER_997'], 'ID_INTERNAL_LEVEL_1#3': ['ID_FMP_POWER_289'], 'ID_INTERNAL_LEVEL_11#1': ['ID_FMP_PARAGON_PATH_14']
  }
};
const ok = (c, m) => { if (!c) throw new Error('✗ ' + m); };
(async () => {
  const mobile = process.argv[2] === 'm';
  const t = await H.start(Object.assign(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {}, { db: { dnd4e_char: { c_a: SHEET } } }));
  const p = t.page;
  p.setDefaultTimeout(8000);
  await p.waitForFunction(() => D4EApp.db && D4EApp.db());
  await p.goto(p.url().split('?')[0] + '?sheet=c_a&edit=1');
  await p.waitForSelector('.btabs button');
  await p.waitForTimeout(900);
  const shot = (n) => p.screenshot({ path: 'shots/' + (mobile ? 'm_' : 'd_') + 'cmp_' + n + '.png' });
  const tile = async (label) => {
    for (const k of await p.$$eval('.btabs button', (b) => b.map((x) => x.dataset.btab))) {
      await p.click(`.btabs button[data-btab="${k}"]`);
      const l = p.locator('.sel.tile', { has: p.locator('strong', { hasText: label }) });
      if (await l.count()) return l.first();
    }
    throw new Error('칸 없음 ' + label);
  };
  const open = async (label) => { const l = await tile(label); await l.locator('.lab').click(); await p.waitForSelector('#modal:not([hidden])'); };
  const pinned = () => p.$$eval('#mList .mnow > div', (d) => d.map((x) => x.firstChild.textContent.trim()));
  const row = (text) => p.locator('#mList > div:not(.mnow)', { hasText: text }).first().click();
  const table = () => p.$$eval('.cmp-d, .cmp-tile, .cmp-atk', (r) => r.map((x) => x.innerText.replace(/\s+/g, ' ')));
  const buttons = () => p.$$eval('.pick button', (b) => b.map((x) => x.textContent));
  const picked = async (label) => (await (await tile(label)).innerText()).replace(/\s+/g, ' ');
  const close = () => p.click('#mClose');
  const log = {};

  /* 종족: 드워프 → 사람 */
  await open(/^종족$/);
  ok(/Dwarf/.test(await pinned()) && (await p.isVisible('.cmp-nowh')), '지금 종족이 붙박이로 보이고 바로 열린다');
  await row('(Human)');
  log.종족 = await table();
  await shot('race');
  ok(await p.evaluate(() => {
    const at = (q) => document.querySelector(q).getBoundingClientRect().top;
    return at('.cmp-card.next') < at('.cmp-box') && [...document.querySelectorAll('.cmp-box h4 > b')].map((x) => x.innerText).join() === '다른 점,바꾸면 달라지는 내 수치';
  }), '내용(카드)이 먼저, 내 수치는 맨 뒤');
  ok(log.종족.some((x) => /^이동 속도 4→5 ▲ 1/.test(x)) && log.종족.some((x) => /사라져요 .*생겨요 /.test(x)), '종족 비교 ' + log.종족);
  await close();
  /* 클래스: 전사 → 성기사 */
  await open(/^클래스$/);
  await row('(Paladin)');
  log.클래스 = await table();
  await shot('class');
  ok(log.클래스.some((x) => /^Fort .*▼/.test(x)) && log.클래스.some((x) => /^방어 보너스/.test(x)), '클래스 비교 ' + log.클래스);
  await close();
  /* 패러곤 */
  await open(/^패러곤 경로$/);
  await p.fill('#mSearch', 'Iron Vanguard');
  ok((await pinned()).length === 1, '검색해도 지금 것은 남는다');
  await row('Iron Vanguard');
  log.패러곤 = await table();
  await shot('path');
  ok(log.패러곤.some((x) => /^딸린 것/.test(x)), '패러곤 비교 ' + log.패러곤);
  await close();
  /* 재주: 바꾸기까지 */
  await open(/^재주$/);
  await p.fill('#mSearch', 'Toughness');
  await row('Toughness');
  log.재주 = await table();
  await shot('feat');
  ok(log.재주.some((x) => /^HP .*▲ 10/.test(x)), '재주 비교 ' + log.재주);
  ok(/대신 이걸로 바꾸기/.test(await buttons()), '바꾸기 단추');
  await p.click('.pick button');
  ok(!(await p.isVisible('#modal')) && /Toughness/.test(await picked(/^재주$/)), '재주 바꾸기');
  /* 두 개 고르는 파워 칸: 둘 가운데 견줄 것을 골라 그 자리만 바꾼다 */
  await open(/^파워$/);
  ok((await pinned()).length === 2, '무제한 둘');
  await row('Tide of Iron');
  await p.click('.cmp-with button:nth-of-type(2)');
  log.파워 = await table();
  ok((await p.$$('.cmp-with .on')).length === 1, '비교 상대 표시');
  await shot('power');
  ok((await p.$$('.cmp-card .pc')).length === 2 && /Reaping Strike/.test(await p.innerText('.cmp-card.now')), '두 번째와 견주기');
  await p.click('.pick button');
  const at = await picked(/^파워$/);
  ok(/Cleave/.test(at) && /Tide of Iron/.test(at) && !/Reaping/.test(at), '둘째만 바뀐다 ' + at);
  /* 빼고 하나만 남으면 견주기는 눌러야 하고, 그냥 더할 수도 있다 */
  await open(/^파워$/);
  await p.click('.pick button');
  await row('Reaping Strike');
  ok(!(await p.$('.cmp')) && (await p.$('.cmp-with')), '자리가 남으면 저절로 견주지 않는다');
  await p.click('.cmp-with button');
  ok((await buttons()).length === 2 && (await p.$('.cmp')), '바꾸기 · 더하기 둘 다 ' + (await buttons()));
  await p.click('.pick button.ghost');
  ok(/2 \/ 2/.test(await picked(/^파워$/)), '더하기');
  /* 교체 칸: 대신 뺄 파워와 견주고 한 번에 바꾼다 */
  await open(/교체$/);
  await p.locator('#mList > div:not(.mnow):not(.dim)').first().click();
  await p.click('.cmp-with button');
  await shot('swap');
  log.교체 = await buttons();
  await p.click('.pick button');
  await tile(/교체$/);
  ok(await p.evaluate(() => document.querySelector('.swp').value), '뺄 파워까지 같이 정해진다');
  /* 장비: 갑옷 · 무기 · 빈 자리 */
  await p.click('.btabs button[data-btab="장비"]');
  await p.click('.slot[data-slot="body"] b');
  ok(/Scale Armor/.test(await pinned()), '찬 갑옷 표시');
  await row('Plate Armor');
  log.갑옷 = await table();
  await shot('armor');
  ok(log.갑옷.some((x) => /^AC .*▲ 1/.test(x)) && log.갑옷.some((x) => /^방어구 보너스 \+7 → \+8/.test(x)), '갑옷 비교 ' + log.갑옷);
  if (mobile) {
    await p.click('[data-cmpsee="now"]');
    ok((await p.isVisible('.cmp-card.now')) && !(await p.isVisible('.cmp-card.next')), '모바일은 한 장씩');
  }
  await p.click('.pick button');
  ok(/Plate/.test(await p.innerText('.slot[data-slot="body"]')), '바꿔 차기');
  await p.click('.slot[data-slot="main"] b');
  await p.fill('#mSearch', 'Greatsword');
  await row('Greatsword');
  log.무기 = await table();
  await p.evaluate(() => (document.querySelector('#mDetail').scrollTop = 9999));
  await shot('weapon');
  await close();
  await p.click('.slot[data-slot="head"]');
  ok(!(await pinned()).length && !(await p.$('#modal .cmpw')), '빈 자리는 전처럼');
  await close();
  console.log(JSON.stringify(log, null, 1), 'errors', JSON.stringify(t.errors));
  await t.close();
  if (t.errors.length) process.exit(1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
