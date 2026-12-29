/* 폼(모습 바꾸기): 시트의 폼 그림이 맵툴 자료(forms4e 속성 · 「폼 보관」 토큰)로 나가는지 + 고르기 탭의 폼 칸. node test/ui/forms.js [m] [토큰 파일을 남길 폴더] */
const H = require('./h');
const fs = require('fs');
(async () => {
  const mobile = process.argv[2] === 'm';
  const keep = process.argv[mobile ? 3 : 2];
  const t = await H.start(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  const p = t.page;
  await p.waitForFunction(() => D4EApp.db && D4EApp.db(), null, { timeout: 60000 });
  /* js/csp.js 가 줄 안 스크립트를 막아서(12-29) addScriptTag 대신 바로 돌린다 */
  await p.evaluate(require('fs').readFileSync(require.resolve('jszip/dist/jszip.min.js', { paths: ['/opt/node-tools/node_modules', H.ROOT] }), 'utf8'));
  const out = await p.evaluate(async () => {
    const pic = (color) => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      g.fillStyle = color;
      g.fillRect(8, 8, 48, 48);
      return c.toDataURL('image/png');
    };
    const doc = { name: '폼 시험', level: 5, abilities: { Strength: 16, Constitution: 12, Dexterity: 16, Intelligence: 10, Wisdom: 14, Charisma: 10 }, choices: {}, set: '' };
    Object.assign(doc, { tok: pic('#3a7'), form1: pic('#a37'), form3: pic('#37a'), forms: { base: '연장 모드', n: ['간략 모드', '', ''], w: ['Bloodied', '', 'fx:격분'] } });
    window.__FAKE_DB.dnd4e_char = { c_form: doc };
    const d = await D4EApp.mtDataOf('c_form');
    const part = await D4EMt.pcPart(d, { x: 0, y: 0, z: 1 });
    const prop = /forms4e<\/key>\s*<value class="string">([^<]*)</.exec(part.xml);
    const zipOf = async (x, assets) => {
      const z = new JSZip();
      z.file('content.xml', '<?xml version="1.0" encoding="UTF-8"?>\n' + x.xml);
      z.file('properties.xml', '<map>\n  <entry>\n    <string>version</string>\n    <string>1.18.8</string>\n  </entry>\n</map>');
      assets.forEach((a) => {
        z.file('assets/' + a.hash, '<net.rptools.maptool.model.Asset>\n  <id>\n    <id>' + a.hash + '</id>\n  </id>\n  <name>' + a.name + '</name>\n  <extension>png</extension>\n  <type>IMAGE</type>\n</net.rptools.maptool.model.Asset>');
        z.file('assets/' + a.hash + '.png', a.bytes);
      });
      return z.generateAsync({ type: 'base64' });
    };
    return {
      폼: d.forms.map((f) => f.n + '/' + f.w),
      기본: d.formBase,
      속성: prop ? JSON.parse(prop[1].replace(/&quot;/g, '"')).map((f) => f.n + (f.base ? '*' : '') + '/' + (f.w || '')) : null,
      보관: part.formKeeper ? { 이름: part.formKeeper.name, 그림: part.formKeeper.assets.length, 초상: /<portraitImage>/.test(part.formKeeper.xml), 스탠딩: /<charsheetImage>/.test(part.formKeeper.xml) } : null,
      pc: await zipOf(part, part.assets),
      keeper: await zipOf(part.formKeeper, part.formKeeper.assets)
    };
  });
  if (keep) {
    fs.writeFileSync(keep + '/pc.rptok', Buffer.from(out.pc, 'base64'));
    fs.writeFileSync(keep + '/keeper.rptok', Buffer.from(out.keeper, 'base64'));
  }
  delete out.pc;
  delete out.keeper;
  const tab = await p.$('[data-btab="포트레이트"]');
  if (tab) {
    await tab.click();
    if (!(await p.$('[data-formwhen="0"]'))) await p.click('[data-formadd]');
    await p.selectOption('[data-formwhen="0"]', 'fx:');
    await p.fill('[data-formname="0"]', '간략 모드');
    await p.dispatchEvent('[data-formname="0"]', 'change');
    out.칸 = await p.evaluate(() => ({ 칸: document.querySelectorAll('[data-formpick]').length, 효과칸: !!document.querySelector('[data-formfx="0"]'), 이름: D4EForms.meta(D4EApp.storage.chars()[Object.keys(D4EApp.storage.chars())[0]]).n[0] }));
    await p.evaluate(() => document.querySelector('[data-formbase]').scrollIntoView());
    await p.screenshot({ path: 'shots/' + (mobile ? 'm_' : 'd_') + 'forms.png' });
  }
  console.log(JSON.stringify(out), 'errors', t.errors);
  await t.close();
  if (!out.보관 || out.보관.그림 !== 2 || !out.속성 || out.속성.length !== 3) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
