  /* ── 조각 03_summary.js — 요약(공유 문서 · 목록용) ── */
  /* ---------- 요약 (공유 문서 · 목록용) ---------- */
  function ownedOf(r, type) {
    var o = [];
    for (var k in r.owned) if (r.owned[k].t === type) o.push(r.owned[k]);
    return o;
  }
  function pwCount(list) {
    var c = { at: 0, enc: 0, day: 0, util: 0 };
    list.forEach(function (p) {
      if (p && p.sp && p.sp['Power Usage'] && !/^ID_INTERNAL/.test(p.id) && p.n !== 'Second Wind') c[usageClass(p)]++;
    });
    return c;
  }
  function summary(ch, r) {
    var one = function (t) {
      var a = ownedOf(r, t);
      return a.length ? a[0].n : '';
    };
    var s = r.stats;
    return {
      race: one('Race'),
      cls: one('Class'),
      level: ch.level,
      hp: s['hit points'] || 0,
      surges: s['healing surges'] || 0,
      ac: s['ac'] || 0,
      fort: s['fortitude defense'] || 0,
      ref: s['reflex defense'] || 0,
      will: s['will defense'] || 0,
      speed: s['speed'] || 0,
      init: s['initiative'] || 0,
      powers: ownedOf(r, 'Power')
        .filter(function (p) {
          return p.sp && p.sp['Power Usage'] && !/^ID_INTERNAL/.test(p.id) && !isChildOwned(r, p) && (ch.hidePw || []).indexOf(p.id) < 0;
        })
        .map(function (p) {
          return p.n;
        }),
      feats: ownedOf(r, 'Feat').map(function (f) {
        return f.n;
      }),
      pw: pwCount(
        ownedOf(r, 'Power').filter(function (p) {
          return !isChildOwned(r, p) && (ch.hidePw || []).indexOf(p.id) < 0;
        })
      ),
      hsv: Math.floor((s['hit points'] || 0) / 4) + (s['healing surge value'] || 0),
      role: ((ownedOf(r, 'Class')[0] || {}).sp || {})['Role'] || '',
      path: one('Paragon Path'),
      epic: one('Epic Destiny')
    };
  }

