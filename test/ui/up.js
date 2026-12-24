/* 업로더 탭 · 포트레이트 탭 이름 · 시트 머리 그림 창(12-25): node test/ui/up.js [m] [그림 폴더]
 * 옆 폴더에 웹툴 저장소(../oremas)가 있어야 한다 — 업로더 장과 자르기 창은 웹툴 것을 그대로 쓴다. */
const H = require('./h');
(async () => {
  const mobile = process.argv[2] === 'm';
  const art = process.argv[mobile ? 3 : 2];
  const t = await H.start(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  const p = t.page;
  const tag = mobile ? '_m' : '';
  const shot = (name) => p.screenshot({ path: __dirname + '/shots/up_' + name + tag + '.png' });
  const out = {};
  await p.waitForFunction(() => D4EApp.db && D4EApp.db(), null, { timeout: 60000 });
  await p.evaluate(() => document.querySelector('#selects').closest('details').setAttribute('open', ''));
  await p.waitForSelector('.btabs button');
  /* 고르기 탭 줄: 「포트레이트」 가 있고 줄이 하나다 */
  out.탭 = await p.evaluate(() => {
    const bs = [...document.querySelectorAll('.btabs button')];
    const bar = document.querySelector('.btabs');
    return { 이름: bs.map((b) => b.getAttribute('data-btab')), 줄: new Set(bs.map((b) => b.offsetTop)).size, 넘침: bar.scrollWidth - bar.clientWidth };
  });
  /* 시트 머리 그림을 누르면 생 파일 창이 아니라 그림 넣기 창 */
  let chooser = false;
  p.on('filechooser', () => (chooser = true));
  await p.click('#sheet [data-port]');
  await p.waitForSelector('.picmenu');
  out.그림창 = { 단추: await p.locator('.picmenu [data-picdo]').allTextContents(), 파일창: chooser };
  await shot('menu');
  await p.click('.picmenu [data-picdo="tab"]');
  await p.waitForSelector('.btabs button.on[data-btab="포트레이트"]');
  out.탭열림 = (await p.locator('[data-picset]').count()) === 1;
  await shot('tab');
  await p.click('#sheet [data-port]');
  await p.click('.picmenu [data-picdo="cut"]');
  const cut = p.frameLocator('.omcut iframe');
  await cut.locator('#useOne').waitFor({ state: 'visible', timeout: 30000 });
  if (art) {
    await cut.locator('#cutFile').setInputFiles(art + '/stand.png');
    await p.waitForTimeout(1000);
    await cut.locator('#useOne').click();
    await p.waitForSelector('#sheet [data-port] img');
    out.잘라넣기 = true;
  } else await cut.locator('#useX').click();
  /* 업로더 탭 */
  await p.click('.tabs [data-tab="up"]');
  const up = p.frameLocator('#upFrame');
  await up.locator('#upTabs button').first().waitFor({ timeout: 30000 });
  out.업로더 = await up.locator('#upTabs button').allTextContents();
  await p.waitForTimeout(600);
  await shot('cut');
  await up.locator('[data-uptab="upBgm"]').click();
  await up.locator('#upUrl').waitFor();
  await p.waitForTimeout(2500);
  out.도우미 = await up.locator('#upHelp').textContent();
  await shot('bgm');
  console.log(JSON.stringify(out));
  console.log('errors', JSON.stringify(t.errors.filter((e) => !/localhost:5078|ERR_FAILED|Failed to load resource/.test(e))));
  await t.close();
})();
