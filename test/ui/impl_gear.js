/* 일반 도구(01-02 망령 「holy symbol (+0, 도구에 있음) 은 안 껴지더라고 · 들고 있어도 … 명중을 안 잡아주더라고」):
 * 도구 칸에서 일반 성표를 고를 수 있는지, 끼거나 「그 밖의 물품」에 들고 있으면 성표 재주가 명중에 붙는지. node test/ui/impl_gear.js [m] */
const H = require('./h');
const PAIN = 'ID_FMP_POWER_7213',
  SYMBOL = 'ID_FMP_GEAR_27',
  MAGIC = 'ID_FMP_MAGIC_ITEM_789',
  EXPERT = 'ID_FMP_FEAT_3565';
const SHEET = (eq) => ({
  name: '성표 시험', level: 11, sum: {}, set: '',
  abilities: { Strength: 12, Constitution: 16, Dexterity: 14, Intelligence: 12, Wisdom: 18, Charisma: 10 },
  choices: {}, eq, equip: [PAIN, EXPERT].concat(eq.impl || [], eq.implM || [], eq.other || [])
});
(async () => {
  const mobile = process.argv[2] === 'm';
  const t = await H.start(
    Object.assign(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {}, {
      db: { dnd4e_char: { none: SHEET({}), slot: SHEET({ impl: SYMBOL }), held: SHEET({ other: [SYMBOL] }), both: SHEET({ impl: SYMBOL, implM: MAGIC }) } }
    })
  );
  const p = t.page,
    bad = [],
    base = p.url().split('?')[0];
  const hitOf = async (id) => {
    await p.goto(base + '?sheet=' + id + '&edit=1');
    const card = p.locator('#sheet details.pc[data-pc="' + PAIN + '"]');
    await card.waitFor({ state: 'attached', timeout: 60000 });
    await p.waitForTimeout(700);
    return +(/([+-]\d+)/.exec(await card.textContent()) || [])[1];
  };
  const hit = {};
  for (const id of ['slot', 'held', 'both', 'none']) hit[id] = await hitOf(id);
  /* 성표 전문가(11레벨 +2). 마법 성표 +2 는 내재 보너스 +2 와 겹치지 않는다 */
  if (hit.slot !== hit.none + 2 || hit.held !== hit.none + 2 || hit.both !== hit.slot) bad.push('명중');
  await p.click('[data-btab="장비"]');
  await p.click('.slot[data-slot="impl"]');
  await p.waitForTimeout(500);
  await p.fill('#mSearch', 'Holy Symbol');
  await p.waitForTimeout(400);
  const ui = { 첫줄: (await p.locator('#mList > div').first().innerText()).replace(/\s+/g, ' ') };
  await p.locator('#mList > div').first().click();
  await p.waitForTimeout(300);
  await p.screenshot({ path: 'shots/' + (mobile ? 'm_' : 'd_') + 'impl_gear.png' });
  await p.click('.pick button');
  await p.waitForTimeout(500);
  ui.칸 = (await p.innerText('.slot[data-slot="impl"]')).replace(/\s+/g, ' ');
  if (!/Holy Symbol/.test(ui.칸) || !/일반 도구/.test(ui.칸)) bad.push('끼기');
  console.log(JSON.stringify({ hit, ui, bad }), 'errors', JSON.stringify(t.errors));
  await t.close();
  if (bad.length || t.errors.length) process.exit(1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
