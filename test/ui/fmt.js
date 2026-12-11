/* 맞출 캠페인: 고른 적 없으면 새 꼴, 몬스터 · 조우 화면의 고르기 칸이 내보내는 매크로를 바꾸는지 */
const H = require('./h');
(async () => {
  const t = await H.start();
  const p = t.page, out = {};
  await H.openMon(p, 'list');
  await p.fill('#monQ', '놀 악마');
  await p.click('#monList .mrow >> nth=0');
  const cmds = () => p.evaluate(() => { const id = document.querySelector('#monList .mrow.on').getAttribute('data-mid'); const m = D4EMon.byId(id); const d = D4EMon.tokenData(D4EMon.shown ? D4EMon.shown(m) : m); return d.macros.filter((x) => /^1-/.test(x.group)).map((x) => x.command.slice(0, 40)).concat(Object.keys(d.props).filter((k) => /^at(9|1\d)$/.test(k) && d.props[k]).map((k) => k + ' ' + d.props[k].slice(0, 150))); });
  out.sel = await p.$eval('#monView [data-mtfmt]', (s) => s.value);
  out.def = await cmds();
  await p.selectOption('#monView [data-mtfmt]', 'old');
  out.old = (await cmds()).map((c) => c.replace(/\s+/g, ' ').slice(0, 30));
  out.stored = await p.evaluate(() => localStorage.getItem('d4e_mtfmt'));
  await p.selectOption('#monView [data-mtfmt]', 'new');
  await p.click('[data-mview="enc"]'); await p.click('#encNew');
  out.encSel = await p.$eval('#encBody [data-mtfmt]', (s) => s.value);
  console.log(JSON.stringify(out, null, 1)); console.log('errors', t.errors);
  await t.close();
})().catch((e) => { console.error(e); process.exit(1); });
