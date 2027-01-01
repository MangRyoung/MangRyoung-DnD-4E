/* 패시브 효과(12-27): 편집 단추 없이 끌어 옮기기 · 눌러 고치기 · 메뉴 · 숨기기, 패시브의 「명중:」 줄이 무기 공격에만 얹히는지. node test/ui/pas.js [m] */
const H = require('./h');
const NET = 'f:ID_FMP_FEAT_963', FLAIL = 'f:ID_FMP_FEAT_3603', DEF = 'f:ID_FMP_FEAT_3143';
const doc = {
  name: '패시브 시험', level: 10, owner: '시험', ownerHash: '', team: '', priv: false, sum: {}, set: 'set_bidan', eq: { main: 'ID_FMP_WEAPON_65' }, equip: ['ID_FMP_WEAPON_65'],
  abilities: { Strength: 16, Constitution: 14, Dexterity: 11, Intelligence: 8, Wisdom: 15, Charisma: 10 },
  choices: {
    'ID_INTERNAL_LEVEL_1#0': ['ID_FMP_RACE_37'], 'ID_INTERNAL_LEVEL_1#1': ['ID_FMP_CLASS_3'], 'ID_INTERNAL_LEVEL_1#2': [FLAIL.slice(2)], 'ID_INTERNAL_LEVEL_1#3': ['ID_FMP_POWER_1008'],
    'ID_FMP_CLASS_3#0': ['ID_FMP_POWER_992', 'ID_FMP_POWER_2105'], 'ID_INTERNAL_LEVEL_2#0': [DEF.slice(2)], 'ID_INTERNAL_LEVEL_8#0': [NET.slice(2)]
  },
  fx: { ID_FMP_POWER_1008: '상태 감속', ['p:' + FLAIL]: '넘어뜨리기' },
  pg: { groups: [{ id: 'g1', n: '발동 패시브' }], at: { [FLAIL]: 'g1' }, go: ['g1', 'feat', 'feature', 'item', 'hb', 'cond'] }
};
const ok = (c, m) => { if (!c) throw new Error('✗ ' + m); };
(async () => {
  const mobile = process.argv[2] === 'm';
  const t = await H.start(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  const p = t.page, base = p.url(), tag = mobile ? 'm_' : 'd_';
  p.setDefaultTimeout(10000);
  await p.waitForFunction(() => D4EApp.db && D4EApp.db());
  await p.context().addInitScript((d) => { window.__FAKE_DB = window.__FAKE_DB || d; }, { dnd4e_char: { c_a: doc } });
  await p.goto(base + '?sheet=c_a&edit=1');
  await p.waitForSelector('#sheet .pas.mine [data-pasit]', { state: 'attached' });
  await p.waitForTimeout(900);
  const row = (k) => p.locator(`#sheet [data-pasit="${k}"]`);
  const grp = (k) => row(k).evaluate((e) => e.closest('[data-pasg]').dataset.pasg);
  const keys = (g) => p.$$eval(`#sheet [data-pasg="${g}"] [data-pasit]`, (x) => x.map((e) => e.dataset.pasit));
  const cdp = mobile && (await p.context().newCDPSession(p));
  const settle = () => p.waitForTimeout(160);
  const shot = (n) => p.screenshot({ path: 'shots/' + tag + n + '.png' });
  const mid = async (l) => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  /* 데스크톱은 줄 아무 데나, 모바일은 ⠿ 를 손가락으로 */
  const drag = async (from, to, name) => {
    await from.evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 300));
    const [x, y] = await mid(mobile ? from.locator('.pas-grip').first() : from.locator('.pas-n, .pasg-h b').first());
    const go = async (type, a, b) => mobile
      ? cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type], touchPoints: type === 'up' ? [] : [{ x: a, y: b }] })
      : p.mouse[type](a, b);
    if (!mobile) await p.mouse.move(x, y);
    await go('down', ...(mobile ? [x, y] : []));
    await go('move', x + 4, y + 12);
    const [tx, ty] = await mid(to);
    await go('move', tx, ty - 6);
    await go('move', tx, ty + (name === 'top' ? -6 : 6));
    if (name === 'bottom') await shot('pas_drag');
    await go('up', ...(mobile ? [tx, ty] : []));
    /* 손을 떼자마자 같은 자리를 다시 누르면 크롬이 두 번 두드리기로 본다 */
    await p.waitForTimeout(mobile ? 450 : 160);
  };
  ok(!(await p.$('#sheet [data-pasedit]')), '편집 단추가 남아 있다');
  /* 끌어서 다른 묶음으로 */
  await drag(row(NET), row(FLAIL), 'bottom');
  ok((await keys('g1')).join() === [FLAIL, NET].join(), '묶음 옮기기 ' + (await keys('g1')));
  ok(!(await p.$('#sheet .pas-in')), '끌고 나서 칸이 열렸다');
  ok(!(await p.$('.pas-ghost,.pas-src,.pas-dragging')), '끌던 흔적이 남았다');
  /* 구문을 눌러 고치기 → 다른 구문을 한 번만 눌러도 저장되고 그 칸이 열린다 */
  const press = (l) => (mobile ? l.tap() : l.click());
  await row(NET).scrollIntoViewIfNeeded();
  if (mobile) { await press(row(NET).locator('.pas-grip')); await p.locator('.pasmenu button', { hasText: '자동화 구문' }).tap(); }
  else { await row(NET).hover(); await press(row(NET).locator('.pas-add')); }
  await p.keyboard.type('명중: 상태 감속');
  ok(/무기 공격이 명중하면.*감속/.test(await p.textContent('#sheet .pas-live')), '치는 동안 풀이');
  await shot('pas_edit');
  await press(row(FLAIL).locator('.pas-fx'));
  await settle();
  ok((await p.inputValue('#sheet .pas-in')) === '넘어뜨리기', '한 번에 다른 칸 열기');
  ok(await p.evaluate(() => document.activeElement.matches('.pas-in')), '새 칸에 커서');
  ok(/명중하면.*감속/.test(await row(NET).locator('.pas-fx').textContent()), '구문 저장');
  /* Esc 는 되돌린다 */
  await p.keyboard.type('ㅋㅋ');
  await p.keyboard.press('Escape');
  await settle();
  ok(!(await p.$('#sheet .pas-in')) && /넘어짐/.test(await row(FLAIL).locator('.pas-fx').textContent()), 'Esc 되돌리기');
  /* 자주 쓰는 줄 · 조합기: 줄을 넣어도 펴진 채 */
  await press(row(FLAIL).locator('.pas-fx'));
  await p.selectOption('#sheet .pas-ed .pase-tpl', '상시: 보정 피해+1 근접');
  await settle();
  ok((await p.inputValue('#sheet .pas-in')) === '넘어뜨리기\n상시: 보정 피해+1 근접', '자주 쓰는 줄');
  await press(p.locator('#sheet .pas-ed [data-fxb-open]'));
  await p.selectOption('#sheet .fxb [data-fb="when"]', '명중');
  await p.selectOption('#sheet .fxb [data-fb="act"]', 'prone');
  await press(p.locator('#sheet .fxb [data-fxb-add]'));
  await settle();
  ok(/명중: 넘어뜨리기$/.test(await p.inputValue('#sheet .pas-in')) && (await p.inputValue('#sheet .fxb [data-fb="when"]')) === '명중', '조합기');
  /* 전투 우위(01-01): 조합기에서 고른 것과 상시 조건 */
  const adv = async (when, set, want) => {
    await p.selectOption('#sheet .fxb [data-fb="when"]', when);
    await p.selectOption('#sheet .fxb [data-fb="act"]', 'ca');
    await p.selectOption('#sheet .fxb [data-fb="' + set[0] + '"]', set[1]);
    await press(p.locator('#sheet .fxb [data-fxb-add]'));
    await settle();
    const last = (await p.inputValue('#sheet .pas-in')).split('\n').pop();
    ok(want.test(last) && (await p.evaluate((l) => !D4EFx.parse(l, false).errs.length, last)), '전투 우위 조합기 ' + last);
  };
  await adv('명중', ['caK', '아군에게'], /^명중: 전투우위 아군에게/);
  await adv('상시', ['caC', '대상혈흔'], /^상시: 전투우위 대상혈흔/);
  await p.fill('#sheet .pas-in', '넘어뜨리기');
  await press(p.locator('#sheet .pas-ed [data-pasdo="done"]'));
  await settle();
  /* 설명 글 */
  await press(row(DEF).locator('.pas-t'));
  await p.fill('#sheet .pas-in', '방어 셋 +1');
  await press(p.locator('#sheet details[data-sec=other]>summary .hint'));
  await settle();
  await p.evaluate(() => { document.querySelector('#sheet details[data-sec=other]').open = true; });
  ok((await row(DEF).locator('.pas-t').textContent()) === '방어 셋 +1', '설명 글');
  /* 새 묶음 자리에 놓기 → 이름 바로 치기, 숨기기 자리에 놓기 → 다시 꺼내기 */
  await drag(row(DEF), p.locator('[data-pasdrop=new]'));
  await p.keyboard.type('방어');
  await p.keyboard.press('Enter');
  await settle();
  const ng = await grp(DEF);
  ok(/^g/.test(ng) && (await p.textContent(`#sheet [data-pasg="${ng}"] .pasg-h b`)) === '방어', '새 묶음');
  await drag(row(DEF), p.locator('[data-pasdrop=hide]'));
  ok((await row(DEF).count()) === 0 && /숨긴 것 1/.test(await p.textContent('#sheet .pas-dock')), '숨기기');
  await press(p.locator('[data-pasdrop=hide]'));
  await press(p.locator('#sheet .pas-hid button'));
  await settle();
  /* 메뉴로 옮기기 · 원래 설명 · 묶음 끌기 · 묶음 없애기 */
  const menu = async (l, txt) => { await press(l); await press(p.locator('.pasmenu button', { hasText: txt }).first()); await settle(); };
  await menu(row(DEF).locator('.pas-grip'), '원래 설명으로');
  ok((await row(DEF).locator('.pas-t').textContent()) !== '방어 셋 +1', '원래 설명');
  const head = (g) => p.locator(`#sheet [data-pasg="${g}"]`);
  const order = () => p.$$eval('#sheet [data-pasg]', (x) => x.map((e) => e.dataset.pasg));
  const was = await order(), up = was[was.indexOf(ng) - 1];
  await drag(head(ng), head(up).locator('.pasg-h'), 'top');
  const now = await order();
  ok(now.indexOf(ng) === now.indexOf(up) - 1, '묶음 끌기 ' + was + ' → ' + now);
  await menu(head(ng).locator('.pasg-h .pas-grip'), '묶음 없애기');
  ok((await grp(DEF)) === 'feat', '묶음 없애기');
  await menu(row(NET).locator('.pas-grip'), '따로 단추');
  ok(await row(NET).locator('.pas-solo.on').count(), '따로 단추');
  /* 맵툴: 무기 공격에만, 이미 감속을 거는 파워에는 한 번만, 발동 단추에는 안 나감 */
  const pw = await p.evaluate(() => JSON.parse(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(D4EMt.pasteText()), (c) => c.charCodeAt(0)))).list[0].props.pw4e));
  const slow = (x) => (x.fx || []).filter((f) => f.st === 'Slowed').length;
  const by = Object.fromEntries(pw.map((x) => [x.n, x]));
  const out = pw.map((x) => x.n + ':' + slow(x)).join(' ');
  ok(slow(by['Cleave'] || by['베어넘기기'] || by['쪼개기'] || {}) === 1 || /:1/.test(out), '무기 공격에 감속 ' + out);
  ok(pw.every((x) => slow(x) <= 1), '감속 두 번 ' + out);
  ok(pw.filter((x) => slow(x)).every((x) => x.dt || x.dd || x.vs), '공격 아닌 것에 감속 ' + out);
  ok(!pw.some((x) => (x.pfx || []).some((q) => /Slowed/.test(JSON.stringify(q)))), '발동 단추에 감속');
  await p.locator('#sheet .pas').scrollIntoViewIfNeeded();
  await shot('pas_done');
  console.log('pas ok', out, 'errors', JSON.stringify(t.errors));
  await t.close();
  if (t.errors.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
