/* 고른 클래스 빌드에 딸린 줄(01-02 망령 「저거 아마 고른 클래스 빌드에 따른 자동 보정이 현재 전체적으로 안되고 있는듯」):
 * 응보의 견책 → 「광휘로 감싸이는도다」 의 광휘 피해 5 가 5+지능이 되는지, 지옥 계약 → 피해 굴림에 지능이 붙는지, 저주의 서약 → 폭발 크기,
 * 다른 빌드면 그대로인지를 카드 · 맵툴 글 · 추천 줄에서. node test/ui/rider.js [m] */
const H = require('./h');
const ECHO = 'ID_FMP_POWER_2905',
  HELL = 'ID_FMP_POWER_1345',
  PAIN = 'ID_FMP_POWER_7213',
  RETRIBUTION = 'ID_FMP_CLASS_FEATURE_1498',
  PURSUIT = 'ID_FMP_CLASS_FEATURE_1497',
  INFERNAL = 'ID_FMP_CLASS_FEATURE_773',
  MALEDICTION = 'ID_FMP_CLASS_FEATURE_1717',
  FULLBLADE = 'ID_FMP_WEAPON_63';
const SHEET = (name, builds) => ({
  name, level: 11, sum: {}, set: '',
  abilities: { Strength: 12, Constitution: 16, Dexterity: 14, Intelligence: 20, Wisdom: 18, Charisma: 10 },
  choices: {}, eq: { main: FULLBLADE }, equip: [ECHO, HELL, PAIN, FULLBLADE].concat(builds)
});
(async () => {
  const mobile = process.argv[2] === 'm';
  const t = await H.start(
    Object.assign(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {}, { db: { dnd4e_char: { c_ui: SHEET('빌드 시험', [RETRIBUTION, INFERNAL, MALEDICTION]) } } })
  );
  const p = t.page;
  await p.waitForFunction(() => window.D4EApp && D4EApp.db && D4EApp.db(), null, { timeout: 60000 });
  /* 번역 묶음은 룰 데이터 뒤에 따로 온다 — 온 뒤에 잰다 */
  await p.waitForFunction(async () => (await D4EApp.mtDataOf('c_ui')).powers.some((w) => w.args.pname === '복수의 메아리'), null, { timeout: 60000, polling: 300 });
  const mt = (builds, id) =>
    p.evaluate(
      async (a) => {
        window.__FAKE_DB.dnd4e_char['c_mt' + a.k] = a.sheet;
        const d = await D4EApp.mtDataOf('c_mt' + a.k),
          of = (re) => d.powers.map((w) => w.args).find((w) => re.test(w.pname)) || {},
          echo = of(/복수의 메아리/),
          hell = of(/지옥불 저주/),
          pain = of(/고통의 말/);
        return {
          광휘: (/(\d+) (?:광휘|radiant)|광휘 피해 (\d+)/.exec(echo.Description) || []).filter(Boolean)[1],
          줄: /견책/.test(echo.Special || ''),
          지옥: +hell.ADM,
          폭발: (/(?:폭발|burst) (\d+)/i.exec(pain.range || '') || [])[1]
        };
      },
      { sheet: SHEET('맵툴', builds), k: id }
    );
  const got = { 응보: await mt([RETRIBUTION, INFERNAL, MALEDICTION], 1), 추격: await mt([PURSUIT], 2), 없음: await mt([], 3) };
  const bad = [];
  if (got.응보.광휘 !== '10' || !got.응보.줄 || got.추격.광휘 !== '5' || got.없음.광휘 !== '5' || got.없음.줄) bad.push('광휘');
  if (got.응보.지옥 !== got.없음.지옥 + 5) bad.push('지옥 계약');
  if (got.응보.폭발 !== '2' || got.없음.폭발 !== '1') bad.push('폭발');
  /* 화면: 카드의 바뀐 수와 빌드 줄, 자동화 탭의 추천 */
  await p.goto(p.url().split('?')[0] + '?sheet=c_ui&edit=1');
  const card = p.locator('#sheet details.pc[data-pc="' + ECHO + '"]');
  await card.waitFor({ state: 'attached' });
  await p.waitForTimeout(900);
  await card.locator('summary').click();
  const ui = {
    수: await card.locator('.rdn').first().innerText(),
    까닭: await card.locator('.rdn').first().getAttribute('title'),
    줄: (await card.locator('.pr.rdr').innerText()).replace(/\s+/g, ' '),
    내것: await card.locator('.pr.rdr.on').count()
  };
  await card.screenshot({ path: 'shots/' + (mobile ? 'm_' : 'd_') + 'rider.png' });
  if (ui.수 !== '10' || !/지능/.test(ui.까닭) || !/10\(5 \+ 지능 수정치\)/.test(ui.줄) || ui.내것 !== 1) bad.push('카드');
  await p.evaluate(() => {
    const b = document.querySelector('[data-btab="자동화"]');
    if (b) b.click();
  });
  await p.waitForTimeout(400);
  ui.추천 = await p.evaluate(() => (document.body.textContent.match(/영역 [^|]*\| 폭발 1 \| 적 \| 따라감 \| 끝: 피해 5\+지능 광휘/) || [''])[0]);
  if (!ui.추천) bad.push('추천');
  console.log(JSON.stringify({ got, ui, bad }), 'errors', JSON.stringify(t.errors));
  await t.close();
  if (bad.length || t.errors.length) process.exit(1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
