/* 딸려 온 재주의 출처(01-03 망령 「터프니스를 뺐는데 안 빠지는 버그」): 쌍검 전투 방식의 레인저는 강인함을 거저 얻는다.
 * 레벨 칸에서 또 고른 것을 빼도 재주는 남고, 그때 어디서 왔는지 적히는지 · HP 는 그대로인지. node test/ui/feat_src.js [m] */
const H = require('./h');
const TOUGH = 'ID_FMP_FEAT_171';
const SHEET = {
  name: '쌍검 시험', level: 2, sum: {}, set: '', eq: {}, equip: [],
  abilities: { Strength: 16, Constitution: 12, Dexterity: 16, Intelligence: 10, Wisdom: 13, Charisma: 10 },
  choices: {
    'ID_INTERNAL_LEVEL_1#0': ['ID_FMP_RACE_7'], 'ID_INTERNAL_LEVEL_1#1': ['ID_FMP_CLASS_5'], 'ID_INTERNAL_LEVEL_1#2': [TOUGH],
    'ID_FMP_CLASS_FEATURE_321#0': ['ID_FMP_CLASS_FEATURE_779'], 'ID_INTERNAL_GRANTS_RANGER#0': ['ID_FMP_CLASS_FEATURE_603']
  }
};
(async () => {
  const mobile = process.argv[2] === 'm';
  const t = await H.start(Object.assign(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {}, { db: { dnd4e_char: { c_ui: SHEET } } }));
  const p = t.page;
  await p.waitForFunction(() => window.D4EApp && D4EApp.db && D4EApp.db(), null, { timeout: 60000 });
  await p.goto(p.url().split('?')[0] + '?sheet=c_ui&edit=1');
  const tile = p.locator('#sheet .ftile[data-el="' + TOUGH + '"]');
  await tile.waitFor({ state: 'attached' });
  const see = async () => [(await tile.innerText()).replace(/\s+/g, ' '), (await p.locator('#sheet [data-why="hit points"]').first().innerText()).replace(/\s+/g, ' ')];
  const picked = await see();
  await tile.locator('[data-fdel]').click();
  await p.waitForFunction((id) => !document.querySelector('#sheet .ftile[data-el="' + id + '"] [data-fdel]'), TOUGH);
  const left = await see();
  await tile.screenshot({ path: 'shots/' + (mobile ? 'm_' : 'd_') + 'feat_src.png' });
  const bad = [];
  if (!/딸려 옴/.test(left[0])) bad.push('출처 글 없음');
  if (/딸려 옴/.test(picked[0])) bad.push('고른 재주에 출처 글');
  if (picked[1] !== left[1]) bad.push('HP 가 달라짐');
  console.log(JSON.stringify({ picked, left }, null, 1));
  console.log('errors', t.errors.concat(bad));
  await t.close();
})();
