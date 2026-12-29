/* 캠페인 폴더의 볼 사람 · 몬스터의 캠페인: 고르기 · 새 폴더 · 새 몬스터가 들어갈 자리 · 거르개 · 폴더 지우기 · 로그인 안내
 * 막는 것은 DB 라(웹툴 supabase/patch_2026-12-30_4판조우권한.sql) 여기서는 고르는 칸과 저장되는 값만 본다 */
const H = require('./h');
(async () => {
  const mobile = process.argv[2] === 'm';
  const enc = (name, fold) => ({ name, fold, plv: 1, pn: 4, cell: 50, ox: 0, oy: 0, w: 1000, h: 700, mons: [], toks: [], note: '', hasMap: false, at: 1 });
  const db = {
    dnd4e_cfg: { gm: { hashes: ['aaa', 'bbb', 'ccc'], names: ['가람', '나래', '다온'] } },
    dnd4e_encfold: { A: { n: '숲 캠페인', p: '', see: ['aaa'] }, A1: { n: '1막', p: 'A' }, S: { n: '예시', p: '', see: ['*'] } },
    dnd4e_enc: { a: enc('숲의 싸움', 'A1'), s: enc('예시 싸움', 'S'), o: enc('밖의 싸움', '') },
    dnd4e_mon: { m1: { n: '숲 늑대', lv: 1, role: 'Brute', tier: 'Standard', pw: [], fold: 'A' }, m2: { n: '밖 늑대', lv: 1, role: 'Brute', tier: 'Standard', pw: [], fold: '' } },
  };
  const t = await H.start(Object.assign({ db }, mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {}));
  const p = t.page, out = {}, shot = (n) => p.screenshot({ path: 'shots/' + (mobile ? 'm_' : 'd_') + 'see_' + n + '.png' });
  const doc = (k, id) => p.evaluate(([k, id]) => window.__FAKE_DB[k][id], [k, id]);
  /* 서명한 GM 「가람」으로 */
  await p.evaluate(() => { const me = D4EApp.me(); me.name = '가람'; me.hash = 'aaa'; me.gm = true; });
  await H.openMon(p, 'enc');
  out.cards = await p.$$eval('.encfold', (L) => L.map((x) => x.querySelector('b').textContent + ' / ' + x.querySelector('.encfold-see').textContent));
  await p.click('[data-fsees=A]');
  await shot('pick');
  out.meFixed = await p.$eval('[data-fsee=aaa]', (x) => x.checked && x.disabled);
  await p.check('[data-fsee=bbb]');
  out.sets = await p.$$eval('[data-fset] option', (L) => L.map((x) => x.textContent));
  await p.selectOption('[data-fset]', 'set_amazon');
  await shot('set');
  await p.click('[data-fok]');
  await p.waitForSelector('.encfold-see:has-text("나래")');
  out.see = await p.evaluate(() => { const f = window.__FAKE_DB.dnd4e_encfold.A; return [f.see, f.set]; });
  await p.click('[data-fgo=A] b');
  await p.click('[data-fgo=A1] b');
  out.subHasNoSee = !(await p.$('[data-fsees]'));
  await p.click('[data-mview=list]');
  await p.click('#monNew');
  out.newMonAt = await p.$eval('[data-mf=fold]', (x) => x.selectedOptions[0].textContent);
  await p.fill('[data-mf=n]', '새 늑대');
  await shot('mon');
  await p.click('[data-mact=save]');
  await p.waitForSelector('.mrow:has-text("새 늑대")');
  out.savedFold = await p.evaluate(() => Object.values(window.__FAKE_DB.dnd4e_mon).find((m) => m.n === '새 늑대').fold);
  await p.click('[data-ms-open]');
  await p.click('[data-ms="@f:A"]');
  out.campFilter = await p.$$eval('.mrow b', (L) => L.map((x) => x.textContent));
  await shot('filter');
  await p.click('[data-ms="@f:A"]');
  await p.click('[data-mview=enc]');
  await p.click('.encfold-path [data-fgo=""]');
  await p.click('[data-fdel=A]');
  await shot('del');
  await p.click('[data-fok]');
  await p.waitForFunction(() => !window.__FAKE_DB.dnd4e_encfold.A);
  out.afterDel = { mon: (await doc('dnd4e_mon', 'm1')).fold, sub: (await doc('dnd4e_encfold', 'A1')).p, enc: (await doc('dnd4e_enc', 'a')).fold };
  /* 로그인하지 않은 GM: 까닭과 로그인 단추 */
  out.login = await p.evaluate(() => {
    const kept = window.OM_DC, el = document.createElement('div');
    window.OM_DC = { token: () => '', strip: (x) => (x.textContent = '로그인 단추') };
    D4EEncSee.askLogin(el);
    window.OM_DC = kept;
    return el.textContent;
  });
  out.overflow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  console.log(JSON.stringify(out, null, 1)); console.log('errors', t.errors);
  await t.close();
})().catch((e) => { console.error(e); process.exit(1); });
