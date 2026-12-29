/* 화면 시험 도구: 저장소를 로컬에서 띄우고(가짜 DB · 바깥 연결 없음) 몬스터 · 조우 판 화면을 연다.
 * 쓰는 법: node test/ui/pw.js [m] · node test/ui/enc.js [m] · node test/ui/modal.js (m = 모바일 크기). playwright 가 있어야 한다.
 * 화면 그림은 test/ui/shots/ 에 남는다(저장소에는 올리지 않는다). JSZip 을 바깥에서 받는 내보내기는 여기서 못 본다. */
let chromium;
try {
  chromium = require('playwright').chromium;
} catch (e) {
  chromium = require('/opt/npm-tools/node_modules/playwright').chromium;
}
const http = require('http');
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
fs.mkdirSync(path.join(__dirname, 'shots'), { recursive: true });
process.chdir(__dirname);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.gz': 'application/gzip' };

function serve() {
  return new Promise((ok) => {
    const srv = http.createServer((req, res) => {
      const url = decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html');
      /* 같은 사이트의 웹툴 것(/oremas/ — 자르기 창 · 받은 그림 보관함)은 옆 폴더의 웹툴 저장소에서. 없으면 빈 파일로 답한다(받은 그림 없음) */
      const side = url.startsWith('/oremas/');
      const file = side ? path.join(ROOT, '..', url) : path.join(ROOT, url);
      fs.readFile(file, (err, buf) => {
        if (err && side) { res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'text/plain' }); res.end(''); return; }
        if (err) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
        res.end(buf);
      });
    });
    srv.listen(0, () => ok(srv));
  });
}

async function start(opt) {
  opt = opt || {};
  const srv = await serve();
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: opt.viewport || { width: 1440, height: 900 }, deviceScaleFactor: 1, hasTouch: !!opt.touch });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.route('**/supabase.min.js', (r) => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(__dirname + '/fake_supabase.js', 'utf8') }));
  /* 바깥 글꼴 css(Pretendard · 명조)는 빈 css 로 답한다 — 막기만 하면 콘솔 오류로 잡힌다 */
  await page.route(/^https?:\/\/(?!localhost)/, (r) => {
    const url = r.request().url();
    if (url.includes('supabase.min.js')) return r.fallback();
    if (/fonts\.googleapis\.com|pretendard/.test(url)) return r.fulfill({ contentType: 'text/css', body: '' });
    /* 디스코드 로그인(웹툴 dcauth.js)은 꺼진 것으로 답한다 */
    if (url.endsWith('/rpc/om_dc_conf')) return r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization' }, body: '{}' });
    return r.abort();
  });
  if (opt.db) await page.addInitScript((db) => { window.__FAKE_DB = db; }, opt.db);
  await page.goto('http://localhost:' + srv.address().port + '/index.html' + (opt.query || ''));
  await page.waitForFunction(() => window.D4EApp && window.D4EMon && window.D4EEnc, null, { timeout: 60000 });
  return { page, errors, close: async () => { await browser.close(); srv.close(); } };
}

async function openMon(page, view) {
  for (let i = 0; i < 60; i++) {
    await page.click('[data-tab="mon"]');
    /* 앱이 늦게 뜨면서 첫 탭으로 되돌리는 일이 있어, 조금 뒤에도 그대로인지 본다 */
    await page.waitForTimeout(700);
    if (await page.evaluate(() => !document.getElementById('tab-mon').hidden)) break;
    await page.waitForTimeout(500);
  }
  await page.click('[data-mview="' + (view || 'list') + '"]');
  await page.waitForFunction(() => !/읽는 중/.test(document.getElementById('tab-mon').innerText), null, { timeout: 90000 });
}
module.exports = { start, openMon, ROOT };
