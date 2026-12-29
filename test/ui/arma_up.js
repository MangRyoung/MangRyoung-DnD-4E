/* 아르마 보상 전용 · 강화(12-29): 세션 노트가 부르는 D4ENotes.arma 로 — 보상 전용은 GM 의 고르기에만 나오고, up 은 낀 자리 · 가방에서 강화판으로 바꾼다. 맵툴 가방에는 가진 것만. node test/ui/arma_up.js */
const H = require('./h');
const arma = (id, n, sp, r, extra) => ({ el: Object.assign({ id, n, t: 'Magic Item', src: ['아르마'], sp: Object.assign({ 'Magic Item Type': 'Arma', '슬롯': '1' }, sp), r: r || [] }, extra || {}), by: '시험', at: 1 });
const ac = (v) => [['statadd', { name: 'AC', value: String(v), type: 'Arma' }]];
(async () => {
  const t = await H.start({});
  const p = t.page, out = {}, base = p.url();
  const doc = { name: '강화 시험', level: 6, owner: '시험', ownerHash: '', team: '', priv: false, choices: {}, abilities: { Strength: 16, Constitution: 14, Dexterity: 14, Intelligence: 10, Wisdom: 12, Charisma: 10 }, sum: {}, set: 'set_bidan' };
  const pick = { pick: [{ n: '반사 +1', r: [] }, { n: '의지 +1', r: [] }] };
  const house = {
    ID_HOUSE_ARMA_A: arma('ID_HOUSE_ARMA_A', '비늘 조끼', { '부위': '주 방어구', '얻는 길': '보상' }, ac(1), pick),
    ID_HOUSE_ARMA_A2: arma('ID_HOUSE_ARMA_A2', '비늘 조끼 +1', { '부위': '주 방어구', '얻는 길': '보상' }, ac(2), pick),
    ID_HOUSE_ARMA_B: arma('ID_HOUSE_ARMA_B', '속보의 신발', { '부위': '기동' })
  };
  await p.context().addInitScript((d) => {
    window.__FAKE_DB = { dnd4e_char: { c_o: d.doc }, dnd4e_house: d.house };
  }, { doc, house });
  await p.goto(base + '?warm=1');
  await p.waitForFunction(() => window.D4ENotes && window.D4EHouse, null, { timeout: 60000 });
  out.run = await p.evaluate(async () => {
    const names = (L) => L.map((x) => x.n + (x.pi == null ? '' : ' #' + x.pi)).join(',');
    const run = async (x, gm) => {
      try {
        const r = await D4ENotes.arma('c_o', x, gm);
        return { worn: names(r.model.worn), bag: names(r.model.bag), shelf: names(r.model.shelf), ac: r.sum && r.sum.ac };
      } catch (e) {
        return e.message;
      }
    };
    const A = 'ID_HOUSE_ARMA_A', A2 = 'ID_HOUSE_ARMA_A2', L = [];
    L.push(['PL 이 볼 때', await run(null, false)]);
    L.push(['GM 이 볼 때', await run(null, true)]);
    L.push(['없는데 강화', await run({ k: 'up', from: A, id: A2 }, true)]);
    L.push(['가방에', await run({ k: 'bag', id: A }, true)]);
    L.push(['가방에서 강화', await run({ k: 'up', from: A, id: A2 }, true)]);
    L.push(['버리고 다시', await run({ k: 'drop', id: A2 }, true)]);
    await run({ k: 'on', id: A }, true);
    L.push(['끼고 고르기', await run({ k: 'pick', id: A, i: 1 }, true)]);
    L.push(['낀 채 강화', await run({ k: 'up', from: A, id: A2 }, true)]);
    return L;
  });
  console.log(out.run.map((x) => x[0] + ': ' + JSON.stringify(x[1])).join('\n'));
  console.log('errors', JSON.stringify(t.errors));
  await t.close();
})();
