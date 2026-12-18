  /* ── 조각 11_arma.js — 아르마 칸(장비 탭 · 시트 · 요약) ── */
  /* 12-19 망령 「무기/갑옷/목걸이랑 별개의 아르마 시스템」: 낀 아르마는 ch.eq.arma(id 목록), 낄 때 고른 효과 번호는 ch.eq.armaPick[id].
     낀 것은 syncEquip 이 ch.equip 에 넣어 수치 · 패시브 · 아이템 파워가 저절로 붙고 떨어진다. 착용 규칙은 js/arma.js(D4EArma), 만들고 고치는 것은 GM 만 */
  function armaWorn(ch) {
    return ((ch.eq || {}).arma || [])
      .map(function (id) {
        return db.byId[id];
      })
      .filter(Boolean);
  }
  /* 12-19 망령 「맵툴에서도 끼고 빼기」: 가방 = 가졌지만 지금 안 낀 아르마(eq.armaBag, id 목록). 빼면 가방으로 가고, 맵툴 토큰에도 실려 세션 중에 다시 낄 수 있다 */
  function armaBag(ch) {
    var worn = (ch.eq || {}).arma || [];
    return ((ch.eq || {}).armaBag || [])
      .filter(function (id) {
        return worn.indexOf(id) < 0;
      })
      .map(function (id) {
        return db.byId[id];
      })
      .filter(Boolean);
  }
  function armaAll() {
    return (db.byType['Magic Item'] || []).filter(D4EArma.is).sort(function (a, b) {
      return a.n < b.n ? -1 : 1;
    });
  }
  /* 이 세팅에 아르마가 하나도 없으면 칸을 숨긴다(GM 은 첫 아르마를 만들 수 있게 보인다) */
  function armaShown(ch) {
    return armaWorn(ch).length > 0 || (ch === cur && (armaAll().length > 0 || isGM('house')));
  }
  /* 12-19 망령 「슬롯 갯수 편집」: 캐릭터에 더한 슬롯(eq.armaSlots, 빼면 음수) — 전체는 레벨 기본 + 이것 + 낀 아르마의 「슬롯 더함」 */
  function armaAdd(ch) {
    return +((ch.eq || {}).armaSlots || 0);
  }
  function armaMax(ch) {
    return D4EArma.maxOf(ch.level, armaWorn(ch), armaAdd(ch));
  }
  function armaSlotsBy(d) {
    armaDo({ k: 'slots', d: d });
  }
  /* 슬롯 수 옆 설명: 기본 · 더한 것 · 아르마가 늘린 것 */
  function armaMaxNote(ch) {
    var base = D4EArma.slotsFor(ch.level),
      add = armaAdd(ch),
      got = armaMax(ch) - base - add,
      a = ['기본 ' + base + (base > 4 ? ' (11레벨부터)' : '')];
    if (add) a.push('더함 ' + (add > 0 ? '+' : '') + add);
    if (got) a.push('아르마 ' + (got > 0 ? '+' : '') + got);
    return a.join(' · ');
  }
  function armaChosen(ch, e) {
    return e.pick && e.pick[+(((ch.eq || {}).armaPick || {})[e.id] || 0)];
  }
  /* 한 줄 효과: 고른 것 · 늘 켜진 효과 · 파워 · 그 밖 */
  function armaShort(ch, e) {
    var sp = e.sp || {},
      o = armaChosen(ch, e),
      a = [];
    if (o) a.push('고름: ' + o.n);
    if (sp['Property']) a.push(sp['Property']);
    if (sp['Power']) a.push(D4EArma.powerKo(sp['Power']));
    if (sp['Special']) a.push(sp['Special']);
    var s = a.join(' · ').replace(/\s+/g, ' ');
    return s.length > 90 ? s.slice(0, 88) + '…' : s;
  }
  function armaChanged() {
    syncEquip();
    rebuild();
    armaRedraw();
  }
  /* 12-19 망령 「물론 제작기 창으로 보내버리면 안되는거 알지?」: 아르마 칸을 고치는 일은 이 표 한 벌 — 제작기 화면(cur)과 세션 노트(20_from_notes noteArma)가 같이 쓴다.
     x = {k 할 일, id 아르마, i 고른 번호, d 슬롯 ±}. 못 하면 까닭 글을 돌려준다 */
  var ARMA_OPS = {
    on: function (ch, q, x) {
      var e = db.byId[x.id],
        why = e ? D4EArma.blocks(e, armaWorn(ch), ch.level, armaAdd(ch)) : ['없는 아르마예요'];
      if (why.length) return '못 껴요 — ' + why.join(' · ');
      q.arma = (q.arma || []).concat([x.id]);
      armaBagSet(q, x.id, false);
    },
    /* 빼면 가방으로 — 고른 효과(armaPick)도 그대로 두어 다시 낄 때 같은 것 */
    off: function (ch, q, x) {
      q.arma = (q.arma || []).filter(function (y) {
        return y !== x.id;
      });
      armaBagSet(q, x.id, true);
    },
    bag: function (ch, q, x) {
      if (!db.byId[x.id]) return '없는 아르마예요';
      armaBagSet(q, x.id, true);
    },
    drop: function (ch, q, x) {
      armaBagSet(q, x.id, false);
      if (q.armaPick) delete q.armaPick[x.id];
    },
    pick: function (ch, q, x) {
      (q.armaPick = q.armaPick || {})[x.id] = +x.i;
    },
    slots: function (ch, q, x) {
      var n = armaAdd(ch) + x.d;
      if (D4EArma.slotsFor(ch.level) + n < 0) return '슬롯을 더 줄일 수 없어요';
      if (n) q.armaSlots = n;
      else delete q.armaSlots;
    }
  };
  function armaOp(ch, x) {
    var fn = ARMA_OPS[x.k];
    return fn ? fn(ch, (ch.eq = ch.eq || {}), x) || '' : '모르는 일이에요';
  }
  /* 제작기 화면: 지금 캐릭터에 하고 다시 그린다 */
  function armaDo(x) {
    var err = armaOp(cur, x);
    if (err) status(err);
    else armaChanged();
  }
  function armaWear(id) {
    armaDo({ k: 'on', id: id });
  }
  function armaTakeOff(id) {
    armaDo({ k: 'off', id: id });
  }
  function armaBagDrop(id) {
    armaDo({ k: 'drop', id: id });
  }
  function armaBagSet(q, id, on) {
    var bag = (q.armaBag || []).filter(function (x) {
      return x !== id;
    });
    if (on) bag.push(id);
    if (bag.length) q.armaBag = bag;
    else delete q.armaBag;
  }
  function armaChoose(id, i) {
    armaDo({ k: 'pick', id: id, i: i });
  }
  /* 고르는 창의 단추: 낀 것은 빼기, 못 끼는 것은 까닭, GM 은 고치기 */
  function armaActs(e) {
    var worn = armaWorn(cur),
      acts = [];
    if (worn.indexOf(e) >= 0)
      acts.push({
        label: '빼기',
        fn: function () {
          armaTakeOff(e.id);
        }
      });
    else acts.push(armaWearAct(e, worn));
    if (worn.indexOf(e) < 0 && armaBag(cur).indexOf(e) < 0)
      acts.push({
        label: '가방에 넣기',
        ghost: true,
        fn: function () {
          armaDo({ k: 'bag', id: e.id });
        }
      });
    if (isGM('house'))
      acts.push({
        label: '고치기 (GM)',
        ghost: true,
        fn: function () {
          D4EArma.edit(e);
        }
      });
    return acts;
  }
  function armaWearAct(e, worn) {
    var why = D4EArma.blocks(e, worn, cur.level, armaAdd(cur));
    if (why.length) return { label: '못 껴요 — ' + why.join(' · '), ghost: true, fn: armaRedraw };
    return {
      label: '끼기',
      fn: function () {
        armaWear(e.id);
      }
    };
  }
  function armaPickOpen() {
    openSearch('아르마 끼기 — 낄 수 없는 것은 까닭이 보여요', armaActs, armaAll());
  }
  /* 아르마 그림(있으면): 카드 · 단추 · 시트 칸이 같이 쓴다 */
  function armaPic(e, cls) {
    return e.img ? '<img class="' + cls + '" src="' + esc(e.img) + '" alt="" loading="lazy">' : '';
  }
  function armaCardHtml(e) {
    var pick = (e.pick || [])
      .map(function (o, i) {
        var on = armaChosen(cur, e) === o;
        return '<option value="' + i + '"' + (on ? ' selected' : '') + '>' + esc(o.n) + '</option>';
      })
      .join('');
    return (
      '<div class="ar-card' +
      (e.img ? ' pic' : '') +
      '">' +
      armaPic(e, 'ar-pic') +
      '<span class="ar-part">' +
      esc(D4EArma.partOf(e) || '부위 없음') +
      '</span><b data-el="' +
      esc(e.id) +
      '">' +
      esc(e.n) +
      '</b>' +
      (pick ? '<select data-arma-pick="' + esc(e.id) + '" title="낄 때 고르는 효과">' + pick + '</select>' : '') +
      '<button class="mini ghost" data-arma-off="' +
      esc(e.id) +
      '">빼기</button><small>' +
      esc(armaShort(cur, e)) +
      '</small></div>'
    );
  }
  /* 슬롯 칸: 찬 만큼 채운 네모 */
  function armaPips(used, max) {
    var a = [];
    for (var i = 0; i < Math.max(used, max); i++) a.push('<i class="' + (i < used ? (i < max ? 'on' : 'over') : '') + '"></i>');
    return '<span class="ar-pips" aria-hidden="true">' + a.join('') + '</span>';
  }
  function armaPanelHtml() {
    var worn = armaWorn(cur),
      max = armaMax(cur),
      used = D4EArma.usedOf(worn),
      bad = D4EArma.problems(worn, cur.level, armaAdd(cur));
    return (
      '<div class="ar-h"><b>아르마</b>' +
      armaPips(used, max) +
      '<span class="ar-n' +
      (used > max ? ' bad' : '') +
      '">' +
      used +
      ' / ' +
      max +
      ' 슬롯</span>' +
      armaSlotBtns() +
      '<span class="hint">' +
      esc(armaMaxNote(cur)) +
      ' · 같은 부위는 하나만</span></div><div class="ar-list">' +
      (worn.length ? worn.map(armaCardHtml).join('') : '<p class="hint">아직 낀 아르마가 없어요. 아래에서 눌러 끼워요.</p>') +
      '</div>' +
      (bad.length ? '<p class="hint bad">' + bad.map(esc).join('<br>') + '</p>' : '') +
      armaBagHtml(worn) +
      armaShelfHtml(worn) +
      armaActsHtml()
    );
  }
  function armaSlotBtns() {
    var tip = '이 캐릭터의 전체 슬롯을 늘리거나 줄여요 (보상 · 특전 등)';
    return (
      '<span class="ar-adj" title="' +
      tip +
      '"><button class="mini ghost" data-arma="less" aria-label="슬롯 하나 줄이기">−</button>' +
      '<button class="mini ghost" data-arma="more" aria-label="슬롯 하나 늘리기">+</button></span>'
    );
  }
  /* 12-19 망령 「조작 편의성이랑 ui 개선도 미리미리」: 고르는 창을 거치지 않고 부위별 단추를 한 번 눌러 낀다. 못 끼는 것은 흐리게, 까닭은 단추 위 글로 */
  function armaShelfHtml(worn) {
    var bag = armaBag(cur),
      rest = armaAll().filter(function (e) {
        return worn.indexOf(e) < 0 && bag.indexOf(e) < 0;
      });
    if (!rest.length) return '';
    var groups = D4EArma.PARTS.concat(['']).map(function (p) {
      var es = rest.filter(function (e) {
        return D4EArma.partOf(e) === p || (!p && D4EArma.PARTS.indexOf(D4EArma.partOf(e)) < 0);
      });
      return es.length
        ? '<div class="ar-g"><small>' + esc(p || '그 밖') + '</small><span>' + es.map(armaChipHtml(worn)).join('') + '</span></div>'
        : '';
    });
    return '<div class="ar-shelf"><small class="hint">눌러서 끼기</small>' + groups.join('') + '</div>';
  }
  /* 가방 줄: 누르면 끼기, × 는 가방에서 꺼내기(가진 것에서 지움) */
  function armaBagHtml(worn) {
    var bag = armaBag(cur);
    if (!bag.length) return '';
    var chip = armaChipHtml(worn);
    return (
      '<div class="ar-bag"><small class="hint">가방 — 빼 둔 아르마 · 맵툴 토큰에도 실려 세션 중에 끼고 뺄 수 있어요</small><span>' +
      bag
        .map(function (e) {
          return (
            '<span class="ar-bagi">' +
            chip(e) +
            '<button class="mini ghost" data-arma-bagdel="' +
            esc(e.id) +
            '" title="가방에서 지우기" aria-label="' +
            esc(e.n) +
            ' 가방에서 지우기">×</button></span>'
          );
        })
        .join('') +
      '</span></div>'
    );
  }
  function armaChipHtml(worn) {
    return function (e) {
      var why = D4EArma.blocks(e, worn, cur.level, armaAdd(cur));
      var tip = why.length ? '못 껴요 — ' + why.join(' · ') : armaShort(cur, e) || D4EArma.line(e);
      return (
        '<button class="ar-chip' +
        (why.length ? ' no' : '') +
        '" data-arma-on="' +
        esc(e.id) +
        '" title="' +
        esc(tip) +
        '">' +
        armaPic(e, 'ar-ico') +
        esc(e.n) +
        '</button>'
      );
    };
  }
  function armaActsHtml() {
    var gm = isGM('house');
    return (
      '<div class="ar-acts"><button class="mini ghost" data-arma="add">찾아서 보기 · 끼기</button>' +
      (gm ? '<button class="mini ghost" data-arma="new">새 아르마 만들기 (GM)</button>' : '') +
      (gm
        ? '<button class="mini ghost" data-arma="seed" title="맵툴 캠페인의 아르마 카드 23장을 이 세팅에 넣어요">대투기장 카드 들여오기 (GM)</button>'
        : '') +
      '</div>'
    );
  }
  function armaPanelClick(ev) {
    var t = ev.target,
      act = t.getAttribute('data-arma'),
      off = t.getAttribute('data-arma-off'),
      on = t.getAttribute('data-arma-on'),
      bagDel = t.getAttribute('data-arma-bagdel'),
      el = t.getAttribute('data-el');
    if (act === 'add' || el) armaAside();
    if (act === 'add') armaPickOpen();
    else if (act === 'new') D4EArma.edit();
    else if (act === 'seed') D4EArma.importSeed(cur.set);
    else if (act === 'more' || act === 'less') armaSlotsBy(act === 'more' ? 1 : -1);
    else if (on) armaWear(on);
    else if (bagDel) armaBagDrop(bagDel);
    else if (off) armaTakeOff(off);
    else if (el) openDetail(db.byId[el]);
  }
  /* 시트 창(armaBox)은 고르는 창(#modal)보다 위에 뜨므로, 고르는 동안 잠깐 내려 두고 끼고 나면 다시 띄운다 */
  var armaBack = false;
  function armaAside() {
    var box = $('armaBox');
    armaBack = !!box && box.style.display === 'flex';
    if (armaBack) box.style.display = 'none';
  }
  /* 장비 탭 · 시트의 창이 같이 쓰는 아르마 칸 */
  function armaPanel() {
    var d = document.createElement('div');
    d.className = 'arma';
    d.innerHTML = armaPanelHtml();
    d.onclick = armaPanelClick;
    d.onchange = function (ev) {
      var id = ev.target.getAttribute('data-arma-pick');
      if (id) armaChoose(id, ev.target.value);
    };
    return d;
  }
  /* 시트의 아르마 줄을 누르면 뜨는 창 */
  function armaManage() {
    var box = $('armaBox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'armaBox';
      box.className = 'mtbox';
      box.innerHTML = '<div class="mtin" style="max-width:560px"><button class="mtx" data-g="x">×</button><div id="armaIn"></div></div>';
      box.onclick = function (ev) {
        if (ev.target === box || ev.target.getAttribute('data-g') === 'x') box.style.display = 'none';
      };
      document.body.appendChild(box);
    }
    $('armaIn').innerHTML = '';
    $('armaIn').appendChild(armaPanel());
    box.style.display = 'flex';
  }
  function armaRedraw() {
    var box = $('armaBox');
    if (armaBack || (box && box.style.display === 'flex')) armaManage();
    armaBack = false;
  }
  /* 시트의 장비 칸: 무기 · 갑옷 · 목 아래에 한 줄 */
  function armaGearHtml(ch) {
    if (!armaShown(ch)) return '';
    var worn = armaWorn(ch),
      max = armaMax(ch),
      tiles = worn.map(function (e) {
        return (
          '<div class="gtile arma"><div class="gt-h"><span class="gt-slot">' +
          esc(D4EArma.partOf(e) || '아르마') +
          '</span></div><div class="gt-n" data-el="' +
          esc(e.id) +
          '">' +
          armaPic(e, 'gt-pic') +
          '<b>' +
          esc(e.n) +
          '</b></div><div class="gt-c"><span>' +
          esc(armaShort(ch, e)) +
          '</span></div></div>'
        );
      });
    return (
      '<div class="gmain arma' +
      (worn.length ? '' : ' empty') +
      '"' +
      (ch === cur ? ' data-gslot="아르마" title="눌러서 끼기 · 빼기"' : '') +
      '><div class="gm-l"><b>아르마</b><i>' +
      D4EArma.usedOf(worn) +
      '/' +
      max +
      '</i></div><div class="gm-c">' +
      (worn.length ? tiles.join('') : '<span class="gm-none">비어 있음</span>') +
      '</div></div>'
    );
  }
  /* 세션 노트의 아르마 목록(GM)에서 여는 창: id = 'new' 면 새 아르마. 다른 세팅의 아르마도 문서 그대로 연다 */
  function openNoteArma(id, set) {
    var el = id === 'new' ? null : D4EHouse.elOf(id) || db.byId[id];
    if (id !== 'new' && !el) {
      status('그 아르마를 찾지 못했어요');
      return;
    }
    D4EArma.edit(el, set);
  }
  /* 요약(세션 노트가 읽는 sum.arma): 슬롯과 낀 것 — {max, used, add 더한 슬롯, list: [{id, n 이름, p 부위, s 슬롯, t 한 줄 효과, i 그림 주소}]} */
  function armaSum(ch) {
    var worn = armaWorn(ch);
    if (!worn.length) return undefined;
    return {
      max: armaMax(ch),
      used: D4EArma.usedOf(worn),
      add: armaAdd(ch) || undefined,
      list: worn.map(function (e) {
        var o = { id: e.id, n: e.n, p: D4EArma.partOf(e), s: D4EArma.costOf(e), t: armaShort(ch, e) };
        /* 그림 주소(저장소 그림 img/arma/… · 그림 저장소 주소)만 — 문서에 넣은 그림(data:)은 요약을 무겁게 하니 빼고 노트가 하우스룰에서 찾는다 */
        if (e.img && !/^data:/.test(e.img)) o.i = e.img;
        return o;
      })
    };
  }
  /* 12-19 망령 「맵툴에 적용 되는지도 체크하고 맵툴 기능도」: 토큰의 ar4e — 맵툴(Lib:4E ar_do)이 끼고 뺄 때 읽는 규칙 · 수치.
     {max 레벨 기본 + 더한 슬롯, x 내보낼 때 이미 들어간 수치 합, list: [{id, n, p 부위, s 슬롯, add 늘리는 슬롯, ban, two, lv, t 한 줄, b 수치, im 맵툴 그림 주소, pk 고르는 것, pi 고른 번호, on}], bag 가방 것의 파워 · 보정}
     파워 · 패시브 단추 번호는 mt.js newPack 이 붙인다 */
  function armaMtOf(ch) {
    var worn = armaWorn(ch),
      bag = armaBag(ch);
    if (!worn.length && !bag.length) return undefined;
    var list = worn
      .map(function (e) {
        return armaMtItem(ch, e, 1);
      })
      .concat(
        bag.map(function (e) {
          return armaMtItem(ch, e, 0);
        })
      );
    return {
      max: D4EArma.slotsFor(ch.level) + armaAdd(ch),
      x: D4EArma.totalsOf(
        list
          .filter(function (it) {
            return it.on;
          })
          .map(armaMtBonus)
      ),
      list: list,
      bag: armaBagRun(ch, bag)
    };
  }
  function armaMtItem(ch, e, on) {
    var o = {
      id: e.id,
      n: e.n,
      p: D4EArma.partOf(e),
      s: D4EArma.costOf(e),
      add: D4EArma.addOf(e),
      ban: D4EArma.listOf(e, '착용 불가 부위'),
      two: D4EArma.listOf(e, '부위 2개'),
      lv: +((e.sp || {})['Level'] || 0),
      t: armaShort(ch, e),
      b: D4EArma.bonusesOf(e.r),
      on: on
    };
    if (D4EArma.mtImgOf(e)) o.im = D4EArma.mtImgOf(e);
    if (e.pick && e.pick.length) {
      o.pk = e.pick.map(function (x) {
        return { n: x.n, b: D4EArma.bonusesOf(x.r) };
      });
      o.pi = Math.min(+(((ch.eq || {}).armaPick || {})[e.id] || 0), e.pick.length - 1);
    }
    return o;
  }
  function armaMtBonus(it) {
    return it.b.concat(it.pk ? it.pk[it.pi].b : []);
  }
  /* 가방의 아르마도 파워 · 패시브 · 상시 보정을 토큰에 실어 둔다(꺼 둔 채로): 가방 것까지 낀 셈으로 한 번 더 세어 그 아르마 몫만 가져온다 */
  function armaBagRun(ch, bag) {
    if (!bag.length) return { powers: [], pm: [], tr: [] };
    var ids = bag.map(function (e) {
        return e.id;
      }),
      eq = Object.assign({}, ch.eq, { arma: ((ch.eq || {}).arma || []).concat(ids) }),
      ch2 = Object.assign({}, ch, { eq: eq, equip: equipIds(eq) }),
      d = mtData(ch2, E.build(db, ch2), true),
      mine = function (x) {
        return ids.indexOf(x.ar) >= 0;
      };
    return {
      powers: d.powers.filter(mine).map(function (p) {
        return Object.assign(p, { off: 1 });
      }),
      pm: JSON.parse(d.props.pm4e).filter(mine),
      tr: JSON.parse(d.props.tr4e).filter(mine)
    };
  }
  /* 세션 노트가 자기 화면에 그리는 아르마 칸 — 낀 것 · 가방 · 낄 수 있는 것(못 끼면 까닭), 슬롯 */
  function armaModel(ch) {
    var worn = armaWorn(ch),
      bag = armaBag(ch),
      card = function (e) {
        var o = { id: e.id, n: e.n, p: D4EArma.partOf(e), t: armaShort(ch, e), line: D4EArma.line(e) };
        if (e.img && !/^data:/.test(e.img)) o.i = e.img;
        return o;
      },
      withWhy = function (e) {
        return Object.assign(card(e), { why: D4EArma.blocks(e, worn, ch.level, armaAdd(ch)) });
      };
    return {
      used: D4EArma.usedOf(worn),
      max: armaMax(ch),
      note: armaMaxNote(ch),
      bad: D4EArma.problems(worn, ch.level, armaAdd(ch)),
      worn: worn.map(function (e) {
        var o = card(e),
          c = armaChosen(ch, e);
        if (e.pick && e.pick.length) {
          o.picks = e.pick.map(function (x) {
            return x.n;
          });
          o.pi = e.pick.indexOf(c);
        }
        return o;
      }),
      bag: bag.map(withWhy),
      shelf: armaAll()
        .filter(function (e) {
          return worn.indexOf(e) < 0 && bag.indexOf(e) < 0;
        })
        .map(withWhy)
    };
  }
