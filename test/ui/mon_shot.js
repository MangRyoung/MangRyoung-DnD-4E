/* 몬스터 스탯 PNG(js/mon_shot.js): 보는 화면 한 마리 · 고르는 칸 · 조우 판 한 마리와 모두.
 * node test/ui/mon_shot.js [m] [전신 그림]. html2canvas 1.4.1 을 /tmp/h2c 에 깔아 두어야 한다(npm i html2canvas@1.4.1). 받은 그림은 shots/ 에 남는다. */
const H = require('./h');
const fs = require('fs');
const assert = require('assert');
(async () => {
  const mobile = process.argv[2] === 'm';
  const art = process.argv[mobile ? 3 : 2];
  const t = await H.start(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  const p = t.page;
  const tag = 'shots/' + (mobile ? 'm_' : 'd_') + 'mshot_';
  await p.route('**/html2canvas.min.js', (r) =>
    r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync('/tmp/h2c/node_modules/html2canvas/dist/html2canvas.min.js', 'utf8') })
  );
  const ready = () => p.waitForSelector('.mshot-back:not(.busy) .mshot-view img');
  const size = () => p.$eval('.mshot-view img', async (im) => (await im.decode(), [im.naturalWidth, im.naturalHeight]));
  const save = async (name) => {
    const wait = p.waitForEvent('download');
    await p.click('[data-mshot="save"]');
    const d = await wait;
    await d.saveAs(tag + name + '.png');
    return d.suggestedFilename();
  };
  await H.openMon(p, 'list');
  await p.click('#monList .mrow >> nth=3');
  await p.click('[data-mact="shot"]');
  await ready();
  const plain = await size();
  await p.screenshot({ path: tag + 'dialog.png' });
  console.log('한 마리', plain, await save('one'));
  await p.click('[data-mshotset="fx"]');
  await ready();
  const less = await size();
  assert(plain[0] === 1280 && less[1] <= plain[1], '자동화 줄을 빼면 짧아진다');
  await p.click('[data-mshotset="fx"]');
  await ready();
  await p.click('[data-mshot="close"]');
  assert.strictEqual(await p.locator('.mshot, .mshot-back').count(), 0);

  /* 스탠딩이 있는 아주 긴 몬스터는 두 단 */
  const full = art ? 'data:image/webp;base64,' + fs.readFileSync(art).toString('base64') : '';
  await p.evaluate((img) => {
    const pw = [];
    for (let i = 0; i < 16; i++) pw.push({ n: '시험 파워 ' + i, act: '표준', use: '무제한', t: '긴 글 '.repeat(50) });
    D4EMonShot.open([{ n: '철갑 골렘', lv: 9, role: 'Brute', tier: 'Solo', hp: 400, ac: 21, pw, imgFull: img, img, note: '메모' }], '철갑 골렘');
  }, full);
  await ready();
  const long = await size();
  await save('long');
  console.log('긴 것', long);
  assert(long[0] >= 2560);
  await p.keyboard.press('Escape');

  await p.click('[data-mview="enc"]');
  await p.click('#encNew');
  for (const i of [0, 3, 6]) await p.click('#encPick .mrow >> nth=' + i);
  await p.click('.etok >> nth=1');
  await p.click('[data-tshot]');
  await ready();
  console.log('조우 하나', await size());
  await p.click('[data-mshot="close"]');
  await p.click('.encmenu:has(#encShotAll) > summary');
  await p.click('#encShotAll');
  await ready();
  const all = await size();
  console.log('조우 모두', all, await save('all'));
  assert(all[0] > 2500);
  const wide = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert(wide <= 0, '옆으로 넘침 ' + wide);
  console.log('errors', JSON.stringify(t.errors));
  await t.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
