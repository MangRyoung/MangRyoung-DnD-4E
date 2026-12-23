/* 홈브류(운명) 고치기 칸: 구문 칸의 「추천 넣기」 · 「단추로 조합」 과 항목 자체의 구문 저장. node test/ui/hxfx.js [m] */
const H = require('./h');
(async () => {
  const mobile = process.argv[2] === 'm';
  const t = await H.start(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  const p = t.page;
  await p.waitForFunction(() => D4EApp.db && D4EApp.db(), null, { timeout: 60000 });
  await p.click('[data-btab="홈브류"]');
  await p.click('[data-hxgo="new"]');
  await p.fill('.hxform [data-hx=n]', '시험 운명');
  await p.fill('.hxform [data-hx=text]', '당신은 AC에 +1 보너스를 받습니다.');
  await p.click('.hxform [data-hxsug="main"]');
  const out = { 예시: await p.evaluate(() => D4EFx.parse('부여 사슬 연장 모드 자신 조우', false).errs) };
  out.추천 = await p.inputValue('.hxform [data-hx=fx]');
  out.알림 = await p.textContent('.hxform [data-hxsugmsg]');
  await p.click('.hxform [data-hxoadd]');
  await p.fill('.hxo-row [data-ho=n]', '첫째');
  await p.click('.hxo-row [data-fxb-open]');
  out.조합기 = await p.$$eval('.hxo-row .fxb', (a) => a.length);
  await p.evaluate(() => document.querySelector('.hxform').scrollIntoView());
  await p.screenshot({ path: 'shots/' + (mobile ? 'm_' : 'd_') + 'hxfx.png' });
  const add = await p.$('.hxo-row .fxb [data-fxb-add]');
  if (add && (await add.isEnabled())) await add.click();
  out.조합줄 = await p.inputValue('.hxo-row [data-ho=fx]');
  await p.click('.hxform [data-hxsave]');
  out.저장 = await p.evaluate(() => {
    const c = Object.values(D4EApp.storage.chars())[0];
    return Object.keys(c.fx || {}).filter((k) => k.indexOf('p:h:') === 0).map((k) => k.split(':').length + '=' + c.fx[k]);
  });
  console.log(JSON.stringify(out), 'errors', t.errors);
  await t.close();
  if (!out.조합기 || !out.저장.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
