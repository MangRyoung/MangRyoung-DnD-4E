/* 조우 기믹 메모 → 맵툴 메모 토큰(12-23): 읽는 화면의 꼬리표 · 맵 파일(.rpmap)에 실린 토큰 둘과 단추.
 * node test/ui/gim.js [m]   — JSZip 은 /tmp/jsz(npm i jszip)에서. GIM_RPMAP=파일 이면 받은 맵 파일도 남긴다(맵툴 확인용) */
const H = require('./h');
const fs = require('fs');
const JSZip = require('/tmp/jsz/node_modules/jszip');
const NOTE = '둘째 라운드에 증원\n[기믹 · 무너지는 다리] 매 라운드 끝에 다리 한 칸이 무너진다\n 추락: 2d10 피해\n 판정: 곡예 15, 운동 DC 17\n[공개 기믹 · 뜨거운 증기] 증기 칸에서 턴을 시작하면 화염 5\n[기믹] 이름 없는 것 "따옴표" [대괄호]\n[목표] 문을 연다';
(async () => {
  const mobile = process.argv[2] === 'm';
  const t = await H.start(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  const p = t.page, tag = mobile ? 'm_' : 'd_', out = {};
  await p.route('**/jszip.min.js', (r) => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync('/tmp/jsz/node_modules/jszip/dist/jszip.min.js', 'utf8') }));
  await H.openMon(p, 'enc');
  await p.click('#encNew');
  await p.click('#encPick .mrow >> nth=0');
  await p.fill('#encName', '기믹 시험');
  out.tip = await p.$eval('.encmemo-tip', (e) => getComputedStyle(e).display);
  await p.fill('#encNote', NOTE);
  await p.click('[data-memo]');
  out.tipRead = await p.$eval('.encmemo-tip', (e) => getComputedStyle(e).display);
  out.cards = await p.$$eval('.encmemo .mm', (L) => L.map((x) => x.className.trim() + '|' + x.innerText.replace(/\n/g, '/')));
  await p.$eval('.encmemo', (e) => e.scrollIntoView({ block: 'center' }));
  await p.screenshot({ path: 'shots/' + tag + 'gim_memo.png' });
  /* 편집 창: 단추로 판정 · 발동 · 자동화를 만들고 저장하면 메모 글이 된다 */
  await p.fill('#encPlv', '10').catch(() => {});
  await p.click('[data-gim="-1"]');
  await p.fill('#gimModal [data-g="t"]', '증기 분출');
  await p.fill('#gimModal [data-g="s"]', '증기가 뿜어져 나온다. +13 vs 반사, 2d8+9 화염 피해.\n대상은 넘어진다. 빗나가도 피해 절반.');
  await p.click('#gimModal [data-gsk="곡예"]');
  await p.click('#gimModal [data-gsk="인내"]');
  await p.click('#gimModal [data-gdc] >> nth=2');
  out.edRecs = await p.$$eval('#gimModal .gim-rec:not([hidden])', (L) => L.map((x) => x.textContent));
  await p.click('#gimModal [data-gatk-read]');
  out.edSug = await p.$$eval('#gimModal [data-gsug] code', (L) => L.map((x) => x.textContent));
  await p.click('#gimModal [data-gsug-add]');
  await p.selectOption('#gimModal .fxb [data-fb="act"]', 'og');
  await p.click('#gimModal [data-fxb-add]');
  out.edRaw = await p.$eval('#gimModal [data-gout]', (e) => e.textContent);
  await p.screenshot({ path: 'shots/' + tag + 'gim_ed.png', fullPage: !mobile });
  await p.click('#gimModal [data-gact="save"]');
  out.afterSave = await p.$$eval('.encmemo .mm.gim', (L) => L.length + ' | ' + L[L.length - 1].innerText.replace(/\n/g, '/'));
  /* 고치기: 둘째 기믹(공개)을 열어 판정을 더하고 저장 — 다른 덩이는 그대로 */
  await p.click('.encmemo [data-gim="1"]');
  out.edOpen = await p.$eval('#gimModal', (m) => [m.querySelector('[data-g="t"]').value, m.querySelector('[name="gimPub"]:checked').value]);
  await p.click('#gimModal [data-gsk="치료"]');
  await p.click('#gimModal [data-gact="save"]');
  out.note = await p.inputValue('#encNote');
  await p.$eval('.encmemo', (e) => e.scrollIntoView({ block: 'center' }));
  await p.screenshot({ path: 'shots/' + tag + 'gim_memo2.png' });
  await p.click('.encmenu:has(#encMapOut) > summary');
  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 8000 }).catch(async (e) => { console.log('MSG', await p.textContent('#encMsg'), t.errors); throw e; }), p.click('#encMapOut')]);
  const file = process.env.GIM_RPMAP || '/tmp/gim_' + tag + 'test.rpmap';
  await dl.saveAs(file);
  const xml = await (await JSZip.loadAsync(fs.readFileSync(file))).file('content.xml').async('string');
  out.tokens = [...xml.matchAll(/<net\.rptools\.maptool\.model\.Token>[\s\S]*?<\/net\.rptools\.maptool\.model\.Token>/g)]
    .filter((m) => m[0].includes('<name>조우 기믹'))
    .map((m) => {
      const k = (re) => (re.exec(m[0]) || [])[1];
      return {
        name: k(/<name>([^<]*)<\/name>/), layer: k(/<layer>(\w+)<\/layer>/), owner: k(/<ownerType>(\d)<\/ownerType>/), type: k(/<propertyType>(\w+)<\/propertyType>/), hid: /<key>gk_hid<\/key>\s*<value class="string">1</.test(m[0]),
        buttons: [...m[0].matchAll(/<command>\[h, macro\(&quot;gk_show@Lib:4E&quot;\): &quot;([^&]+)&quot;\]<\/command>\s*<label>([^<]*)<\/label>\s*<group>([^<]*)<\/group>/g)].map((b) => [b[2], b[3], JSON.stringify(JSON.parse(Buffer.from(b[1], 'base64').toString('utf8')))])
      };
    });
  out.msg = (await p.textContent('#encMsg')).slice(0, 40);
  console.log(JSON.stringify(out, null, 1)); console.log('errors', t.errors);
  await t.close();
})().catch((e) => { console.error(e); process.exit(1); });
