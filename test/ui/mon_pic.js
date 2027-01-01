/* 몬스터 그림(js/mon_pic.js): 토큰 모양(둥글게 · 네모 · 스탠디) · 스탠딩 · 조우 판 · 저장 · 맵툴 토큰 그림.
 * node test/ui/mon_pic.js [m] [투명한 전신 그림.png]. 그림을 안 주면 색칠한 본보기로 돈다. 액자 씌우기는 옆 폴더의 웹툴 저장소(../oremas)를 쓴다. */
const H = require('./h');
const fs = require('fs');
const assert = require('assert');
(async () => {
  const mobile = process.argv[2] === 'm';
  const art = process.argv[mobile ? 3 : 2];
  const t = await H.start(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  const p = t.page;
  const tag = mobile ? 'm_' : 'd_';
  /* 휴대폰에서는 조우 판 칸이 상자가 없어(display: contents) 화면째로 찍는다 */
  const shot = (name, sel) => (sel && !mobile ? p.locator(sel).first() : p).screenshot({ path: 'shots/' + tag + 'mpic_' + name + '.png', fullPage: mobile && !!sel });
  const drawn = await p.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 300;
    c.height = 600;
    const g = c.getContext('2d');
    g.fillStyle = '#a33';
    g.fillRect(80, 180, 140, 420);
    g.beginPath();
    g.arc(150, 110, 80, 0, 7);
    g.fill();
    return c.toDataURL('image/png').split(',')[1];
  });
  const file = art || '/tmp/mpic.png';
  if (!art) fs.writeFileSync(file, Buffer.from(drawn, 'base64'));
  const choose = async (sel) => {
    const wait = p.waitForEvent('filechooser');
    await p.click(sel);
    await (await wait).setFiles(file);
  };
  const corner = (m) =>
    p.evaluate(async (mon) => {
      const png = await D4EMonPic.tokenPng(mon);
      const bm = await createImageBitmap(new Blob([png.bytes], { type: 'image/png' }));
      const c = document.createElement('canvas');
      c.width = bm.width;
      c.height = bm.height;
      const g = c.getContext('2d');
      g.drawImage(bm, 0, 0);
      return [png.w, g.getImageData(Math.round(png.w * 0.05), Math.round(png.w * 0.05), 1, 1).data[3]];
    }, m);

  /* 고치기 화면: 네모로 넣기 */
  await H.openMon(p, 'list');
  await p.click('#monNew');
  await p.fill('[data-mf="n"]', '철갑 골렘');
  await choose('button[data-mpic="file"]');
  await p.waitForSelector('.crop-box');
  await p.click('[data-cropshape="square"]');
  await shot('crop_square');
  await p.click('[data-crop="ok"]');
  await p.waitForSelector('.mf-imgbox.sh-square img');
  assert.strictEqual(await p.inputValue('[data-mf="n"]'), '철갑 골렘', '적던 글이 남아야 한다');
  /* 둥글게 ↔ 네모는 바로 */
  await p.click('.mpic [data-mpic="shape.round"]');
  await p.waitForSelector('.mf-imgbox.sh-round img');
  await p.click('.mpic [data-mpic="shape.square"]');
  await p.waitForSelector('.mf-imgbox.sh-square img');
  /* 스탠디: 처음이면 맞추기 창이 열리고, 넣은 뒤에도 네모 그림은 남는다 */
  await p.click('.mpic [data-mpic="shape.standee"]');
  await p.waitForSelector('.crop-stage.sh-standee');
  await shot('crop_standee');
  await p.click('[data-crop="ok"]');
  await p.waitForSelector('.mf-imgbox.sh-standee img');
  await choose('.mpic-fullbox');
  await p.waitForSelector('.mpic-fullbox img');
  await shot('form');
  await p.click('[data-mact="save"]');
  await p.waitForSelector('#monView .mblock .mb-img.sh-standee');
  const saved = await p.evaluate(() => Object.values(window.__FAKE_DB.dnd4e_mon)[0]);
  const keys = ['img', 'imgSd', 'imgFull', 'imgShape'];
  console.log('크기', keys.map((k) => k + ' ' + (saved[k] || '').length).join(' · '));
  assert(keys.every((k) => saved[k]) && !Object.keys(saved).some((k) => k[0] === '_'));

  /* 맵툴 토큰: 네모는 모서리까지 차고, 둥근 것 · 스탠디는 비어 있다. 스탠딩은 제 자리에 */
  const at = { square: await corner({ ...saved, imgShape: 'square' }), round: await corner({ ...saved, imgShape: 'round' }), standee: await corner(saved) };
  console.log('모서리', JSON.stringify(at));
  assert(at.square[1] === 255 && at.round[1] === 0 && at.standee[1] === 0);
  assert((await corner({ n: '가', role: 'Brute', imgShape: 'square' }))[1] === 255, '그림 없는 네모');
  const xml = await p.evaluate(async (m) => {
    const part = await D4EMon.tokenPart(m, m.n, { x: 0, y: 0, z: 1, size: 1 });
    return [part.xml.includes('<charsheetImage>\n<id>' + part.full.hash + '</id>'), JSON.parse(D4EMon.tokenData(m).props.D4E)];
  }, saved);
  assert(xml[0] && xml[1].imgShape === 'standee' && !xml[1].imgSd && !xml[1].imgFull);

  /* 조우 판: 세 모양 · 모두 이 모양으로 · 저장 */
  await p.click('[data-mview="enc"]');
  await p.click('#encNew');
  await p.fill('#encQ', '철갑 골렘');
  await p.click('#encPick .mrow >> nth=0');
  await p.fill('#encQ', '');
  await p.click('#encPick .mrow >> nth=3');
  await p.click('#encPick .mrow >> nth=6');
  await p.waitForSelector('.etok.sh-standee');
  await p.click('.etok >> nth=1');
  await choose('.encsel button[data-mpic="file"]');
  await p.waitForSelector('.crop-box');
  await p.click('[data-cropshape="square"]');
  await p.click('[data-crop="ok"]');
  await p.waitForSelector('.etok.sh-square');
  await p.click('.etok >> nth=2');
  await choose('.encsel button[data-mpic="file"]');
  await p.waitForSelector('.crop-box');
  await p.click('[data-cropshape="round"]');
  await p.click('[data-crop="ok"]');
  await p.waitForSelector('.etok.sh-round');
  await p.evaluate(() => window.scrollTo(0, 0));
  await shot('enc', '.encmain');
  await p.click('.encsel [data-mpic="shape.square"]');
  await p.click('.encsel [data-mpic="all"]');
  assert.strictEqual(await p.locator('.etok.sh-square').count(), 3);
  await p.click('#encSave');
  await p.waitForFunction(() => /저장했어요/.test(document.getElementById('encMsg').textContent));
  const enc = await p.evaluate(() => Object.values(window.__FAKE_DB.dnd4e_enc)[0]);
  assert(enc.mons.every((m) => m.imgShape === 'square') && enc.mons[0].imgSd, '스탠디 그림은 모양을 바꿔도 남는다');

  /* 예전 몬스터(모양 칸 없음)는 둥글게 그대로 */
  assert.strictEqual(await p.evaluate((img) => D4EMonPic.shapeOf({ img }), saved.img), 'round');

  /* 액자 씌우기 → 웹툴의 포트레이트 따기 */
  if (fs.existsSync(H.ROOT + '/../oremas/cutter/index.html')) {
    await p.click('.encsel [data-mpic="refit"]');
    await p.click('[data-cropshape="standee"]');
    await p.click('[data-crop="frame"]');
    const frame = p.frameLocator('.omcut iframe');
    await frame.locator('#cutThumbs img, #cutThumbs canvas').first().waitFor({ timeout: 30000 });
    await p.waitForTimeout(1200);
    await shot('frame');
    await frame.locator('#useOne').click();
    await p.waitForSelector('.etok.sh-standee');
    await p.evaluate(() => window.scrollTo(0, 0));
    await shot('enc_frame', '.encmain');
  }
  const wide = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert(wide <= 0, '옆으로 넘침 ' + wide);
  console.log('errors', JSON.stringify(t.errors));
  await t.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
