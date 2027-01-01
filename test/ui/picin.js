/* 받은 그림 · 한 번에 따기(js/pic_in.js): 그림 탭의 「받은 그림」 줄 · 칸으로 끌어다 놓기 · 이름대로 한 번에 넣기 · 자르기 창의 「한 번에 쓰기」 · 몬스터 고치기의 받은 그림.
 * node test/ui/picin.js [m] [그림 폴더]. 옆 폴더에 웹툴 저장소(../oremas)가 있어야 한다 — 보관함과 자르기 창은 웹툴 것을 그대로 쓴다.
 * 그림 폴더(stand.png · stand2.png · port.png)를 주면 그 그림으로, 없으면 색칠한 본보기 그림으로 돈다. */
const H = require('./h');
const fs = require('fs');
(async () => {
  const mobile = process.argv[2] === 'm';
  const art = process.argv[mobile ? 3 : 2];
  const t = await H.start(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  const p = t.page;
  const tag = mobile ? '_m' : '';
  const b64 = (name) => (art ? fs.readFileSync(art + '/' + name).toString('base64') : '');
  await p.waitForFunction(() => D4EApp.db && D4EApp.db(), null, { timeout: 60000 });
  await p.addScriptTag({ url: '/oremas/js/inbox.js' });
  const seed = (list) =>
    p.evaluate(async (rows) => {
      const drawn = (color) =>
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
      const real = (data) => fetch('data:image/png;base64,' + data).then((r) => r.blob());
      for (const [title, color, data] of rows) await OM_INBOX.add({ kind: 'image', title, blob: data ? await real(data) : await drawn(color) });
    }, list);
  /* sel 을 주면 그 상자만 찍는다(긴 상자도 통째로) */
  const shot = async (name, sel) => {
    await p.waitForTimeout(300);
    const file = 'shots/picin_' + name + tag + '.png';
    if (sel) await p.locator(sel).first().screenshot({ path: file });
    else await p.screenshot({ path: file });
  };
  await p.evaluate(() => {
    document.getElementById('chName').value = '라우라';
    document.getElementById('chName').dispatchEvent(new Event('change', { bubbles: true }));
  });
  await seed([
    ['라우라_토큰', '#3a7', b64('port.png')],
    ['라우라_초상', '#a37', b64('port.png')],
    ['라우라_스탠딩', '#37a', b64('stand.png')],
    ['붙여넣기_1', '#a73', b64('stand2.png')]
  ]);
  await p.click('[data-btab="포트레이트"]');
  await p.waitForSelector('.picin .picin-card');
  await shot('strip', '#selects');
  const out = { 받은그림: await p.locator('.picin-card').count() };
  /* 받은 그림을 컷신 칸으로 끌어다 놓기 (터치 화면은 끌기가 없어 단추로) */
  if (mobile) await p.click('.picin-card:nth-child(4) [data-picput="cut"]');
  else {
    /* 끌 때는 그림과 칸이 한 화면에 있어야 한다 — 잠깐 화면을 길게 */
    await p.setViewportSize({ width: 1440, height: 2400 });
    await p.dragAndDrop('.picin-card:nth-child(4) img', 'div[data-imgpick="cut"]');
    await p.setViewportSize({ width: 1440, height: 900 });
  }
  await p.waitForFunction(() => D4EImg.get('cut') && document.querySelectorAll('.picin-card').length === 3, null, { timeout: 20000 });
  out.컷신 = true;
  await p.click('[data-picall]');
  await p.waitForFunction(() => D4EImg.get('tok') && D4EImg.get('face') && D4EImg.get('stand') && !document.querySelector('.picin-card'), null, { timeout: 20000 });
  out.알림 = await p.evaluate(() => (document.querySelector('.toast, #toast') || {}).textContent || '');
  await shot('filled', '#selects');
  /* 파일을 폼 1 칸에 끌어다 놓기 · 다른 칸 목록으로 폼 2 에 */
  out.폼칸 = [await p.locator('[data-formpick]').count()];
  await p.click('[data-formadd]');
  out.폼칸.push(await p.locator('[data-formpick]').count());
  await p.evaluate(async () => {
    const blob = await (await fetch(D4EImg.get('face'))).blob();
    const dt = new DataTransfer();
    dt.items.add(new File([blob], 'drop.webp', { type: blob.type }));
    document.querySelector('div[data-formpick="form1"]').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  });
  await p.waitForFunction(() => D4EImg.get('form1'));
  await seed([['라우라_분노', '#a73', b64('stand2.png')]]);
  await p.click('[data-btab="포트레이트"]');
  await p.selectOption('.picin-card [data-picmore]', 'form2');
  await p.waitForFunction(() => D4EImg.get('form2') && !document.querySelector('.picin-card'));
  out.폼 = [true, true];
  await shot('forms', '#selects');
  /* 자르기 창: 지금 스탠딩으로 시작해 「한 번에 쓰기」 → 세 칸이 바뀐다 */
  const before = await p.evaluate(() => ['tok', 'face', 'stand'].map((k) => D4EImg.get(k)));
  await p.click('[data-picset]');
  const frame = p.frameLocator('.omcut iframe');
  await frame.locator('#useSet').waitFor({ state: 'visible', timeout: 30000 });
  await frame.locator('#cutThumbs img, #cutThumbs canvas').first().waitFor({ timeout: 30000 });
  await p.waitForTimeout(1200);
  await shot('cutset');
  await frame.locator('#useSet').click();
  await p.waitForFunction((b) => ['tok', 'face', 'stand'].every((k, i) => D4EImg.get(k) && D4EImg.get(k) !== b[i]), before, { timeout: 30000 });
  /* 칸 빼기: 그림이 든 폼 칸이 통째로 사라진다 */
  await p.click('[data-formdrop="0"]');
  await p.waitForFunction(() => !D4EImg.get('form1'));
  out.폼칸.push(await p.locator('[data-formpick]').count());
  out.한번에따기 = true;
  await shot('done', '#selects');
  /* 몬스터 고치기: 받은 그림이 「이 몬스터에」 로 들어가고(자를 곳을 다시 묻지 않음), ✂ 자르기 단추가 있다 */
  await seed([['오우거', '#777', b64('port.png')]]);
  await H.openMon(p, 'list');
  await p.click('#monNew');
  await p.waitForSelector('.picin [data-picput="tok"]');
  await shot('mon', '.mform');
  await p.click('.picin [data-picput="tok"]');
  await p.waitForSelector('.mpic .mf-imgbox img');
  out.몬스터 = { 그림: true, 자르기단추: await p.locator('[data-mpic="cut"]').count(), 남은줄: await p.locator('.picin-card').count() };
  console.log(JSON.stringify(out));
  console.log('errors', JSON.stringify(t.errors));
  await t.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
