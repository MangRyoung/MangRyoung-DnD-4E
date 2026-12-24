/* 받은 그림 · 한 번에 따기(js/pic_in.js): 그림 탭의 「받은 그림」 줄 · 이름대로 한 번에 넣기 · 자르기 창의 「한 번에 쓰기」 · 몬스터 고치기의 받은 그림.
 * node test/ui/picin.js [m]. 옆 폴더에 웹툴 저장소(../oremas)가 있어야 한다 — 보관함과 자르기 창은 웹툴 것을 그대로 쓴다. */
const H = require('./h');
(async () => {
  const mobile = process.argv[2] === 'm';
  const t = await H.start(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  const p = t.page;
  const tag = mobile ? '_m' : '';
  await p.waitForFunction(() => D4EApp.db && D4EApp.db(), null, { timeout: 60000 });
  await p.addScriptTag({ url: '/oremas/js/inbox.js' });
  const seed = (names) =>
    p.evaluate(async (list) => {
      const pic = (color) =>
        new Promise((ok) => {
          const c = document.createElement('canvas');
          c.width = 96;
          c.height = 128;
          const g = c.getContext('2d');
          g.fillStyle = color;
          g.beginPath();
          g.arc(48, 44, 30, 0, 7);
          g.fill();
          g.fillRect(28, 70, 40, 58);
          c.toBlob(ok, 'image/png');
        });
      for (const [title, color] of list) await OM_INBOX.add({ kind: 'image', title, blob: await pic(color) });
    }, names);
  await seed([['엘프_토큰', '#3a7'], ['엘프_초상', '#a37'], ['엘프_스탠딩', '#37a'], ['붙여넣기_1', '#a73']]);
  await p.click('[data-btab^="토큰"]');
  await p.waitForSelector('.picin .picin-card');
  await p.locator('.picin').scrollIntoViewIfNeeded();
  await p.screenshot({ path: 'shots/picin_strip' + tag + '.png' });
  const out = { 받은그림: await p.locator('.picin-card').count() };
  await p.click('[data-picall]');
  await p.waitForFunction(() => D4EImg.get('tok') && D4EImg.get('face') && D4EImg.get('stand'), null, { timeout: 20000 });
  await p.waitForFunction(() => document.querySelectorAll('.picin-card').length === 1);
  out.한번에넣은뒤 = await p.evaluate(async () => ({ 남은것: (await OM_INBOX.list('image')).map((x) => x.title), 컷신: !!D4EImg.get('cut') }));
  await p.click('.picin-card [data-picput="form1"]');
  await p.waitForFunction(() => D4EImg.get('form1') && !document.querySelector('.picin-card'));
  out.폼1 = true;
  /* 자르기 창: 지금 스탠딩으로 시작해 「한 번에 쓰기」 → 세 칸이 바뀐다 */
  const before = await p.evaluate(() => ['tok', 'face', 'stand'].map((k) => D4EImg.get(k)));
  await p.click('[data-picset]');
  const frame = p.frameLocator('.omcut iframe');
  await frame.locator('#useSet').waitFor({ state: 'visible', timeout: 30000 });
  await frame.locator('#cutThumbs img, #cutThumbs canvas').first().waitFor({ timeout: 30000 });
  await p.waitForTimeout(800);
  await p.screenshot({ path: 'shots/picin_cutset' + tag + '.png' });
  await frame.locator('#useSet').click();
  await p.waitForFunction((b) => ['tok', 'face', 'stand'].every((k, i) => D4EImg.get(k) && D4EImg.get(k) !== b[i]), before, { timeout: 30000 });
  out.한번에따기 = true;
  await p.locator('[data-picset]').scrollIntoViewIfNeeded();
  await p.screenshot({ path: 'shots/picin_done' + tag + '.png' });
  /* 몬스터 고치기: 받은 그림이 「이 몬스터에」 로 들어가고(자를 곳을 다시 묻지 않음), ✂ 자르기 단추가 있다 */
  await seed([['오우거', '#777']]);
  await H.openMon(p, 'list');
  await p.click('#monNew');
  await p.click('.picin [data-picput="img"]');
  await p.waitForSelector('#monImgBox img');
  out.몬스터 = { 그림: true, 자르기단추: await p.locator('[data-mact="imgcut"]').count(), 남은줄: await p.locator('.picin-card').count() };
  await p.locator('#monImgBox').scrollIntoViewIfNeeded();
  await p.screenshot({ path: 'shots/picin_mon' + tag + '.png' });
  console.log(JSON.stringify(out));
  console.log('errors', JSON.stringify(t.errors));
  await t.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
