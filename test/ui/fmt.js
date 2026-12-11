/* 맞출 캠페인: 고른 적 없으면 새 꼴. 새 꼴 몹 토큰 = pw4e 자료 + Lib:4E 한 줄 단추(예전 틀 단추 없음). 예전 꼴은 그대로 */
const H = require('./h');
(async () => {
  const t = await H.start();
  const p = t.page, out = {};
  await H.openMon(p, 'list');
  await p.fill('#monQ', '놀 무리 군주');
  await p.click('#monList .mrow >> nth=0');
  const look = () => p.evaluate(() => {
    const id = document.querySelector('#monList .mrow.on').getAttribute('data-mid');
    const m = D4EMon.shown(D4EMon.byId(id));
    const d = D4EMon.tokenData(m);
    const xml = D4EMon.tokenXml(m, { w: 256, h: 256 }, 'abc', null);
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    const labels = [...doc.querySelectorAll('macroPropertiesMap > entry')].map((e) => e.querySelector('index').textContent + ' ' + e.querySelector('group').textContent + ' | ' + e.querySelector('label').textContent + ' → ' + e.querySelector('command').textContent.replace(/\s+/g, ' ').slice(0, 46));
    return { xmlOk: !doc.querySelector('parsererror'), labels, pw4e: d.props.pw4e ? JSON.parse(d.props.pw4e) : null, sk: d.props.sk4e };
  });
  out.sel = await p.$eval('#monView [data-mtfmt]', (s) => s.value);
  out.fresh = await look();
  await p.selectOption('#monView [data-mtfmt]', 'old');
  const old = await look();
  out.old = { xmlOk: old.xmlOk, n: old.labels.length, sample: old.labels.slice(0, 3), pw4e: old.pw4e };
  console.log(JSON.stringify(out, null, 1)); console.log('errors', t.errors);
  await t.close();
})().catch((e) => { console.error(e); process.exit(1); });
