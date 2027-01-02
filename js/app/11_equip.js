  /* ── 조각 11_equip.js — 장비 ── */
  /* ---------- 장비 ---------- */
  var mit = function (e) {
      return (e.sp && e.sp['Magic Item Type']) || '';
    },
    slotOf = function (e) {
      return lc(e.sp && e.sp['Item Slot']);
    };
  var IMPL = /^(Holy Symbol|Staff|Rod|Orb|Wand|Totem|Ki Focus|Tome|Implement)$/i;
  /* 01-02 망령 「holy symbol (+0, 도구에 있음) 은 안 껴지더라고 · 들고 있어도 애가 내가 이걸 장착했다라고 인식을 안 해서 명중을 안 잡아주더라고」:
   * 도구 갈래를 읽는 곳은 여기 하나 — 상급 도구는 Group, 마법 도구는 Magic Item Type, 일반 도구(Gear 「Holy Symbol」 · 「Orb Implement」)는 이름으로 */
  function implGroup(e) {
    if (!e) return '';
    if (e.t === 'Superior Implement') return (e.sp || {})['Group'] || e.n;
    var g = e.t === 'Gear' ? e.n.replace(/ Implement$/i, '') : e.t === 'Magic Item' ? mit(e) : '';
    return IMPL.test(g) ? g : '';
  }
  /* 낀 도구의 바탕. 도구 칸이 비었으면 「그 밖의 물품」에 든 일반 도구를 든 것으로 본다 */
  function implBase(q) {
    var held = (q.other || [])
      .map(function (id) {
        return db.byId[id];
      })
      .filter(function (e) {
        return e && e.t === 'Gear' && implGroup(e);
      })[0];
    return db.byId[q.impl] || db.byId[q.implM] || held || null;
  }
  var EQ_SLOTS = [
    [
      'body',
      '갑옷',
      function (e) {
        return e.t === 'Armor' && lc(e.sp && e.sp['Armor Type']) !== 'shield';
      }
    ],
    [
      'bodyM',
      '갑옷 마법',
      function (e) {
        return e.t === 'Magic Item' && mit(e) === 'Armor';
      }
    ],
    [
      'main',
      '주 무기',
      function (e) {
        return e.t === 'Weapon';
      }
    ],
    [
      'mainM',
      '주 무기 마법',
      function (e) {
        return e.t === 'Magic Item' && mit(e) === 'Weapon';
      }
    ],
    [
      'offM',
      '보조 손 마법',
      function (e) {
        return e.t === 'Magic Item' && mit(e) === 'Weapon';
      }
    ],
    [
      'off',
      '방패 · 보조 손',
      function (e) {
        return (
          (e.t === 'Armor' && lc(e.sp && e.sp['Armor Type']) === 'shield') || e.t === 'Weapon' || (e.t === 'Magic Item' && slotOf(e) === 'off-hand')
        );
      }
    ],
    [
      'impl',
      '도구',
      function (e) {
        return !!implGroup(e);
      }
    ],
    [
      'implM',
      '도구 마법',
      function (e) {
        return e.t === 'Magic Item' && IMPL.test(mit(e));
      }
    ],
    [
      'head',
      '머리',
      function (e) {
        return e.t === 'Magic Item' && slotOf(e) === 'head';
      }
    ],
    [
      'neck',
      '목',
      function (e) {
        return e.t === 'Magic Item' && slotOf(e) === 'neck';
      }
    ],
    [
      'arms',
      '팔',
      function (e) {
        return e.t === 'Magic Item' && slotOf(e) === 'arms';
      }
    ],
    [
      'hands',
      '손',
      function (e) {
        return e.t === 'Magic Item' && slotOf(e) === 'hands';
      }
    ],
    [
      'waist',
      '허리',
      function (e) {
        return e.t === 'Magic Item' && slotOf(e) === 'waist';
      }
    ],
    [
      'feet',
      '발',
      function (e) {
        return e.t === 'Magic Item' && slotOf(e) === 'feet';
      }
    ],
    [
      'ring1',
      '반지 1',
      function (e) {
        return e.t === 'Magic Item' && slotOf(e) === 'ring';
      }
    ],
    [
      'ring2',
      '반지 2',
      function (e) {
        return e.t === 'Magic Item' && slotOf(e) === 'ring';
      }
    ],
    [
      'tattoo',
      '문신',
      function (e) {
        return e.t === 'Magic Item' && slotOf(e) === 'tattoo';
      }
    ]
  ];
  /* 마법 무기 · 갑옷이 지금 찬 바탕 무기 · 갑옷에 맞는지 (데이터의 Weapon / Armor 칸: "Any melee", "Heavy Blade, Light Blade", "Chain, Scale, Plate" …) */
  var MAGIC_BASE = { mainM: 'main', offM: 'off', bodyM: 'body', implM: 'impl' };
  function fitsBase(e, key) {
    var bk = MAGIC_BASE[key],
      base = bk && db.byId[(cur.eq || {})[bk]];
    if (!base) return true;
    var sp = e.sp || {},
      bs = base.sp || {};
    if (key === 'bodyM') {
      var a = lc(sp['Armor'] || 'any'),
        k = (/(cloth|leather|hide|chain|scale|plate)/.exec(lc(base.n)) || [])[1];
      return /any/.test(a) || !k || a.indexOf(k) >= 0;
    }
    if (key === 'implM') {
      var grp = lc(implGroup(base));
      return !grp || lc(mit(e)) === grp;
    }
    if (base.t !== 'Weapon') return true;
    var w = lc(sp['Weapon'] || 'any'),
      cat = lc(bs['Weapon Category'] || ''),
      ranged = /ranged/.test(cat),
      thrown = /thrown/.test(lc(bs['Properties']));
    if (w === 'any' || /^any\b(?! (melee|ranged|thrown))/.test(w)) return true;
    if (/any melee/.test(w) && !ranged) return true;
    if (/any ranged/.test(w) && ranged) return true;
    if (/any thrown/.test(w) && thrown) return true;
    if (w.indexOf(lc(base.n)) >= 0) return true;
    return lc(bs['Group'])
      .split(',')
      .some(function (g) {
        g = g.trim();
        return g && w.indexOf(g) >= 0;
      });
  }
  function slotTest(key, sl) {
    var f = sl[2];
    return MAGIC_BASE[key]
      ? function (e) {
          return f(e) && fitsBase(e, key);
        }
      : f;
  }
  function slotTitle(key, sl) {
    var bk = MAGIC_BASE[key],
      b = bk && db.byId[(cur.eq || {})[bk]];
    return (
      sl[1] +
      ' 고르기' +
      (b
        ? ' — ' + b.n + '에 맞는 것만'
        : MAGIC_BASE[key]
          ? ' — 먼저 ' + (key === 'bodyM' ? '갑옷' : key === 'implM' ? '도구' : '무기') + '부터 차면 거기에 맞는 것만 보여요'
          : '')
    );
  }
  function eqLine(e) {
    if (D4EArma.is(e)) return D4EArma.line(e);
    var sp = e.sp || {},
      a = [];
    if (e.t === 'Weapon') {
      a.push(sp['Damage'] || '');
      if (sp['Proficiency Bonus']) a.push('숙련 +' + sp['Proficiency Bonus']);
      a.push(sp['Group'] || '');
      if (sp['Range']) a.push('사거리 ' + sp['Range']);
      if (sp['Properties']) a.push(sp['Properties']);
    } else if (e.t === 'Armor') {
      a.push((sp['Armor Type'] || '') + ' ' + (sp['Armor Category'] || ''));
      if (sp['Armor Bonus']) a.push('방어 +' + sp['Armor Bonus']);
      if (sp['Check'] && sp['Check'] !== '-') a.push('판정 ' + sp['Check']);
      if (sp['Speed'] && sp['Speed'] !== '-') a.push('이동 ' + sp['Speed']);
    } else {
      if (sp['Level']) a.push(sp['Level'] + '레벨');
      if (e.t === 'Gear' && implGroup(e)) a.push('일반 도구 · +0');
      a.push(sp['Enhancement'] || mit(e) || '');
    }
    return a.filter(Boolean).join(' · ');
  }
  /* 시트의 장비 칸: 자리별 카드. 갑옷 · 무기는 본체와 마법을 한 장에 묶는다 */
  var GEAR_KIND = {
    body: ['armor', '갑옷'],
    main: ['weapon', '주 무기'],
    off: ['shield', '방패 · 보조 손'],
    impl: ['impl', '도구'],
    head: ['slot', '머리'],
    neck: ['slot', '목'],
    arms: ['slot', '팔'],
    hands: ['slot', '손'],
    waist: ['slot', '허리'],
    feet: ['slot', '발'],
    ring1: ['slot', '반지'],
    ring2: ['slot', '반지'],
    tattoo: ['slot', '문신']
  };
  function gearHtml(ch, r) {
    var q = ch.eq || {},
      used = {},
      tiles = [],
      T = ch.tr || {},
      name = function (e) {
        return (T[e.id] && T[e.id].n) || e.n;
      };
    var chips = function (e) {
      var sp = e.sp || {},
        a = [];
      if (e.t === 'Weapon') {
        if (sp['Damage']) a.push(['피해', sp['Damage']]);
        if (sp['Proficiency Bonus']) a.push(['숙련', '+' + sp['Proficiency Bonus']]);
        if (sp['Range']) a.push(['사거리', sp['Range']]);
        if (sp['Group']) a.push(['', gsub(sp['Group'])]);
        if (sp['Properties']) a.push(['', gsub(sp['Properties'])]);
      } else if (e.t === 'Armor') {
        if (sp['Armor Bonus']) a.push(['방어', '+' + sp['Armor Bonus']]);
        else if (sp['Shield Bonus']) a.push(['방어', '+' + sp['Shield Bonus']]);
        if (sp['Check'] && sp['Check'] !== '0' && sp['Check'] !== '-') a.push(['판정', sp['Check']]);
        if (sp['Speed'] && sp['Speed'] !== '0' && sp['Speed'] !== '-') a.push(['이동', sp['Speed']]);
      } else {
        if (sp['Enhancement']) a.push(['', glossAuto ? gsub(sp['Enhancement']) : sp['Enhancement']]);
        if (sp['Critical']) a.push(['치명타', sp['Critical']]);
      }
      return a;
    };
    var skey = '',
      tile = function (kind, slot, base, magic, crit) {
        var top = magic || base,
          lv = magic && magic.sp && magic.sp['Level'],
          plus = magic ? plusN(magic) : 0,
          cs = (base ? chips(base) : []).concat(magic && magic !== base ? chips(magic) : []);
        if (!cs.length && base && !magic) {
          var l = eqLine(base);
          if (l) cs.push(['', l]);
        }
        tiles.push(
          '<div class="gtile ' +
            kind +
            (magic ? ' magic' : '') +
            '"' +
            (ch === cur && skey ? ' data-gkey="' + skey + '"' : '') +
            '><div class="gt-h"><span class="gt-slot">' +
            slot +
            '</span>' +
            (lv ? '<span class="gt-lv">' + esc(lv) + '레벨</span>' : '') +
            '</div>' +
            '<div class="gt-n" data-el="' +
            esc(top.id) +
            '">' +
            (plus ? '<i class="gt-plus">+' + plus + '</i>' : '') +
            '<b>' +
            esc(name(top)) +
            '</b></div>' +
            (magic && base && magic !== base ? '<div class="gt-base" data-el="' + esc(base.id) + '">' + esc(name(base)) + '</div>' : '') +
            '<div class="gt-c">' +
            cs
              .map(function (c) {
                return '<span>' + (c[0] ? '<small>' + c[0] + '</small> ' : '') + esc(c[1]) + '</span>';
              })
              .join('') +
            (crit || '') +
            '</div></div>'
        );
      };
    /* 무기 · 갑옷 · 목이 중심 자리: 한 줄씩 먼저, 그 아래에 나머지와 소지금 */
    var st = D4EHouse.setOf(ch.set || '') || {},
      min = +st.minEnh || 0,
      E_ = function (k) {
        return db.byId[q[k]];
      },
      take = function (kind, slot, bk, mk) {
        var b = E_(bk),
          m = mk && E_(mk);
        skey = bk + (mk ? ',' + mk : '');
        if (!b && !m) return -1;
        if (b) used[b.id] = 1;
        if (m) used[m.id] = 1;
        if (b && b.t === 'Magic Item' && !m) {
          m = b;
          b = null;
        }
        tile(kind, slot, b, m, ch === cur && (kind === 'weapon' || bk === 'impl') ? critField(ch, bk, m, inherentPlus(r)) : '');
        return m ? plusN(m) : -1;
      }; /* -1 = 마법 물품 없음(최소 강화 규칙은 마법 물품을 살 때만 해당) */
    var row = function (label, kind, fill) {
      var n0 = tiles.length,
        plus = fill(),
        mine = tiles.splice(n0),
        has = mine.length > 0,
        magic = plus >= 0,
        ok = !min || plus >= min;
      return (
        '<div class="gmain ' +
        kind +
        (has ? '' : ' empty') +
        '"' +
        (ch === cur ? ' data-gslot="' + label + '" title="눌러서 고르기 · 바꾸기"' : '') +
        '><div class="gm-l"><b>' +
        label +
        '</b>' +
        (has && plus > 0 ? '<i>+' + plus + '</i>' : '') +
        '</div><div class="gm-c">' +
        (has ? mine.join('') : '<span class="gm-none">비어 있음</span>') +
        '</div>' +
        (min && magic ? '<div class="gm-s ' + (ok ? 'ok' : 'no') + '">' + (ok ? '✓ +' + min + ' 이상' : '+' + min + ' 이상 필요') + '</div>' : '') +
        '</div>'
      );
    };
    var mains =
      row('무기', 'weapon', function () {
        var a = take('weapon', '주 무기', 'main', 'mainM'),
          b = take('impl', '도구', 'impl', 'implM');
        return Math.max(a, b);
      }) +
      row('갑옷', 'armor', function () {
        return take('armor', '갑옷', 'body', 'bodyM');
      }) +
      row('목', 'slot', function () {
        return take('slot', '목', 'neck');
      });
    [['off', 'offM'], ['head'], ['arms'], ['hands'], ['waist'], ['feet'], ['ring1'], ['ring2'], ['tattoo']].forEach(function (pr) {
      var k = GEAR_KIND[pr[0]],
        e = E_(pr[0]);
      if (pr[0] === 'off' && e && e.t === 'Weapon') k = ['weapon', '보조 손'];
      take(k[0], k[1], pr[0], pr[1]);
    });
    skey = 'other';
    (r.worn || []).forEach(function (e) {
      if (!used[e.id] && !D4EArma.is(e)) tile('etc', '소지품', e.t === 'Magic Item' ? null : e, e.t === 'Magic Item' ? e : null);
    });
    var gold = '';
    if (st.gold) {
      var spent = 0;
      (r.worn || []).forEach(function (e) {
        if (e.t === 'Magic Item') spent += +((e.sp || {})['Gold'] || 0);
      });
      gold =
        '<div class="ggold' +
        (spent > st.gold ? ' bad' : '') +
        '"><span><small>소지금</small><b>' +
        (st.gold - spent).toLocaleString() +
        '</b> gp</span><span class="gg-bar"><i style="width:' +
        Math.min(100, Math.round((spent / st.gold) * 100)) +
        '%"></i></span><span class="hint">' +
        Number(st.gold).toLocaleString() +
        ' 중 ' +
        spent.toLocaleString() +
        ' 사용</span></div>';
    }
    var addBar =
      ch === cur
        ? '<div class="gadd"><button class="mini ghost" data-gadd="off,offM">방패 · 보조 손</button><button class="mini ghost" data-gadd="head">머리</button><button class="mini ghost" data-gadd="arms">팔</button><button class="mini ghost" data-gadd="hands">손</button><button class="mini ghost" data-gadd="waist">허리</button><button class="mini ghost" data-gadd="feet">발</button><button class="mini ghost" data-gadd="ring1">반지 1</button><button class="mini ghost" data-gadd="ring2">반지 2</button><button class="mini ghost" data-gadd="tattoo">문신</button><button class="mini" data-gadd="other">+ 그 밖의 물품</button></div>'
        : '';
    return (
      '<div class="gmains">' +
      mains +
      armaGearHtml(ch) +
      '</div>' +
      (tiles.length ? '<div class="gtiles">' + tiles.join('') + '</div>' : '') +
      addBar +
      gold
    );
  }
  /* 시트의 장비 칸에서 바로 고르기: keys = 'body,bodyM' 처럼 그 줄에 딸린 자리들 */
  function gearPick(keys) {
    var q = (cur.eq = cur.eq || {}),
      byKey = {};
    EQ_SLOTS.forEach(function (sl) {
      byKey[sl[0]] = sl;
    });
    if (keys === 'arma') {
      armaManage();
      return;
    }
    if (keys === 'other') {
      openSearch(
        '그 밖의 물품 더하기',
        function (x) {
          return [
            {
              label: '더하기',
              fn: function () {
                (q.other = q.other || []).push(x.id);
                syncEquip();
                rebuild();
              }
            }
          ];
        },
        eqList(isOtherItem)
      );
      return;
    }
    var ks = keys.split(',');
    if (ks.length === 1 && !q[ks[0]]) {
      openSlot(ks[0]);
      return;
    }
    /* 자리가 여럿이거나 이미 찬 자리: 무엇을 할지 먼저 묻는다 */
    var box = $('gpick');
    if (!box) {
      box = document.createElement('div');
      box.id = 'gpick';
      box.className = 'mtbox';
      document.body.appendChild(box);
    }
    box.innerHTML =
      '<div class="mtin" style="max-width:420px"><button class="mtx" data-g="x">×</button><h3>장비 고르기</h3><div class="gpl">' +
      ks
        .map(function (k) {
          var e = db.byId[q[k]];
          return (
            '<div><small>' +
            byKey[k][1] +
            '</small><b>' +
            (e ? esc(e.n) : '<span class="hint">비어 있음</span>') +
            '</b><span><button class="mini" data-g="p:' +
            k +
            '">' +
            (e ? '바꾸기' : '고르기') +
            '</button>' +
            (e ? '<button class="mini ghost" data-g="d:' + k + '">빼기</button>' : '') +
            '</span></div>'
          );
        })
        .join('') +
      '</div></div>';
    box.style.display = 'flex';
    box.onclick = function (ev) {
      var g = ev.target.getAttribute && ev.target.getAttribute('data-g');
      if (ev.target === box || g === 'x') {
        box.style.display = 'none';
        return;
      }
      if (!g) return;
      box.style.display = 'none';
      if (g.charAt(0) === 'p') openSlot(g.slice(2));
      else {
        delete q[g.slice(2)];
        syncEquip();
        rebuild();
      }
    };
  }
  var GROW = { '무기': 'main,mainM,impl', '갑옷': 'body,bodyM', '목': 'neck', '아르마': 'arma' };
  function syncEquip() {
    cur.equip = equipIds(cur.eq || {});
  }
  /* 장비 칸(eq) → 찬 것 id 목록. 맵툴 내보내기가 가방의 아르마까지 낀 셈으로 한 번 더 셀 때도 쓴다 */
  function equipIds(q) {
    var ids = [];
    EQ_SLOTS.forEach(function (sl) {
      if (q[sl[0]]) ids.push(q[sl[0]]);
    });
    (q.other || []).concat(q.arma || []).forEach(function (id) {
      ids.push(id);
    });
    return ids;
  }
  var FIGURE =
    '<svg viewBox="0 0 120 260" class="fig" aria-hidden="true"><g fill="currentColor" opacity=".16"><circle cx="60" cy="26" r="18"/><rect x="52" y="42" width="16" height="12" rx="4"/>' +
    '<path d="M30 56h60a10 10 0 0 1 10 10v8H20v-8a10 10 0 0 1 10-10z"/><rect x="34" y="70" width="52" height="66" rx="8"/><rect x="14" y="68" width="16" height="78" rx="8"/><rect x="90" y="68" width="16" height="78" rx="8"/>' +
    '<circle cx="22" cy="154" r="9"/><circle cx="98" cy="154" r="9"/><rect x="36" y="132" width="48" height="16" rx="6"/><rect x="36" y="146" width="21" height="92" rx="9"/><rect x="63" y="146" width="21" height="92" rx="9"/>' +
    '<rect x="30" y="236" width="28" height="14" rx="6"/><rect x="62" y="236" width="28" height="14" rx="6"/></g></svg>';
  var EQ_SIDE = {
    L: ['head', 'neck', 'body', 'bodyM', 'arms', 'hands', 'waist', 'feet'],
    R: ['main', 'mainM', 'off', 'offM', 'impl', 'implM', 'ring1', 'ring2', 'tattoo']
  };
  function renderEquip() {
    var box = $('equip');
    if (!box) return;
    box.innerHTML = '';
    var q = (cur.eq = cur.eq || {});
    if (setNow.gold) {
      var spent = 0,
        low = [];
      (cur.equip || []).forEach(function (id) {
        var e = db.byId[id];
        if (e && e.t === 'Magic Item') spent += +((e.sp || {})['Gold'] || 0);
      });
      [
        ['bodyM', '갑옷'],
        ['mainM', '주 무기'],
        ['neck', '목']
      ].forEach(function (k) {
        var e = db.byId[q[k[0]]],
          m = e && /\+(\d+)\s*$/.exec(e.n);
        if (e && setNow.minEnh && m && +m[1] < setNow.minEnh) low.push(k[1]);
      });
      var g = document.createElement('div');
      g.className = 'gold' + (spent > setNow.gold ? ' bad' : '');
      g.innerHTML =
        '골드 ' +
        Number(setNow.gold).toLocaleString() +
        ' 중 <b>' +
        spent.toLocaleString() +
        '</b> 사용 · ' +
        (setNow.gold - spent).toLocaleString() +
        ' 남음 <span class="hint">마법 물품만 셈 · 비마법 장비는 무료</span>' +
        (low.length ? '<br><span class="hint bad">' + low.join(' · ') + ': +' + setNow.minEnh + ' 이상이어야 해요</span>' : '');
      box.appendChild(g);
    }
    var doll = document.createElement('div');
    doll.className = 'doll';
    var colL = document.createElement('div'),
      mid = document.createElement('div'),
      colR = document.createElement('div');
    colL.className = 'dcol';
    colR.className = 'dcol';
    mid.className = 'dmid';
    mid.innerHTML = FIGURE;
    var byKey = {};
    EQ_SLOTS.forEach(function (sl) {
      byKey[sl[0]] = sl;
    });
    function slot(key) {
      var sl = byKey[key],
        e = db.byId[q[key]],
        d = document.createElement('div');
      d.className = 'slot' + (e ? ' has' : '');
      d.setAttribute('data-slot', key);
      d.innerHTML =
        '<small>' + sl[1] + '</small>' + (e ? '<b>' + esc(e.n) + '</b><i>' + esc(eqLine(e)) + '</i><u title="빼기">×</u>' : '<em>비어 있음</em>');
      d.onclick = function (ev) {
        if (ev.target.tagName === 'U') {
          delete q[key];
          syncEquip();
          rebuild();
          return;
        }
        openSlot(key);
      };
      return d;
    }
    EQ_SIDE.L.forEach(function (k) {
      colL.appendChild(slot(k));
    });
    EQ_SIDE.R.forEach(function (k) {
      colR.appendChild(slot(k));
    });
    var o = document.createElement('div');
    o.className = 'slot other' + ((q.other || []).length ? ' has' : '');
    o.innerHTML = '<small>그 밖의 물품</small>' + ((q.other || []).length ? '' : '<em>신비한 물건 · 소모품 · 일반 장비</em>');
    (q.other || []).forEach(function (id) {
      var e = db.byId[id];
      if (!e) return;
      var c = document.createElement('span');
      c.className = 'chip';
      c.innerHTML = esc(e.n) + '<b title="빼기">×</b>';
      c.onclick = function (ev) {
        ev.stopPropagation();
        if (ev.target.tagName === 'B') {
          q.other = q.other.filter(function (x) {
            return x !== id;
          });
          syncEquip();
          rebuild();
        } else openDetail(e);
      };
      o.appendChild(c);
    });
    o.onclick = function () {
      openSearch(
        '그 밖의 물품 더하기',
        function (x) {
          return [
            {
              label: '더하기',
              fn: function () {
                (q.other = q.other || []).push(x.id);
                syncEquip();
                rebuild();
              }
            }
          ];
        },
        eqList(isOtherItem)
      );
    };
    colR.appendChild(o);
    doll.appendChild(colL);
    doll.appendChild(mid);
    doll.appendChild(colR);
    box.appendChild(doll);
    if (armaShown(cur)) box.appendChild(armaPanel());
  }
  /* 「그 밖의 물품」에 고를 것: 일반 장비 · 자리 없는 마법 물품(아르마는 따로 낀다) */
  function isOtherItem(e) {
    return e.t === 'Gear' || (e.t === 'Magic Item' && !slotOf(e) && !/^(Armor|Weapon|Arma)$/.test(mit(e)) && !IMPL.test(mit(e)));
  }
  function eqList(pred) {
    var out = [];
    ['Armor', 'Weapon', 'Gear', 'Superior Implement', 'Magic Item'].forEach(function (t) {
      (db.byType[t] || []).forEach(function (e) {
        if (pred(e) && !banned(e)) out.push(e);
      });
    });
    out.sort(function (a, b) {
      var la = +((a.sp || {})['Level'] || 0),
        lb = +((b.sp || {})['Level'] || 0);
      var ga = +((a.sp || {})['Gold'] || 0),
        gb = +((b.sp || {})['Gold'] || 0);
      return la - lb || ga - gb || (a.n < b.n ? -1 : 1);
    });
    return out;
  }

