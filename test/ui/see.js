/* 몬스터 편집 화면을 눈으로 보기: node see.js [m] */
const H = require('./h');
(async () => {
  const mobile = process.argv[2] === 'm';
  const t = await H.start(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  const p = t.page, tag = mobile ? 'm_' : 'd_';
  await H.openMon(p, 'list');
  await p.click('#monNew');
  await p.fill('[data-mf="lv"]', '8'); await p.dispatchEvent('[data-mf="lv"]', 'change');
  await p.click('[data-mact="fill"]');
  await p.click('[data-madd="m"]'); await p.click('[data-mpre="breath"]'); await p.click('[data-mpre="aura"]');
  await p.click('[data-mpfold="2"]');
  await p.screenshot({ path: 'shots/' + tag + 'form_top.png' });
  await p.evaluate(() => document.querySelector('.mf-ph').scrollIntoView());
  await p.screenshot({ path: 'shots/' + tag + 'form_pw.png' });
  console.log('errors', t.errors);
  await t.close();
})().catch((e) => { console.error(e); process.exit(1); });
