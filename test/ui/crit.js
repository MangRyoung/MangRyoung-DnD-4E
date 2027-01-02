/* 치명타 추가 주사위(01-01 망령 「무기 크리티컬 추가 다이스 설정하는 방법 없음?」): 무기 칸에 적은 값이 시트 카드와 맵툴 CritRoll 로 가는지.
 * 「per plus」 물품은 강화 수만큼, High Crit 무기는 [W] 만큼 더해지는지. node test/ui/crit.js [m] */
const H = require('./h');
(async () => {
  const mobile = process.argv[2] === 'm';
  const t = await H.start(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  const p = t.page;
  await p.waitForFunction(() => window.D4EApp && D4EApp.db && D4EApp.db(), null, { timeout: 60000 });
  const ids = await p.evaluate(() => {
    const all = Object.values(D4EApp.db().byId),
      mi = (re, n) => all.find((e) => e.t === 'Magic Item' && re.test((e.sp || {}).Critical || '') && n.test(e.n) && /Weapon|Blade/.test(e.n));
    return {
      plain: all.find((e) => e.t === 'Weapon' && e.n === 'Longsword').id,
      high: all.find((e) => e.t === 'Weapon' && /high crit/i.test((e.sp || {}).Properties || '') && e.n === 'Greataxe').id,
      per: (mi(/^\+1d6 damage per plus$/, /\+3$/) || {}).id,
      flat: (mi(/^\+3d8 damage$/, /\+3$/) || {}).id
    };
  });
  const roll = async (main, mainM, crit) =>
    p.evaluate(
      async (a) => {
        const eq = { main: a[0], mainM: a[1] };
        if (a[2]) eq.crit = { main: a[2] };
        window.__FAKE_DB.dnd4e_char = {
          c_cr: { name: '치명 시험', level: 11, abilities: { Strength: 18, Constitution: 12, Dexterity: 12, Intelligence: 10, Wisdom: 10, Charisma: 10 }, choices: {}, set: '', eq, equip: [a[0], a[1]].filter(Boolean) }
        };
        const d = await D4EApp.mtDataOf('c_cr');
        return String((d.props || d.P || {}).CritRoll);
      },
      [main, mainM, crit]
    );
  const got = {
    없음: await roll(ids.plain),
    적음: await roll(ids.plain, '', '2d8+3'),
    글: await roll(ids.plain, ids.flat),
    곱: await roll(ids.plain, ids.per),
    덮음: await roll(ids.plain, ids.flat, '1d12'),
    하이크릿: await roll(ids.high, ids.per),
    끔: await roll(ids.plain, ids.flat, '0')
  };
  const want = { 없음: '0', 적음: '2d8+3', 글: '3d8', 곱: '3d6', 덮음: '1d12', 하이크릿: '3d6+2d12', 끔: '0' };
  const bad = Object.keys(want).filter((k) => want[k] !== got[k]);
  /* 내재 보너스(01-02 망령 「넣고, 마법 무기와는 큰 쪽만 · ND6 기준으로 n이 높은 것」): +N 이면 Nd6, 물품과는 주사위 개수가 많은 쪽, 같으면 물품 것. 비단화살 룰로 잰다 */
  const inherent = (level, mainM, crit) =>
    p.evaluate(
      async (a) => {
        const eq = { main: a[0], mainM: a[1] };
        if (a[2]) eq.crit = { main: a[2] };
        window.__FAKE_DB.dnd4e_char.c_in = {
          name: '내재 시험', level: a[3], abilities: { Strength: 18, Constitution: 12, Dexterity: 12, Intelligence: 10, Wisdom: 10, Charisma: 10 },
          choices: {}, set: 'set_bidan', grants: ['ID_HOUSE_INHERENT'], eq, equip: [a[0], a[1]].filter(Boolean)
        };
        const d = await D4EApp.mtDataOf('c_in');
        return [d.props.CritRoll, d.props.CritRoll2].join(' ');
      },
      [ids.plain, mainM || '', crit || '', level]
    );
  const inh = { '1레벨': await inherent(1), '10레벨': await inherent(10), '개수 같음': await inherent(12, ids.flat), '물품이 많음': await inherent(10, ids.flat), '내재가 많음': await inherent(17, ids.flat), '적은 값': await inherent(17, ids.flat, '1d12') };
  const inhWant = { '1레벨': '0 0', '10레벨': '2d6 2d6', '개수 같음': '3d8 3d6', '물품이 많음': '3d8 2d6', '내재가 많음': '4d6 4d6', '적은 값': '1d12 4d6' };
  bad.push(...Object.keys(inhWant).filter((k) => inhWant[k] !== inh[k]));
  /* 시트의 무기 칸: 적으면 카드의 치명타 글이 바뀌고, 눌러도 고르기 창이 안 열린다. 틀린 글은 되돌린다 */
  await p.context().addInitScript(
    (a) => {
      window.__FAKE_DB = window.__FAKE_DB || {
        dnd4e_char: {
          c_ui: { name: '치명 화면', level: 11, sum: {}, set: '', abilities: { Strength: 18, Constitution: 12, Dexterity: 12, Intelligence: 10, Wisdom: 10, Charisma: 10 }, choices: {}, eq: { main: a.plain, mainM: a.flat }, equip: [a.plain, a.flat] }
        }
      };
    },
    ids
  );
  await p.goto(p.url().split('?')[0] + '?sheet=c_ui&edit=1');
  const box = p.locator('#sheet [data-crit="main"]');
  await box.waitFor({ state: 'attached' });
  await p.waitForTimeout(900);
  await box.scrollIntoViewIfNeeded();
  const auto = await box.getAttribute('placeholder');
  await box.click();
  const opened = await p.evaluate(() => !!document.querySelector('.modal:not([hidden]) input[type="search"], .picker:not([hidden])'));
  const put = async (v) => {
    await box.fill(v);
    await box.press('Tab');
    await p.waitForTimeout(150);
    return [await box.inputValue(), ((await p.textContent('#sheet')).match(/치명타 \d+ [^가-힣]{0,14}/) || [''])[0].trim()];
  };
  const ui = { auto, opened, 적기: await put('2d10 + 3'), 틀림: await put('많이') };
  await p.locator('.gmain.weapon').screenshot({ path: 'shots/' + (mobile ? 'm_' : 'd_') + 'crit.png' });
  ui.비움 = await put('');
  if (auto !== '3d8 (자동)' || opened || ui.적기[0] !== '2d10+3' || ui.틀림[0] !== '2d10+3' || ui.비움[0] !== '') bad.push('화면');
  console.log(JSON.stringify({ ids, got, inh, bad, ui }), 'errors', JSON.stringify(t.errors));
  await t.close();
  if (bad.length || t.errors.length) process.exit(1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
