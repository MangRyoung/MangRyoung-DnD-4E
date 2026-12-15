/* 조우 판: 옆 칸 배치 · 끌어 올리기 · 자판 · 그림 · 메모 · 저장(작은 그림) · 목록 카드 · 복사 */
const H = require('./h');
(async () => {
  const mobile = process.argv[2] === 'm';
  const t = await H.start(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  const p = t.page, tag = mobile ? 'm_' : 'd_', out = {};
  await H.openMon(p, 'enc');
  await p.click('#encNew');
  await p.click('#encPick .mrow >> nth=0');
  await p.click('#encPick .mrow >> nth=3');
  out.toks = await p.$$eval('.etok', (e) => e.length);
  if (!mobile) {
    const row = await p.$('#encPick .mrow >> nth=6'), rb = await row.boundingBox(), bb = await (await p.$('.encboardwrap')).boundingBox();
    await p.mouse.move(rb.x + 40, rb.y + 8); await p.mouse.down(); await p.mouse.move(rb.x + 80, rb.y + 30, { steps: 3 });
    out.ghost = await p.$$eval('.encghost', (g) => g.length);
    await p.mouse.move(bb.x + 420, bb.y + 300, { steps: 6 }); await p.mouse.up();
    out.afterDrag = await p.evaluate(() => { const e = [...document.querySelectorAll('.etok')].pop(); return { n: document.querySelectorAll('.etok').length, left: e.style.left, top: e.style.top, sideBySide: document.querySelector('.encmain').getBoundingClientRect().left > 300 }; });
    await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowDown');
    out.moved = await p.$eval('.etok.on', (e) => [e.style.left, e.style.top]);
    await p.keyboard.press('+');
    out.plus = await p.$$eval('.etok', (e) => e.length);
    await p.keyboard.press('Delete');
    out.del = await p.$$eval('.etok', (e) => e.length);
  }
  await p.click('.etok >> nth=0');
  await p.fill('#encNote', '둘째 라운드에 증원');
  await p.fill('#encName', '시험 조우');
  out.xp = await p.$eval('#encXp', (e) => e.innerText.replace(/\n/g, ' '));
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.screenshot({ path: 'shots/' + tag + 'enc_top.png' });
  await p.screenshot({ path: 'shots/' + tag + 'enc_full.png', fullPage: true });
  await p.click('#encSave');
  await p.waitForFunction(() => /저장했어요/.test(document.getElementById('encMsg').textContent));
  out.saved = await p.evaluate(() => { const d = Object.values(window.__FAKE_DB.dnd4e_enc)[0]; return { note: d.note, th: (d.th || '').slice(0, 23), thLen: (d.th || '').length, toks: d.toks.length }; });
  await p.click('.encmenu:has(#encDup) > summary');
  await p.click('#encDup');
  out.dupName = await p.inputValue('#encName');
  await p.click('#encSave');
  await p.waitForFunction(() => /저장했어요/.test(document.getElementById('encMsg').textContent));
  await p.click('#encBack');
  out.cards = await p.$$eval('.enccard', (c) => c.map((x) => x.innerText.replace(/\n/g, ' | ')));
  await p.screenshot({ path: 'shots/' + tag + 'enc_list.png' });
  await p.click('.enccard >> nth=1');
  out.reopen = await p.inputValue('#encNote');
  /* 메모 읽는 화면: 메모가 있으면 읽는 꼴로 열리고, 고치기로 글 칸을 편다 */
  out.memoRead = await p.$eval('.encmemo', (e) => [e.classList.contains('read'), e.querySelector('.encmemo-v').innerText]);
  await p.click('[data-memo]');
  await p.fill('#encNote', '첫 줄\n[목표] 문을 연다\n[기믹 · 포격] 라운드 끝마다 떨어진다\n 전진: 다가온다');
  await p.click('[data-memo]');
  out.memo = await p.$$eval('.encmemo .mm', (L) => L.map((x) => x.className + '|' + x.innerText.replace(/\n/g, '/')));
  /* 눈금: 글에 적으면 칸이 생기고, 눌러서 세고, 닿은 값이 켜지고, 처음으로 되돌린다 */
  await p.click('[data-memo]');
  await p.fill('#encNote', '[눈금] 졸음 0/6 (2 명중 -2; 6 잠든다) | 소란×3 0/5 | 남은 실 4/4 (3 하나 끊김)');
  await p.click('[data-memo]');
  const gz = () => p.$$eval('.gz', (L) => L.map((g) => g.querySelector('.gz-n').textContent + ':' + [...g.querySelectorAll('.gz-c b')].map((b) => b.textContent).join(',') + ':' + [...g.querySelectorAll('small.on')].map((x) => x.textContent).join('+')));
  for (let i = 0; i < 2; i++) await p.click('[data-gn="졸음"] [data-gz="1"]');
  await p.click('[data-gn="소란"] [data-gi="1"][data-gz="1"]');
  await p.click('[data-gn="남은 실"] [data-gz="-1"]');
  out.gauge = await gz();
  await p.screenshot({ path: 'shots/' + tag + 'enc_gauge.png' });
  await p.click('[data-gzreset]');
  out.gaugeReset = await gz();
  console.log(JSON.stringify(out, null, 1)); console.log('errors', t.errors);
  await t.close();
})().catch((e) => { console.error(e); process.exit(1); });
