/* 능력치를 골라 쓰는 파워(01-02 망령 「퓨어 글로우처럼 데미지 공식이 int or wis or cha같은거면 애가 계산을 못하더라」):
 * 그대로면 가장 높은 것, 고르면 그것으로 명중 · 피해 · 맵툴 글이 같이 바뀌는지. node test/ui/ab_pick.js [m] */
const H = require('./h');
const PURE = 'ID_FMP_POWER_3549';
const SHEET = (name, abPick) => ({
  name, level: 11, sum: {}, set: '', abPick,
  abilities: { Strength: 12, Constitution: 14, Dexterity: 16, Intelligence: 13, Wisdom: 18, Charisma: 15 },
  choices: {}, eq: {}, equip: [PURE]
});
(async () => {
  const mobile = process.argv[2] === 'm';
  const t = await H.start(Object.assign(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {}, { db: { dnd4e_char: { c_ui: SHEET('고르기 시험') } } }));
  const p = t.page;
  await p.waitForFunction(() => window.D4EApp && D4EApp.db && D4EApp.db(), null, { timeout: 60000 });
  const mt = (abPick, id) =>
    p.evaluate(
      async (a) => {
        window.__FAKE_DB.dnd4e_char['c_mt' + a.k] = a.sheet;
        const d = await D4EApp.mtDataOf('c_mt' + a.k),
          x = d.powers.map((w) => w.args).find((w) => /2d8/.test(w.Description || ''));
        return [x.Attack, x.Amod, x.Damage, x.ADM, (x.Description.match(/2d8 \+ \S+ 수정치/) || [''])[0]].join(' ');
      },
      { sheet: SHEET('맵툴', abPick), k: id }
    );
  const got = { 자동: await mt(undefined, 1), 지능: await mt({ [PURE]: 'Intelligence' }, 2), 매력: await mt({ [PURE]: 'Charisma' }, 3), 엉뚱: await mt({ [PURE]: 'Strength' }, 4) };
  const want = { 자동: 'Will 5 2d8 4 2d8 + 지혜 수정치', 지능: 'Will 3 2d8 2 2d8 + 지능 수정치', 매력: 'Will 4 2d8 3 2d8 + 매력 수정치', 엉뚱: 'Will 5 2d8 4 2d8 + 지혜 수정치' };
  /* 화면: 카드의 고르기 줄 */
  await p.goto(p.url().split('?')[0] + '?sheet=c_ui&edit=1');
  const card = p.locator('#sheet details.pc[data-pc="' + PURE + '"]');
  await card.waitFor({ state: 'attached' });
  await p.waitForTimeout(900);
  await card.locator('summary').click();
  const see = async () => [(await card.locator('.pa').innerText()).replace(/\s+/g, ' '), await card.locator('[data-abpick][aria-pressed="true"]').innerText(), await card.evaluate((d) => d.open)].join(' | ');
  const ui = { 처음: await see() };
  await card.locator('[data-abpick="Charisma"]').click();
  await p.waitForTimeout(200);
  ui.매력 = await see();
  await card.screenshot({ path: 'shots/' + (mobile ? 'm_' : 'd_') + 'ab_pick.png' });
  await card.locator('[data-abpick=""]').click();
  await p.waitForTimeout(200);
  ui.자동 = await see();
  const bad = Object.keys(want).filter((k) => want[k] !== got[k]);
  if (!/피해 2d8\+6 .*자동 \(지혜\) \| true/.test(ui.처음) || !/피해 2d8\+5 .*매력 \+3 \| true/.test(ui.매력) || ui.자동 !== ui.처음) bad.push('화면');
  console.log(JSON.stringify({ got, ui, bad }), 'errors', JSON.stringify(t.errors));
  await t.close();
  if (bad.length || t.errors.length) process.exit(1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
