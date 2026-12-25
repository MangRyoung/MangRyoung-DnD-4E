/* 아르마 맵툴 내보내기(12-19): 가방 · 토큰의 ar4e(낀 것 · 가방 · 수치 합 · 파워 자리 · 단추 모양) · 꺼 둔 파워 · 아르마 탭 단추.
 * node test/ui/arma_mt.js [m]   — ARMA_RPTOK=파일 이면 내보낸 토큰 파일(.rptok)도 남긴다(맵툴 확인용, JSZip 은 /tmp/jsz 에서) */
const H = require('./h');
const fs = require('fs');
const arma = (id, n, sp, r, extra) => ({ el: Object.assign({ id, n, t: 'Magic Item', src: ['아르마'], sp: Object.assign({ 'Magic Item Type': 'Arma', '슬롯': '1' }, sp), r: r || [] }, extra || {}), by: '시험', at: 1 });
const add = (name, value, type, condition) => ['statadd', Object.assign({ name, value: String(value), type: type == null ? 'Arma' : type }, condition ? { condition } : {})];
const house = {
  ID_HOUSE_ARMA_M1: arma('ID_HOUSE_ARMA_M1', '세그만타타', { '부위': '주 방어구', 'Property': '저항 2(무기 공격).' }, [add('AC', 1), add('Reflex Defense', 1)], { img: 'img/arma/arena_01.webp' }),
  ID_HOUSE_ARMA_M2: arma('ID_HOUSE_ARMA_M2', '강철 흉갑', { '부위': '주 방어구', 'Property': '저항 2(무기 공격). 이동력 -1(최소 5).' }, [add('AC', 2), add('Speed', -1, '')], { pick: [{ n: '체질 +2', r: [add('Fortitude Defense', 2)] }, { n: '반사 +2', r: [add('Reflex Defense', 2)] }] }),
  ID_HOUSE_ARMA_M3: arma('ID_HOUSE_ARMA_M3', '도약의 샌달', { '부위': '기동', 'Property': '순보 중 험지를 무시합니다.', 'Power': 'Power (Encounter): Minor Action. 3칸 순보합니다.' }, [], { auto: { pw: '시프트 3 자신', pas: '' }, img: '@/img/arma/arena_07.webp' }),
  ID_HOUSE_ARMA_M4: arma('ID_HOUSE_ARMA_M4', '열정의 토템', { '부위': '공격성', 'Property': '피해에 +4 아르마 보너스.', '착용 불가 부위': '주 방어구' }, [add('damage rolls', 4)]),
  ID_HOUSE_ARMA_M5: arma('ID_HOUSE_ARMA_M5', '승냥이의 향유', { '부위': '공격성', 'Property': '반죽은 적을 공격했을 때 피해에 +4 아르마 보너스.' }, [add('damage rolls', 4, 'Arma', '반죽은 적을 공격할 때')], { auto: { pw: '', pas: '상시: 보정 피해+4 대상혈흔' }, img: '@/img/arma/arena_06.webp', imgMt: '@/img/arma/mt/arena_06.jpg' }),
  ID_HOUSE_ARMA_M6: arma('ID_HOUSE_ARMA_M6', '사리풀 영약', { '부위': '', 'Power': 'Power (Encounter): Minor Action. 자신은 원기를 소모하고 HP를 3d6+3만큼 추가로 회복합니다.' }, [], { auto: { pw: '회복 서지+3d6+3 자신', pas: '' } })
};
/* 시험 캐릭터: 6레벨 인간 파이터 — 고를 것은 처음 후보로 채운다 */
async function makeDoc(p) {
  return p.evaluate(() => {
    const db = D4EApp.db();
    const prefer = { Class: 'Fighter', Race: 'Human' };
    const ch = { name: '아르마 시험 파이터', level: 6, owner: '시험', ownerHash: '', team: '', priv: false, choices: {}, set: '', abilities: { Strength: 18, Constitution: 14, Dexterity: 14, Intelligence: 10, Wisdom: 12, Charisma: 10 } };
    for (let pass = 0; pass < 16; pass++) {
      const r = D4E.build(db, ch);
      let changed = false;
      r.selects.forEach((s) => {
        if (s.swap || s.picked.length >= s.number || ch.choices[s.key]) return;
        const opts = D4E.options(db, s, r.vars) || [];
        const ids = opts.map((o) => o.id || o);
        const want = ids.find((id) => db.byId[id] && db.byId[id].n === prefer[s.type]);
        const pick = (want ? [want] : []).concat(ids.filter((id) => id !== want && !r.owned[id])).slice(0, s.number);
        if (pick.length) {
          ch.choices[s.key] = pick;
          changed = true;
        }
      });
      if (!changed) break;
    }
    const sword = Object.values(db.byId).find((e) => e.t === 'Weapon' && e.n === 'Longsword');
    ch.eq = { main: sword && sword.id, arma: ['ID_HOUSE_ARMA_M1', 'ID_HOUSE_ARMA_M3', 'ID_HOUSE_ARMA_M5'], armaBag: ['ID_HOUSE_ARMA_M2', 'ID_HOUSE_ARMA_M4', 'ID_HOUSE_ARMA_M6'], armaPick: { ID_HOUSE_ARMA_M2: 1 } };
    ch.equip = [ch.eq.main].concat(ch.eq.arma).filter(Boolean);
    return ch;
  });
}
(async () => {
  const mobile = process.argv[2] === 'm';
  const t = await H.start(mobile ? { viewport: { width: 390, height: 844 }, touch: true } : {});
  const p = t.page, tag = mobile ? 'm_' : 'd_', out = {};
  const base = p.url();
  await p.waitForFunction(() => D4EApp.db && D4EApp.db(), null, { timeout: 60000 });
  const doc = await makeDoc(p);
  await p.context().addInitScript((d) => {
    window.__FAKE_DB = { dnd4e_char: { c_a: d.doc }, dnd4e_house: JSON.parse(JSON.stringify(d.house).split('@/').join(location.origin + '/')) };
  }, { doc, house });
  if (fs.existsSync('/tmp/jsz/node_modules/jszip/dist/jszip.min.js'))
    await p.route('**/jszip.min.js', (r) => r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync('/tmp/jsz/node_modules/jszip/dist/jszip.min.js', 'utf8') }));
  p.on('dialog', (d) => d.accept().catch(() => {}));
  await p.goto(base + '?sheet=c_a&edit=1');
  await p.waitForFunction(() => document.getElementById('chName') && document.getElementById('chName').value && document.querySelector('#sheet [data-why="ac"]'), null, { timeout: 60000 });
  await p.waitForTimeout(500);
  /* 토큰에 들어가는 속성(새 캠페인 꼴) */
  const tok = await p.evaluate(() => {
    const d = D4EApp.mtData();
    const xml = D4EMt.tokenXml(d, { w: 256, h: 256 }, 'h', null);
    const prop = (k) => {
      const m = new RegExp('<key>' + k + '</key>\\s*<value class="string">([\\s\\S]*?)</value>').exec(xml);
      const tx = document.createElement('textarea');
      tx.innerHTML = m ? m[1] : '';
      return tx.value;
    };
    const labels = [...xml.matchAll(/<label>([^<]*)<\/label>/g)].map((m) => m[1]);
    return { ar: JSON.parse(prop('ar4e')), pw: JSON.parse(prop('pw4e')), pm: JSON.parse(prop('pm4e')), names: JSON.parse(prop('arma4e')), hit: prop('ar_hit'), labels, P: { AC: d.props.AC, Ref: d.props.Reflex, Mov: d.props.Mov } };
  });
  const L = tok.ar.list, by = (id) => L.find((x) => x.id === id);
  out.list = L.map((x) => [x.n, x.on, x.pw || [], (x.mk || []).length, x.b.length, (x.pm || []).length]);
  out.x = tok.ar.x;
  out.max = tok.ar.max;
  out.pick = by('ID_HOUSE_ARMA_M2').pk && [by('ID_HOUSE_ARMA_M2').pi, by('ID_HOUSE_ARMA_M2').pk.length];
  const offOf = (id) => (by(id).pw || []).map((i) => [tok.pw[i].n, tok.pw[i].ar === id, tok.pw[i].off || 0]);
  out.pwSandal = offOf('ID_HOUSE_ARMA_M3');
  out.pwSaripul = offOf('ID_HOUSE_ARMA_M6');
  out.pwSaripulFx = JSON.stringify((tok.pw[(by('ID_HOUSE_ARMA_M6').pw || [])[0]] || {}).fx || null);
  out.pas = offOf('ID_HOUSE_ARMA_M5');
  out.pmNow = tok.pm.filter((x) => x.ar).map((x) => [x.n, x.dmg]);
  out.names = tok.names;
  out.buttons = ['아르마', '도약의 샌달', '사리풀 영약', '패시브 · 세그만타타 (아르마)'].map((l) => tok.labels.filter((x) => x === l).length);
  out.last = tok.pw.slice(-6).every((x) => x.ar);
  out.P = tok.P;
  /* 12-19 맵툴 그림 주소: 저장소 그림은 img/arma/mt/ 의 jpg, 올린 그림은 imgMt, webp 주소뿐이면 비움(@/ = 시험 서버 주소) */
  out.im = ['ID_HOUSE_ARMA_M1', 'ID_HOUSE_ARMA_M3', 'ID_HOUSE_ARMA_M5'].map((id) => (by(id).im || '').replace(/^https?:\/\/localhost:\d+\//, '/'));
  const ok =
    L.length === 6 &&
    out.x.AC === 1 && out.x.Reflex === 1 && !out.x.dmg &&
    out.pwSandal.length === 2 && out.pwSandal.every((x) => x[1] && !x[2]) &&
    out.pwSaripul.length === 1 && out.pwSaripul[0][2] === 1 && /heal/.test(out.pwSaripulFx) &&
    out.pmNow.length === 1 &&
    out.buttons.join() === '1,1,0,0' && out.last &&
    by('ID_HOUSE_ARMA_M4').b[0].k === 'dmg' && by('ID_HOUSE_ARMA_M2').pi === 1 &&
    by('ID_HOUSE_ARMA_M6').mk && by('ID_HOUSE_ARMA_M6').mk[0].l === '사리풀 영약' &&
    out.im.join() === '/img/arma/mt/arena_01.jpg,,/img/arma/mt/arena_06.jpg';
  out.ok = ok;
  /* 12-22 「시트 글 복사」(새 캠페인 꼴): base64 를 풀면 토큰 파일과 같은 속성 · 단추가 나온다. 시트 가방이 비어도 DB 의 아르마가 실린다 */
  out.paste = await p.evaluate(() => {
    const j = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(D4EMt.pasteText()), (c) => c.charCodeAt(0))));
    const e = j.list[0];
    return [j.v, j.list.length, e.name, JSON.parse(e.props.ar4e).list.length, JSON.parse(e.props.pw4e).length, e.macros.filter((m) => m.label === '시트 불러오기').length, e.macros.length];
  });
  /* 맵툴 확인용 토큰 파일 — 내보내기 창에서 받는다 */
  if (process.env.ARMA_RPTOK) {
    await p.click('#chMt');
    out.note = (/아르마: [^.]*/.exec(await p.textContent('#mtBox .mtin')) || [''])[0];
    await p.screenshot({ path: 'shots/' + tag + 'arma_mtbox.png' });
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#mtBox [data-mt="tok"]')]);
    await dl.saveAs(process.env.ARMA_RPTOK);
    out.rptok = fs.statSync(process.env.ARMA_RPTOK).size;
    await p.click('#mtBox [data-mt="close"]');
  }
  /* 단추 글에서 이름만(부위 · ⇄ 는 뺀다) */
  const bagNames = () => p.$$eval('#armaBox .ar-bag .ar-chip', (x) => x.map((e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim()));
  /* 아르마 칸의 가방 줄: × 로 지우기 · 눌러서 끼기 · 빼면 가방으로 */
  await p.click('#sheet .gmain.arma .gm-l');
  await p.waitForSelector('#armaBox .ar-bag');
  out.bag0 = await bagNames();
  await p.screenshot({ path: 'shots/' + tag + 'arma_bag.png' });
  await p.click('#armaBox [data-arma-bagdel="ID_HOUSE_ARMA_M4"]');
  out.bag1 = await bagNames();
  out.shelfBack = await p.$$eval('#armaBox .ar-shelf [data-arma-on="ID_HOUSE_ARMA_M4"]', (x) => x.length);
  await p.click('#armaBox .ar-bag [data-arma-on="ID_HOUSE_ARMA_M6"]');
  await p.waitForTimeout(300);
  out.wornAfter = await p.$$eval('#armaBox .ar-card b', (x) => x.map((e) => e.textContent));
  await p.click('#armaBox [data-arma-off="ID_HOUSE_ARMA_M1"]');
  await p.waitForTimeout(300);
  out.bag2 = await bagNames();
  out.ok2 = out.bag0.length === 3 && out.bag1.length === 2 && out.shelfBack === 1 && out.wornAfter.includes('사리풀 영약') && out.bag2.includes('세그만타타');
  /* 12-25 이동력 「최소 5」: 가방 줄에 mn 이 실리고, 이동 6 이 5 가 되면 x 에도 실제로 깎인 -1 */
  await p.click('#armaBox .ar-bag [data-arma-on="ID_HOUSE_ARMA_M2"]');
  await p.waitForTimeout(300);
  out.floor = await p.evaluate(() => {
    const d = D4EApp.mtData(),
      m = /<key>ar4e<\/key>\s*<value class="string">([\s\S]*?)<\/value>/.exec(D4EMt.tokenXml(d, { w: 256, h: 256 }, 'h', null)),
      tx = document.createElement('textarea');
    tx.innerHTML = m[1];
    const ar = JSON.parse(tx.value);
    return [d.props.Mov, ar.x.Mov, ar.list.find((x) => x.id === 'ID_HOUSE_ARMA_M2').mn];
  });
  out.ok2 = out.ok2 && out.floor.join() === '5,-1,5';
  console.log(JSON.stringify(out, null, 1));
  console.log('errors', t.errors);
  await t.close();
  if (!out.ok || !out.ok2) process.exit(1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
