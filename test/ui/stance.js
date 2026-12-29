/* 태세 나누기 시험(12-30 망령 「태세 갯수는 자유롭게 쪼갤 수 있겠지?」): 수 고르기 · 막대 눌러 나누기 · 금 끌기 · 줄 다시 세우기 · 빼기, 카드의 「나오는 태세」가 따라가는지. node test/ui/stance.js [m] */
const H = require('./h');
const M = process.argv[2] === 'm';
const mon = { n: '큰짐승', lv: 8, tier: 'Solo', role: 'Brute', hp: '400', type: '거대 자연 야수', pw: [{ k: 'm', n: '물기', act: '표준', use: '임의', t: '+13 vs AC; 2d8+6 피해' }] };
(async () => {
  const t = await H.start(Object.assign({ db: { dnd4e_mon: { big: mon } } }, M ? { viewport: { width: 390, height: 844 }, touch: true } : {}));
  const p = t.page;
  const look = () =>
    p.evaluate(() => ({
      at: [...document.querySelectorAll('.wild-hpbar b')].map((x) => x.textContent).join(' '),
      cards: [...document.querySelectorAll('.wild-stance h6')].length,
      st: [...document.querySelectorAll('[data-mact^="wild-st."].on')].map((x) => x.textContent).join('+'),
      over: document.documentElement.scrollWidth - innerWidth
    }));
  const say = async (name) => console.log(name, JSON.stringify(await look()));
  const act = async (k) => {
    await p.click('[data-mact="wild-' + k + '"]');
  };
  await H.openMon(p, 'list');
  await p.fill('#monQ', mon.n);
  await p.click('#monList .mrow >> nth=0');
  await p.click('[data-mact="edit"]');
  await act('card');
  await p.fill('[data-mf="w.c.0.n"]', '되받아치기');
  await say('처음');
  await act('hn.5');
  await say('다섯으로');
  await act('st.0.3');
  await act('st.0.-3');
  await p.fill('[data-mf="w.h.1.n"]', '세 번째였던 것');
  await say('카드 3태세부터');
  await act('hsplit.0');
  await say('1태세를 나눔(카드 4부터)');
  await p.locator('[data-wcut="1"]').scrollIntoViewIfNeeded();
  const bar = await p.locator('.wild-hpbar').boundingBox();
  const cut = await p.locator('[data-wcut="1"]').boundingBox();
  await p.mouse.move(cut.x + 2, cut.y + 15);
  await p.mouse.down();
  await p.mouse.move(bar.x + bar.width * 0.7, cut.y + 15, { steps: 4 });
  await p.mouse.up();
  await say('3태세 금을 70 으로 끎');
  await p.fill('[data-mf="w.h.0.at"]', '50');
  await p.locator('[data-mf="w.h.0.at"]').blur();
  await say('2태세에 50 을 적음 → 다시 줄 세움');
  await p.locator('.wild-hpbar').screenshot({ path: 'shots/' + (M ? 'm' : 'd') + '_stance_bar.png' });
  await p.locator('.wild-hpbar').evaluate((x) => x.scrollIntoView({ block: 'center' }));
  await p.screenshot({ path: 'shots/' + (M ? 'm' : 'd') + '_stance.png' });
  await act('xh.0');
  await say('2태세를 뺌');
  await p.click('[data-mact="save"]');
  await p.waitForTimeout(400);
  const packed = await p.evaluate(() => { const d = D4EWild.pack(D4EMon.all()[0]); return [d.ph.map((x) => x.at + ' ' + x.n), d.cards.map((c) => c.st)]; });
  console.log('내보냄', JSON.stringify(packed), JSON.stringify(await p.$$eval('.mblock .mb-l', (L) => L.map((x) => x.textContent).filter((x) => /태세/.test(x)))));
  await p.click('[data-mact="edit"]');
  await act('hn.8');
  await say('여덟');
  await p.screenshot({ path: 'shots/' + (M ? 'm' : 'd') + '_stance8.png' });
  await act('hn.1');
  await say('하나(태세 없음)');
  console.log('errors', JSON.stringify(t.errors));
  await t.close();
})();
