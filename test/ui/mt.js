/* PC 맵툴 내보내기 자료: 장비 파워 · 패시브가 있는 시트도 만들어지는지(12-14 ~ 12-16 장비 파워가 있으면 내보내기 창이 안 열리던 것) */
const H = require('./h');
(async () => {
  const t = await H.start({});
  const p = t.page;
  await p.waitForFunction(() => D4EApp.db && D4EApp.db(), null, { timeout: 60000 });
  const out = await p.evaluate(async () => {
    const db = D4EApp.db(), L = Object.values(db.byId).filter((e) => e.t === 'Magic Item' && Object.keys(e.sp || {}).some((k) => /^(Power|Utility Power|Attack Power)/.test(k)));
    const pick = ['Neck', 'Head', 'Hands', 'Feet', 'Waist'].map((s) => L.find((e) => (e.sp['Item Slot'] || '').startsWith(s))).filter(Boolean);
    const doc = { name: '장비 시험', level: 10, abilities: { Strength: 16, Constitution: 12, Dexterity: 16, Intelligence: 10, Wisdom: 14, Charisma: 10 }, choices: {}, set: '', equip: pick.map((e) => e.id) };
    window.__FAKE_DB.dnd4e_char = { c_mt: doc };
    const d = await D4EApp.mtDataOf('c_mt');
    return { 장비: pick.length, 장비파워: d.powers.filter((x) => x.src === 'item').length, 빈패시브: d.powers.filter((x) => (x.args.pfx || []).some((q) => !q)).length };
  });
  console.log(JSON.stringify(out), 'errors', t.errors);
  await t.close();
  if (!out.장비파워 || out.빈패시브) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
