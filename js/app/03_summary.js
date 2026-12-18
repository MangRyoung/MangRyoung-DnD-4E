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
  /* 12-16 망령 「세션 노트 4판 버전 — 제작기랑 연동되도록」: 룰 데이터가 없는 세션 노트가 그대로 보여 줄 한국어 이름표
     pw = [{n 이름, u 'at'|'enc'|'day'|'util', w 다시 차는 때(활용도 at|enc|day), l 레벨}] · ab = 능력치 여섯 · sk = [{k 영어 이름, n 이름, v 보너스, t 숙련}] */
  function summaryKo(ch, r) {
    var tr = shTr(ch.tr);
    var name = function (e) {
      var t = e && tr[e.id];
      return e ? (t && t.n) || koName(e.t, e.n) || e.n : '';
    };
    var one = function (type) {
      return name(ownedOf(r, type)[0]);
    };
    var cls = ownedOf(r, 'Class')[0],
      role = String((cls && cls.sp && cls.sp['Role']) || '')
        .split(/[.:]/)[0]
        .trim();
    return {
      race: one('Race'),
      cls: one('Class'),
      path: one('Paragon Path'),
      epic: one('Epic Destiny'),
      role: role ? koName('Role', role) || role : '',
      feats: ownedOf(r, 'Feat').map(name),
      pw: ownedOf(r, 'Power')
        .filter(function (p) {
          return p.sp && p.sp['Power Usage'] && !/^ID_INTERNAL/.test(p.id) && !isChildOwned(r, p) && (ch.hidePw || []).indexOf(p.id) < 0;
        })
        .map(function (p) {
          return { n: name(p), u: usageClass(p), w: USE_CL[usageOrder(p)], l: parseInt(p.sp['Level'], 10) || 0 };
        }),
      ab: E.ABILITIES.map(function (a) {
        return r.stats[lc(a)] || 10;
      }),
      sk: (db.byType['Skill'] || []).map(function (sk) {
        return { k: sk.n, n: koName('Skill', sk.n) || sk.n, v: r.stats[lc(sk.n)] || 0, t: (r.stats[lc(sk.n + ' trained')] || 0) > 0 ? 1 : 0 };
      })
    };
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
      epic: one('Epic Destiny'),
      arma: armaSum(ch),
      ko: summaryKo(ch, r)
    };
  }

