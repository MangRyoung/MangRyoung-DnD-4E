/* 사냥 자료(js/wild.js · js/wild_ui.js · 12-29): 몬스터 고치기의 「사냥」 칸(그림 위의 부위 핀 · 파워 연결 · 반응 카드 · 분노) → 스탯 블록 → 토큰 속성 wild4e 와 「사냥 시작」 단추. node test/ui/wild.js [m] */
const H = require('./h');
(async () => {
  const mobile = process.argv[2] === 'm';
  const pw = [
    { k: 'm', n: '물기', act: '표준', use: '임의', t: '+13 vs AC; 2d8+6 피해' },
    { k: 'C', n: '꼬리 휩쓸기', act: '표준', use: '재충전 5 6', t: '근거리 폭발 2, 폭발 내 적; +11 vs Fort; 2d10+5 피해, 대상은 넘어진다' },
    { k: '', n: '짓밟기', act: '이동', use: '조우', t: '6칸 이동하며 지나간 적에게 +11 vs Ref; 2d8+6 피해' },
    { k: '', n: '두꺼운 비늘', act: '', use: '', t: '모든 저항 5' }
  ];
  const mon = (n, tier) => ({ n, lv: 8, tier, role: 'Brute', hp: '400', type: '거대 자연 야수', pw: JSON.parse(JSON.stringify(pw)) });
  const db = { dnd4e_mon: { big: mon('짱룡', 'Solo'), small: mon('들쥐', 'Standard') } };
  const t = await H.start(Object.assign({ db }, mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {}));
  const p = t.page, out = {}, shot = (n) => p.locator('.wild-sec').screenshot({ path: 'shots/' + (mobile ? 'm_' : 'd_') + 'wild_' + n + '.png' });
  const edit = async (name) => {
    await p.fill('#monQ', name);
    await p.click('#monList .mrow >> nth=0');
    await p.click('[data-mact="edit"]');
  };
  const set = (k, v) => p.fill('[data-mf="w.' + k + '"]', v);
  const data = (id) => p.evaluate((x) => { const d = D4EMon.tokenData(D4EMon.all().find((m) => m.n === x)); return { wild: d.props.wild4e ? JSON.parse(d.props.wild4e) : null, buttons: d.macros.filter((q) => /Lib:Wild/.test(q.command)).map((q) => q.label) }; }, id);
  await H.openMon(p, 'list');
  await edit('들쥐');
  out.closed = await p.$eval('.wild-sec', (e) => !e.open);
  await p.click('[data-mact="save"]');
  out.small = await data('들쥐');
  await edit('짱룡');
  await shot('empty');
  const act = (what) => p.click('[data-mact="wild-' + what + '"]');
  const note = (i) => p.$eval('[data-wpick="part.' + i + '"]', (e) => e.innerText.replace(/\s+/g, ' '));
  await act('guess');
  out.guess = [await note(0), await note(1), await note(2)];
  /* 다리(2)를 빼고 꼬리(1)를 고친다 */
  await p.click('[data-wpick="part.2"]');
  await act('xpart.2');
  await p.click('[data-wpick="part.1"]');
  await set('p.1.on', '폭발 3');
  await set('p.1.off', '폭발 1');
  await set('p.1.mat', '짱룡의 꼬리뼈');
  await set('p.1.rd', '3');
  await set('p.1.mv', '2');
  await act('eff.1.0.no');
  await act('z.1.s');
  out.note = await note(1);
  /* 핀을 끌면 자리가 바뀌고, 그림을 누르면 새 부위가 생긴다 */
  const drag = async (sel, dx, dy) => {
    await p.locator(sel).scrollIntoViewIfNeeded();
    const b = await p.locator(sel).boundingBox();
    await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await p.mouse.down();
    await p.mouse.move(b.x + b.width / 2 + dx, b.y + b.height / 2 + dy, { steps: 3 });
    await p.mouse.up();
  };
  const pinAt = () => p.$eval('[data-wpin="0"]', (e) => e.style.left + ' ' + e.style.top);
  out.pin = [await pinAt()];
  await drag('[data-wpin="0"]', 60, 20);
  out.pin.push(await pinAt());
  await p.locator('[data-wfig]').click({ position: { x: 150, y: 120 } });
  await set('p.2.n', '등껍질');
  await act('ck.2.');
  await set('p.2.cut', '화염 피해 뒤에 냉기 피해');
  await act('card');
  await act('tr.0.ts_r');
  await act('cpw.0.1');
  await act('card');
  await act('tr.1.leave');
  await act('tr.1.');
  await set('c.1.w', '작은 울음소리가 남');
  await set('c.1.n', '귀 기울이기');
  await act('st.1.2');
  await act('rage.4');
  await act('bpw.r.2');
  /* 12-30: 분출(누구에게 · 판정 · 추가 행동) · 태세 · 버티기 */
  await p.selectOption('[data-mf="w.r.who"]', 'in');
  await set('r.ck', '운동 20 / 곡예 22');
  await act('bact.r');
  await set('h.0.at', '60');
  await set('h.0.n', '깨어난 포식자');
  await act('dcut.1.stop');
  await act('shed.1');
  await p.click('.wild-stance:nth-child(1) summary');
  await set('h.0.fx', '효과: 피해 10 화염\n상시: 보정 피해+3');
  await set('hold', '3');
  await set('mats', '질긴 비늘, 큰 뼈');
  await set('reach', '3');
  await shot('filled');
  /* 파워 이름을 바꾸면 이어 둔 것도 따라 바뀐다 */
  await p.fill('[data-pi="1"] [data-mf="pw.n"]', '꼬리 후려치기');
  out.over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await p.click('[data-mact="save"]');
  await p.waitForTimeout(600);
  out.big = await data('짱룡');
  out.block = await p.$$eval('.mblock .mb-l', (L) => L.map((x) => x.textContent).filter((x) => /^(부위|반응|분노)/.test(x)));
  console.log(JSON.stringify(out, null, 1));
  console.log('errors', JSON.stringify(t.errors));
  await t.close();
})();
