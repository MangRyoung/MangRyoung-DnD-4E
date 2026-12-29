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
  /* 12-29 망령 「마을 성장 보상은 아르마 강화/추가로 할 것 같아」: 보상 전용(D4EArma.isReward)은 GM 이 주거나 세션 노트의 대장간에서 만들어야 가방에 들어간다 — 고르기 목록 · 맵툴 가방에는 가진 사람에게만 */
  function armaFree(gm) {
    return armaAll().filter(function (e) {
      return gm || !D4EArma.isReward(e);
    });
  }
  /* 이 세팅에 아르마가 하나도 없으면 칸을 숨긴다(GM 은 첫 아르마를 만들 수 있게 보인다).
     12-22 망령 「웹툴에서 슬롯 조절은 왜 안되고」: 팀 시트에서도 주인 · GM(ch.can)이면 낀 것이 없어도 보인다 */
  function armaShown(ch) {
    return armaWorn(ch).length > 0 || (armaCan(ch) && (armaFree().length > 0 || armaBag(ch).length > 0 || isGM('house')));
  }
  function armaCan(ch) {
    return ch === cur || !!ch.can;
  }
  /* 12-19 망령 「슬롯 갯수 편집」: 캐릭터에 더한 슬롯(eq.armaSlots, 빼면 음수) — 전체는 레벨 기본 + 이것 + 낀 아르마의 「슬롯 더함」 */
  function armaAdd(ch) {
    return +((ch.eq || {}).armaSlots || 0);
  }
  function armaMax(ch) {
    return D4EArma.maxOf(ch.level, armaWorn(ch), armaAdd(ch));
  }
  /* 슬롯 수 옆 설명: 기본 · 더한 것 · 아르마가 늘린 것 */
  function armaMaxNote(ch) {
    var base = D4EArma.slotsFor(ch.level),
      add = armaAdd(ch),
      got = armaMax(ch) - base - add,
      a = ['기본 ' + base + (base > 4 ? ' (11레벨부터)' : '')];
    if (add) a.push('더함 ' + (add > 0 ? '+' : '') + add);
    if (got) a.push(D4EArmaKind.term('아르마 ') + (got > 0 ? '+' : '') + got);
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
     x = {k 할 일(on · off · swap · bag · drop · up · pick · slots), id 아르마, from 강화 전 아르마, i 고른 번호, d 슬롯 ±}. 못 하면 까닭 글을 돌려준다 */
  var ARMA_OPS = {
    on: function (ch, q, x) {
      var e = db.byId[x.id],
        why = e ? D4EArma.blocks(e, armaWorn(ch), ch.level, armaAdd(ch)) : [D4EArmaKind.term('없는 아르마예요')];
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
    /* 12-21: 바꿔 끼기 — 같은 부위의 낀 것(armaSwapFor)을 가방으로 보내고 낀다 */
    swap: function (ch, q, x) {
      var e = db.byId[x.id],
        out = e && armaSwapFor(ch, e);
      if (!out) return '바꿔 낄 수 없어요';
      q.arma = (q.arma || [])
        .filter(function (y) {
          return y !== out.id;
        })
        .concat([x.id]);
      armaBagSet(q, out.id, true);
      armaBagSet(q, x.id, false);
    },
    bag: function (ch, q, x) {
      if (!db.byId[x.id]) return D4EArmaKind.term('없는 아르마예요');
      armaBagSet(q, x.id, true);
    },
    drop: function (ch, q, x) {
      armaBagSet(q, x.id, false);
      if (q.armaPick) delete q.armaPick[x.id];
    },
    /* 12-29: 강화 — 가진 것(from)을 강화판(id)으로 바꾼다. 끼고 있었으면 그 자리에 끼운 채로, 고른 번호도 물려준다 */
    up: function (ch, q, x) {
      var e = db.byId[x.id],
        worn = (q.arma || []).indexOf(x.from),
        picks = q.armaPick || {};
      if (!e) return D4EArmaKind.term('없는 아르마예요');
      if (worn < 0 && (q.armaBag || []).indexOf(x.from) < 0) return D4EArmaKind.term('강화할 아르마를 가지고 있지 않아요');
      if (picks[x.from] != null) {
        picks[x.id] = picks[x.from];
        delete picks[x.from];
      }
      armaBagSet(q, x.from, false);
      if (worn >= 0) q.arma[worn] = x.id;
      else armaBagSet(q, x.id, true);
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
  /* 12-21 망령 「ui/작동/조작/추가나 편집 모두 개선」: 같은 부위가 찼을 때 「못 껴요」 대신 그것과 바꿔 낀다(뺀 것은 가방으로).
     같은 부위의 낀 것 하나만 빼면 낄 수 있을 때 그 하나 — 「같이 못 끼는 부위」처럼 다른 부위를 빼야 하는 것은 바꾸지 않는다. 없으면 null */
  function armaSwapFor(ch, e) {
    var worn = armaWorn(ch),
      part = D4EArma.partOf(e),
      same = worn.filter(function (w) {
        var rest = worn.filter(function (x) {
          return x !== w;
        });
        return part && D4EArma.partOf(w) === part && !D4EArma.blocks(e, rest, ch.level, armaAdd(ch)).length;
      });
    return same.length === 1 ? same[0] : null;
  }
  /* 이 아르마를 지금 낄 수 있는지: {why 못 끼는 까닭들, swap 바꿔 낄 상대(있으면)} */
  function armaStateOf(ch, e) {
    var why = D4EArma.blocks(e, armaWorn(ch), ch.level, armaAdd(ch));
    return { why: why, swap: why.length ? armaSwapFor(ch, e) : null };
  }
  function armaWear(id) {
    var e = db.byId[id],
      out = e && armaStateOf(cur, e).swap;
    armaDo({ k: out ? 'swap' : 'on', id: id });
    if (out && armaWorn(cur).indexOf(e) >= 0) status('바꿔 꼈어요: 「' + out.n + '」 → 「' + e.n + '」 · 뺀 것은 가방에 있어요');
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
  /* 아르마 그림(있으면): 카드 · 단추 · 시트 칸이 같이 쓴다 */
  function armaPic(e, cls) {
    return e.img ? '<img class="' + cls + '" src="' + esc(e.img) + '" alt="" loading="lazy">' : '';
  }
  /* 12-21: 부위 딱지 — 카드 보기(js/arma_card.js)와 같은 부위 색 */
  function armaPartTag(e) {
    return '<span class="ar-part" style="--pc:' + D4EArmaCard.colorOf(e) + '">' + esc(D4EArma.partOf(e) || '부위 없음') + '</span>';
  }
  /* 12-21: 낀 아르마의 효과를 종류별 줄로 — [{k 딱지, t 글}]. 한 줄로 줄인 것은 armaShort(요약 · 맵툴이 읽는다) */
  function armaBits(ch, e) {
    var sp = e.sp || {},
      stats = D4EArma.statsKo(e),
      a = [];
    if (stats) a.push({ k: '수치', t: stats });
    if (sp['Property']) a.push({ k: '늘', t: sp['Property'] });
    D4EArma.powersKo(sp['Power']).forEach(function (p) {
      a.push({ k: p.useKo + ' · ' + p.actKo, t: p.text });
    });
    if (D4EArmaGrant.idsOf(e).length) a.push({ k: '붙은 파워', t: D4EArmaGrant.namesOf(e).join(' · ') });
    if (sp['Special']) a.push({ k: '그 밖', t: sp['Special'] });
    return a;
  }
  function armaPickSelect(e) {
    if (!e.pick || !e.pick.length) return '';
    var opts = e.pick
      .map(function (o, i) {
        return '<option value="' + i + '"' + (armaChosen(cur, e) === o ? ' selected' : '') + '>' + esc(o.n) + '</option>';
      })
      .join('');
    return (
      '<label class="ar-pk">고름 <select data-arma-pick="' +
      esc(e.id) +
      '" title="낄 때 고르는 효과 — 언제든 바꿀 수 있어요">' +
      opts +
      '</select></label>'
    );
  }
  function armaCardHtml(e) {
    var bits = armaBits(cur, e)
      .map(function (b) {
        return '<li><i>' + esc(b.k) + '</i><span>' + esc(b.t) + '</span></li>';
      })
      .join('');
    return (
      '<div class="ar-card' +
      (e.img ? ' pic' : '') +
      '" style="--pc:' +
      D4EArmaCard.colorOf(e) +
      '">' +
      armaPic(e, 'ar-pic') +
      '<div class="ar-card-m"><div class="ar-card-h">' +
      armaPartTag(e) +
      '<b data-arma-card="' +
      esc(e.id) +
      '" title="눌러서 카드 보기">' +
      esc(e.n) +
      '</b>' +
      armaPickSelect(e) +
      '<button class="mini ghost" data-arma-off="' +
      esc(e.id) +
      '" title="빼서 가방에 넣어요">빼기</button></div>' +
      (bits ? '<ul class="ar-bits">' + bits + '</ul>' : '') +
      '</div></div>'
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
      D4EArmaKind.term('<div class="ar-h"><b>아르마</b>') +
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
      (worn.length ? worn.map(armaCardHtml).join('') : D4EArmaKind.term('<p class="hint">아직 낀 아르마가 없어요. 아래에서 눌러 끼워요.</p>')) +
      '</div>' +
      (bad.length ? '<p class="hint bad">' + bad.map(esc).join('<br>') + '</p>' : '') +
      armaBagHtml() +
      armaShelfHtml() +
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
  /* 12-21: 아래 선반을 보는 꼴 — q 찾는 글, list 효과 글이 같이 보이는 목록(끄면 단추만 · 브라우저가 기억한다).
     12-22: kind 분류 · pw 누르는 파워가 있는 것만 · can 지금 낄 수 있는 것만 */
  var armaView = { q: '', kind: '', pw: false, can: false, list: armaListPref() };
  function armaListPref(set) {
    try {
      if (set != null) localStorage.setItem('d4e_arma_list', set ? '1' : '');
      return localStorage.getItem('d4e_arma_list') === '1';
    } catch (err) {
      return !!set;
    }
  }
  /* 선반에 놓일 것: 가졌거나 낀 것을 뺀 나머지 중 찾는 글에 맞는 것 */
  function armaRest() {
    var worn = armaWorn(cur),
      bag = armaBag(cur);
    return armaFree(isGM('house')).filter(function (e) {
      return worn.indexOf(e) < 0 && bag.indexOf(e) < 0;
    });
  }
  /* 분류 말고 거르는 것(찾는 글 · 파워 · 낄 수 있는 것) — 분류 단추의 개수도 이것으로 센다 */
  function armaFound(list) {
    var q = lc(armaView.q.trim());
    return list.filter(function (e) {
      if (armaView.pw && !D4EArma.hasPower(e)) return false;
      if (armaView.can && armaBlocked(e)) return false;
      return !q || lc([e.n, D4EArma.partOf(e), D4EArma.kindOf(e), armaShort(cur, e), D4EArma.statsKo(e)].join(' ')).indexOf(q) >= 0;
    });
  }
  function armaBlocked(e) {
    var st = armaStateOf(cur, e);
    return st.why.length > 0 && !st.swap;
  }
  /* 12-19 망령 「조작 편의성이랑 ui 개선도 미리미리」: 고르는 창을 거치지 않고 부위별 단추를 한 번 눌러 낀다. 못 끼는 것은 흐리게, 까닭은 단추 위 글로.
     12-21: 찾기 칸 · 「효과 같이 보기」 목록 · 바꿔 끼기(⇄) */
  function armaShelfHtml() {
    var rest = armaRest();
    if (!rest.length) return '';
    return (
      D4EArmaKind.term('<div class="ar-shelf"><div class="ar-shelf-h"><small class="hint">끼지 않은 아르마 ') +
      rest.length +
      D4EArmaKind.term('개 — 누르면 껴요</small><input type="search" data-arma-q placeholder="이름 · 효과 찾기" aria-label="아르마 찾기" value="') +
      esc(armaView.q) +
      '"><button class="mini ghost' +
      (armaView.list ? ' on' : '') +
      '" data-arma="view" aria-pressed="' +
      armaView.list +
      '" title="이름 단추만 보기 ↔ 효과 글까지 목록으로 보기">효과 같이 보기</button></div><div class="ar-shelf-b">' +
      armaShelfBody() +
      '</div></div>'
    );
  }
  function armaShelfBody() {
    var found = armaFound(armaRest()),
      hit = found.filter(function (e) {
        return !armaView.kind || D4EArma.kindOf(e) === armaView.kind;
      }),
      item = armaView.list ? armaRowHtml : armaChipHtml,
      full = D4EArma.usedOf(armaWorn(cur)) >= armaMax(cur);
    if (!hit.length) return armaFilterHtml(found) + D4EArmaKind.term('<p class="hint">조건에 맞는 아르마가 없어요.</p>');
    var groups = D4EArma.kindsOf(hit).map(function (k) {
      var es = hit.filter(function (e) {
        return D4EArma.kindOf(e) === k;
      });
      return es.length
        ? '<div class="ar-g' + (armaView.list ? ' rows' : '') + '"><small>' + esc(k) + '</small><span>' + es.map(item).join('') + '</span></div>'
        : '';
    });
    return (
      armaFilterHtml(found) +
      (full ? '<p class="hint ar-full">슬롯이 가득 찼어요 — 낀 것을 빼면 낄 수 있어요. ⇄ 표시는 누르면 바로 바꿔 껴요.</p>' : '') +
      groups.join('')
    );
  }
  /* 12-22 망령 「분류별로 필터링도 있어야」: 분류 단추 줄 + 파워 · 낄 수 있는 것 켜고 끄기. found = 분류로 거르기 전 */
  function armaFilterHtml(found) {
    var flag = function (k, label, tip) {
      return (
        '<button type="button" class="adb-pt' +
        (armaView[k] ? ' on' : '') +
        '" data-arma="' +
        k +
        '" aria-pressed="' +
        armaView[k] +
        '" title="' +
        tip +
        '">' +
        label +
        '</button>'
      );
    };
    return (
      '<div class="adb-parts ar-flt">' +
      D4EArmaCard.kindBar('data-arma-kind', found, armaView.kind) +
      '<span class="ar-flt-s"></span>' +
      flag('pw', '누르는 파워', '세션 중에 단추로 쓰는 파워가 있는 것만') +
      flag('can', '낄 수 있는 것', '지금 바로 끼거나 바꿔 낄 수 있는 것만') +
      '</div>'
    );
  }
  /* 가방 줄: 누르면 끼기, × 는 가방에서 꺼내기(가진 것에서 지움) */
  function armaBagHtml() {
    var bag = armaBag(cur);
    if (!bag.length) return '';
    return (
      D4EArmaKind.term('<div class="ar-bag"><small class="hint">가방 — 빼 둔 아르마 · 맵툴 토큰에도 실려 세션 중에 끼고 뺄 수 있어요</small><span>') +
      bag
        .map(function (e) {
          return (
            '<span class="ar-bagi">' +
            armaChipHtml(e) +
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
  /* 단추 · 목록 줄이 같이 쓰는 글: 못 끼면 까닭, 바꿔 끼면 누구와, 아니면 효과 */
  function armaTip(e, st) {
    if (st.swap) return '누르면 「' + st.swap.n + '」와 바꿔 껴요 (뺀 것은 가방으로)';
    if (st.why.length) return '못 껴요 — ' + st.why.join(' · ');
    return armaShort(cur, e) || D4EArma.line(e);
  }
  function armaChipHtml(e) {
    var st = armaStateOf(cur, e);
    return (
      '<button class="ar-chip' +
      (st.swap ? ' swap' : st.why.length ? ' no' : '') +
      '" data-arma-on="' +
      esc(e.id) +
      '" title="' +
      esc(armaTip(e, st)) +
      '">' +
      armaPic(e, 'ar-ico') +
      esc(e.n) +
      (D4EArma.partOf(e) ? '<small>' + esc(D4EArma.partOf(e)) + '</small>' : '') +
      (st.swap ? '<i aria-hidden="true">⇄</i>' : '') +
      '</button>'
    );
  }
  /* 목록 꼴 한 줄: 그림 · 이름(누르면 카드) · 효과 한 줄 · 끼기 / 바꿔 끼기 / 못 끼는 까닭 · 가방에 넣기 */
  function armaRowHtml(e) {
    var st = armaStateOf(cur, e),
      no = st.why.length && !st.swap,
      text = armaShort(cur, e) || D4EArma.statsKo(e) || D4EArma.line(e);
    return (
      '<div class="ar-li' +
      (no ? ' no' : '') +
      '">' +
      (armaPic(e, 'ar-li-p') || '<span class="ar-li-p"></span>') +
      '<div class="ar-li-t"><b data-arma-card="' +
      esc(e.id) +
      '" title="눌러서 카드 보기">' +
      esc(e.n) +
      (D4EArma.partOf(e) ? '</b> ' + armaPartTag(e) + '<small>' : '</b><small>') +
      esc(text) +
      '</small>' +
      (st.why.length ? '<small class="' + (st.swap ? 'swp' : 'bad') + '">' + esc(armaTip(e, st)) + '</small>' : '') +
      '</div>' +
      (no ? '' : '<button class="mini" data-arma-on="' + esc(e.id) + '">' + (st.swap ? '⇄ 바꿔 끼기' : '끼기') + '</button>') +
      '<button class="mini ghost" data-arma-bag="' +
      esc(e.id) +
      '" title="끼지 않고 가방에 넣어 둬요 — 맵툴 토큰에 실려요">가방</button></div>'
    );
  }
  function armaActsHtml() {
    if (!isGM('house')) return '';
    return (
      D4EArmaKind.term('<div class="ar-acts"><small class="hint">GM</small><button class="mini ghost" data-arma="new">+ 새 아르마</button>') +
      D4EArmaKind.term(
        '<button class="mini ghost" data-arma="db" title="데이터 탭의 아르마 DB — 한곳에서 보고 고치고 지워요">아르마 DB 열기</button>'
      ) +
      (armaSeedLeft()
        ? D4EArmaKind.term(
            '<button class="mini ghost" data-arma="seed" title="맵툴 캠페인의 아르마 카드 23장을 이 세팅에 넣어요">대투기장 카드 들여오기</button>'
          )
        : '') +
      '</div>'
    );
  }
  /* 대투기장 카드(ID_HOUSE_ARMA_ARENA_01 ~ 23)가 다 들어와 있으면 들여오기 단추를 숨긴다 */
  function armaSeedLeft() {
    return (
      armaAll().filter(function (e) {
        return /^ID_HOUSE_ARMA_ARENA_/.test(e.id);
      }).length < 23
    );
  }
  var ARMA_ACTS = {
    new: function () {
      D4EArma.edit();
    },
    seed: function () {
      D4EArma.importSeed(cur.set);
    },
    more: function () {
      armaDo({ k: 'slots', d: 1 });
    },
    less: function () {
      armaDo({ k: 'slots', d: -1 });
    },
    pw: function () {
      armaView.pw = !armaView.pw;
      armaShelfRedraw();
    },
    can: function () {
      armaView.can = !armaView.can;
      armaShelfRedraw();
    },
    view: function () {
      armaView.list = armaListPref(!armaView.list);
      armaRedrawAll();
    },
    db: function () {
      armaClose();
      document.querySelector('.tabs [data-tab="data"]').click();
    }
  };
  function armaPanelClick(ev) {
    var t = ev.target.closest('[data-arma],[data-arma-kind],[data-arma-off],[data-arma-on],[data-arma-bag],[data-arma-bagdel],[data-arma-card]');
    if (!t) return;
    var get = function (k) {
      return t.getAttribute('data-arma-' + k);
    };
    if (ARMA_ACTS[t.getAttribute('data-arma')]) ARMA_ACTS[t.getAttribute('data-arma')]();
    else if (get('kind') != null) {
      armaView.kind = get('kind');
      armaShelfRedraw();
    } else if (get('on')) armaWear(get('on'));
    else if (get('bagdel')) armaBagDrop(get('bagdel'));
    else if (get('bag')) armaDo({ k: 'bag', id: get('bag') });
    else if (get('off')) armaTakeOff(get('off'));
    else if (get('card')) armaCardOpen(db.byId[get('card')], true);
  }
  /* 찾기 칸: 적는 동안 선반만 다시 그린다(칸의 커서가 남게) */
  function armaPanelInput(ev) {
    if (!ev.target.hasAttribute('data-arma-q')) return;
    armaView.q = ev.target.value;
    armaShelfRedraw();
  }
  /* 거르기만 바뀌었을 때: 장비 탭 · 창의 선반만 */
  function armaShelfRedraw() {
    document.querySelectorAll('.ar-shelf-b').forEach(function (b) {
      b.innerHTML = armaShelfBody();
    });
  }
  /* 장비 탭 · 시트의 창이 같이 쓰는 아르마 칸 */
  function armaPanel() {
    var d = document.createElement('div');
    d.className = 'arma';
    d.innerHTML = armaPanelHtml();
    d.onclick = armaPanelClick;
    d.oninput = armaPanelInput;
    d.onchange = function (ev) {
      var id = ev.target.getAttribute('data-arma-pick');
      if (id) armaChoose(id, ev.target.value);
    };
    return d;
  }
  /* 화면 위에 뜨는 상자 하나(아르마 창 · 카드 창): 바깥이나 × 를 누르면 닫힌다 */
  function armaPop(id, width) {
    var box = $(id);
    if (box) return box;
    box = document.createElement('div');
    box.id = id;
    box.className = 'mtbox';
    box.innerHTML =
      '<div class="mtin" style="max-width:' +
      width +
      'px"><button class="mtx" data-g="x" aria-label="닫기">×</button><div id="' +
      id +
      'In"></div></div>';
    box.addEventListener('click', function (ev) {
      if (ev.target === box || ev.target.getAttribute('data-g') === 'x') box.style.display = 'none';
    });
    document.body.appendChild(box);
    return box;
  }
  /* 시트의 아르마 줄을 누르면 뜨는 창 */
  function armaManage() {
    var box = armaPop('armaBox', 620);
    $('armaBoxIn').innerHTML = '';
    $('armaBoxIn').appendChild(armaPanel());
    box.style.display = 'flex';
  }
  function armaClose() {
    ['armaBox', 'armaCard'].forEach(function (id) {
      if ($(id)) $(id).style.display = 'none';
    });
  }
  function armaRedraw() {
    var box = $('armaBox');
    if (box && box.style.display === 'flex') armaManage();
  }
  /* 꼴만 바뀌었을 때(수치는 그대로): 장비 탭의 칸과 떠 있는 창을 다시 그린다 */
  function armaRedrawAll() {
    var tab = document.querySelector('#equip > .arma');
    if (tab) tab.parentNode.replaceChild(armaPanel(), tab);
    armaRedraw();
  }
  /* 12-21: 아르마 한 장을 카드(js/arma_card.js)로 본다 — 예전에는 다른 물품과 같은 표로 나왔다. acts = 지금 캐릭터에 끼고 빼는 단추도 */
  function armaCardOpen(e, acts) {
    if (!e) return;
    var box = armaPop('armaCard', 480);
    document.body.appendChild(box);
    $('armaCardIn').innerHTML = D4EArmaCard.html(e, {}) + (acts ? armaCardActs(e) : '');
    $('armaCardIn').onclick = function (ev) {
      var k = ev.target.getAttribute('data-arma-do');
      if (!k) return;
      box.style.display = 'none';
      ARMA_CARD_DO[k](e);
    };
    box.style.display = 'flex';
  }
  var ARMA_CARD_DO = {
    on: function (e) {
      armaWear(e.id);
    },
    off: function (e) {
      armaTakeOff(e.id);
    },
    bag: function (e) {
      armaDo({ k: 'bag', id: e.id });
    },
    edit: function (e) {
      D4EArma.edit(e);
    }
  };
  function armaCardActs(e) {
    var worn = armaWorn(cur).indexOf(e) >= 0,
      st = armaStateOf(cur, e),
      btn = function (k, label, ghost) {
        return '<button' + (ghost ? ' class="ghost"' : '') + ' data-arma-do="' + k + '">' + label + '</button>';
      },
      a = [];
    if (worn) a.push(btn('off', '빼기'));
    else if (st.swap) a.push(btn('on', '⇄ 「' + esc(st.swap.n) + '」와 바꿔 끼기'));
    else if (!st.why.length) a.push(btn('on', '끼기'));
    if (!worn && armaBag(cur).indexOf(e) < 0) a.push(btn('bag', '가방에 넣기', true));
    if (isGM('house')) a.push(btn('edit', '고치기 (GM)', true));
    return (
      (!worn && st.why.length && !st.swap ? '<p class="hint bad">못 껴요 — ' + esc(st.why.join(' · ')) + '</p>' : '') +
      '<p class="adb-acts">' +
      a.join('') +
      '</p>'
    );
  }
  /* 시트의 장비 칸: 무기 · 갑옷 · 목 아래에 한 줄 */
  function armaGearHtml(ch) {
    if (!armaShown(ch)) return '';
    var worn = armaWorn(ch),
      max = armaMax(ch),
      tiles = worn.map(function (e) {
        return (
          '<div class="gtile arma"><div class="gt-h"><span class="gt-slot">' +
          esc(D4EArma.partOf(e) || D4EArmaKind.term('아르마')) +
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
    /* 12-22 망령 「웹툴에서 슬롯 조절은 왜 안되고」: 슬롯 ± 를 창 속이 아니라 시트 줄에도(팀 시트에서도) */
    var adj =
      '<div class="gm-s ar-adj" title="' +
      esc('전체 슬롯 — ' + armaMaxNote(ch)) +
      '"><small>슬롯</small><button class="mini ghost" data-arma-slot="-1" aria-label="슬롯 하나 줄이기">−</button>' +
      '<b>' +
      max +
      '</b><button class="mini ghost" data-arma-slot="1" aria-label="슬롯 하나 늘리기">+</button></div>';
    return (
      '<div class="gmain arma' +
      (worn.length ? '' : ' empty') +
      '"' +
      (armaCan(ch) ? ' data-gslot="아르마" title="눌러서 끼기 · 빼기"' : '') +
      D4EArmaKind.term('><div class="gm-l"><b>아르마</b><i>') +
      D4EArma.usedOf(worn) +
      '/' +
      max +
      '</i></div><div class="gm-c">' +
      (worn.length ? tiles.join('') : '<span class="gm-none">비어 있음' + (armaCan(ch) ? ' — 눌러서 끼기' : '') + '</span>') +
      '</div>' +
      (armaCan(ch) ? adj : '') +
      '</div>'
    );
  }
  /* 12-22 노트의 「여러 개 등록」: 등록이 끝나면 노트가 창을 닫고 목록을 다시 읽는다 */
  function noteArmaMade(els) {
    tellNotes({ d4e: 'saved', kind: 'dnd4e_house', id: els[0].id, n: els.length });
  }
  /* 12-22 노트의 「분류 고치기」 */
  function noteKindsMade() {
    tellNotes({ d4e: 'saved', kind: 'dnd4e_house', id: 'arma_kinds' });
  }
  /* 세션 노트의 아르마 목록(GM)에서 여는 창: id = 'new' 면 새 아르마. 다른 세팅의 아르마도 문서 그대로 연다 */
  function openNoteArma(id, set) {
    if (id === 'quick') return D4EArmaQuick.open(set, noteArmaMade);
    if (id === 'kinds') return D4EArmaKind.open(noteKindsMade);
    var el = id === 'new' ? null : D4EHouse.elOf(id) || db.byId[id];
    if (id !== 'new' && !el) {
      status(D4EArmaKind.term('그 아르마를 찾지 못했어요'));
      return;
    }
    D4EArma.edit(el, set);
  }
  /* 요약(세션 노트가 읽는 sum.arma): 슬롯과 낀 것(12-22 부터 낀 것이 없어도 슬롯은 적는다 — 노트의 아르마 칸이 사라지지 않게) — {max, used, add 더한 슬롯, list: [{id, n 이름, p 부위, s 슬롯, t 한 줄 효과, i 그림 주소}]} */
  function armaSum(ch) {
    var worn = armaWorn(ch);
    if (!worn.length && !armaAll().length) return undefined;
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
     {max 레벨 기본 + 더한 슬롯, x 내보낼 때 이미 들어간 수치 합, list: [{id, n, p 부위, c 분류, s 슬롯, add 늘리는 슬롯, ban, two, lv, t 한 줄, b 수치, im 맵툴 그림 주소, pk 고르는 것, pi 고른 번호, on}], kl 분류의 차례와 색 [{n, c}], bag 가방 것의 파워 · 보정}
     파워 · 패시브 단추 번호는 mt.js newPack 이 붙인다 */
  /* 12-22 망령 「가방은 제작기에 추가해 둔 것으로 연동」: 맵툴 토큰의 가방에는 시트 가방(eq.armaBag)에 더해, 이 세팅의 아르마 DB 에서 팀(캠페인)별 설정(js/arma_pack.js — 기본은 전체)이 고른 것을 싣는다
     — 제작기에 아르마를 추가하고 토큰을 다시 뽑으면(또는 「시트 불러오기」) 맵툴 아르마 창에서 바로 끼울 수 있다. 시트 가방 것이 앞에 온다 */
  function armaMtBag(ch) {
    var worn = (ch.eq || {}).arma || [],
      bag = armaBag(ch),
      have = bag.map(function (e) {
        return e.id;
      });
    return bag.concat(
      D4EArmaPack.filter(ch.team, armaFree()).filter(function (e) {
        return worn.indexOf(e.id) < 0 && have.indexOf(e.id) < 0;
      })
    );
  }
  function armaMtOf(ch) {
    var worn = armaWorn(ch),
      bag = armaMtBag(ch);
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
      x: armaMtSum(ch, list),
      list: list,
      kl: D4EArmaKind.list().map(function (x) {
        return { n: x.n, c: x.c };
      }),
      bag: armaBagRun(ch, bag)
    };
  }
  function armaMtItem(ch, e, on) {
    var o = {
      id: e.id,
      n: e.n,
      p: D4EArma.partOf(e),
      c: D4EArma.kindOf(e),
      s: D4EArma.costOf(e),
      add: D4EArma.addOf(e),
      ban: D4EArma.listOf(e, '착용 불가 부위'),
      two: D4EArma.listOf(e, '부위 2개'),
      lv: +((e.sp || {})['Level'] || 0),
      t: armaShort(ch, e),
      b: D4EArma.bonusesOf(e.r),
      on: on
    };
    if (E.speedFloor(e) != null) o.mn = E.speedFloor(e);
    if (D4EArma.mtImgOf(e)) o.im = D4EArma.mtImgOf(e);
    if (e.pick && e.pick.length) {
      o.pk = e.pick.map(function (x) {
        return { n: x.n, b: D4EArma.bonusesOf(x.r) };
      });
      o.pi = Math.min(+(((ch.eq || {}).armaPick || {})[e.id] || 0), e.pick.length - 1);
    }
    return o;
  }
  /* 토큰 수치에 이미 들어간 아르마 몫. 「최소 5」에 걸린 이동력 벌점은 실제로 깎인 만큼만(엔진이 셈한 줄에서) */
  function armaMtSum(ch, list) {
    var on = list.filter(function (it) {
        return it.on;
      }),
      sum = D4EArma.totalsOf(on.map(armaMtBonus));
    if (
      on.some(function (it) {
        return it.mn != null;
      })
    )
      sum.Mov = (E.build(db, ch).breakdown['speed'] || []).reduce(function (a, r) {
        var mine = on.some(function (it) {
          return it.id === r.src;
        });
        return mine && !r.off ? a + r.v : a;
      }, 0);
    return sum;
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
      d = mtData(ch2, E.build(db, ch2), { r: E.build(db, ch), ch: ch }),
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
  function armaModel(ch, gm) {
    var worn = armaWorn(ch),
      bag = armaBag(ch),
      card = function (e) {
        var o = { id: e.id, n: e.n, p: D4EArma.partOf(e), c: D4EArma.kindOf(e), pw: D4EArma.hasPower(e), t: armaShort(ch, e), line: D4EArma.line(e) };
        if (e.img && !/^data:/.test(e.img)) o.i = e.img;
        return o;
      },
      withWhy = function (e) {
        var st = armaStateOf(ch, e);
        return Object.assign(card(e), { why: st.why }, st.swap ? { swap: { id: st.swap.id, n: st.swap.n } } : {});
      };
    return {
      used: D4EArma.usedOf(worn),
      max: armaMax(ch),
      note: armaMaxNote(ch),
      kinds: D4EArma.kindsOf(armaAll()).map(function (k) {
        return { n: k, c: D4EArma.kindColor(k) };
      }),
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
      shelf: armaFree(gm)
        .filter(function (e) {
          return worn.indexOf(e) < 0 && bag.indexOf(e) < 0;
        })
        .map(withWhy)
    };
  }
