/* 레벨로 오르는 추가 주사위(01-02 망령 「치유의 말」 · 노트 923): 레벨에 맞는 추천이 나오는지, 낮은 레벨에 넣어 둔 구문이 맵툴로 나갈 때
 * 지금 레벨의 수로 바뀌는지, 손으로 고친 줄은 그대로인지. node test/ui/lv_step.js [m] */
const H = require('./h');
const HEAL = 'ID_FMP_POWER_1455',
  MAJESTIC = 'ID_FMP_POWER_2339',
  RUNE = 'ID_FMP_POWER_11353';
const SHEET = (name, level, heal) => ({
  name, level, sum: {}, set: '',
  abilities: { Strength: 12, Constitution: 14, Dexterity: 10, Intelligence: 10, Wisdom: 18, Charisma: 16 },
  choices: {}, eq: {}, equip: [HEAL, MAJESTIC, RUNE],
  fx: { [HEAL]: heal, [MAJESTIC]: '회복 서지+매력 대상\n미끄러뜨리기 1', [RUNE]: '회복 서지 대상' }
});
(async () => {
  const mobile = process.argv[2] === 'm';
  const t = await H.start(
    Object.assign(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {}, { db: { dnd4e_char: { c_ui: SHEET('레벨 시험', 11, '회복 서지+1d6 대상') } } })
  );
  const p = t.page;
  await p.waitForFunction(() => window.D4EApp && D4EApp.db && D4EApp.db(), null, { timeout: 60000 });
  const mt = (level, heal, k) =>
    p.evaluate(
      async (a) => {
        window.__FAKE_DB.dnd4e_char['c_mt' + a.k] = a.sheet;
        const d = await D4EApp.mtDataOf('c_mt' + a.k);
        return d.powers.map((w) => ((w.args.fx || []).find((o) => o.k === 'heal') || {}).v).filter(Boolean).join(' ');
      },
      { sheet: SHEET('맵툴', level, heal), k }
    );
  const got = {
    1: await mt(1, '회복 서지+1d6 대상', 1),
    8: await mt(8, '회복 서지+1d6 대상', 2),
    내림: await mt(1, '회복 서지+3d6 대상', 3),
    손: await mt(8, '회복 서지+1d6+2 대상', 4)
  };
  await p.goto(p.url().split('?')[0] + '?sheet=c_ui&edit=1');
  await p.waitForTimeout(900);
  await p.evaluate(() => document.querySelector('[data-btab="자동화"]').click());
  const box = p.locator('textarea[data-fx="' + HEAL + '"]');
  await box.waitFor({ state: 'attached' });
  const ui = { 칸: await box.inputValue(), 곁: (await box.locator('xpath=..').locator('.fx-sug').innerText()).trim() };
  const want = { 1: '1d6 3 0', 8: '2d6 1d6+3 1d6', 내림: '1d6 3 0', 손: '1d6+2 1d6+3 1d6' },
    bad = Object.keys(want).filter((k) => want[k] !== got[k]);
  if (ui.칸 !== '회복 서지+3d6 대상' || ui.곁 !== '추천과 같아요') bad.push('자동화 탭');
  console.log(JSON.stringify({ got, ui, bad }), 'errors', JSON.stringify(t.errors));
  await t.close();
  if (bad.length || t.errors.length) process.exit(1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
