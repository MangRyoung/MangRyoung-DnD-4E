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
  function armaAll() {
    return (db.byType['Magic Item'] || []).filter(D4EArma.is).sort(function (a, b) {
      return a.n < b.n ? -1 : 1;
    });
  }
  /* 이 세팅에 아르마가 하나도 없으면 칸을 숨긴다(GM 은 첫 아르마를 만들 수 있게 보인다) */
  function armaShown(ch) {
    return armaWorn(ch).length > 0 || (ch === cur && (armaAll().length > 0 || isGM('house')));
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
  function armaWear(id) {
    var q = (cur.eq = cur.eq || {});
    q.arma = (q.arma || []).concat([id]);
    armaChanged();
  }
  function armaTakeOff(id) {
    var q = (cur.eq = cur.eq || {});
    q.arma = (q.arma || []).filter(function (x) {
      return x !== id;
    });
    if (q.armaPick) delete q.armaPick[id];
    armaChanged();
  }
  function armaChoose(id, i) {
    var q = (cur.eq = cur.eq || {});
    (q.armaPick = q.armaPick || {})[id] = +i;
    armaChanged();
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
    var why = D4EArma.blocks(e, worn, cur.level);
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
  function armaCardHtml(e) {
    var pick = (e.pick || [])
      .map(function (o, i) {
        var on = armaChosen(cur, e) === o;
        return '<option value="' + i + '"' + (on ? ' selected' : '') + '>' + esc(o.n) + '</option>';
      })
      .join('');
    return (
      '<div class="ar-card"><span class="ar-part">' +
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
      max = D4EArma.slotsFor(cur.level),
      used = D4EArma.usedOf(worn),
      bad = D4EArma.problems(worn, cur.level);
    return (
      '<div class="ar-h"><b>아르마</b>' +
      armaPips(used, max) +
      '<span class="ar-n' +
      (used > max ? ' bad' : '') +
      '">' +
      used +
      ' / ' +
      max +
      ' 슬롯</span><span class="hint">11레벨부터 5칸 · 같은 부위는 하나만</span></div><div class="ar-list">' +
      (worn.length ? worn.map(armaCardHtml).join('') : '<p class="hint">아직 낀 아르마가 없어요. 아래에서 눌러 끼워요.</p>') +
      '</div>' +
      (bad.length ? '<p class="hint bad">' + bad.map(esc).join('<br>') + '</p>' : '') +
      armaShelfHtml(worn) +
      armaActsHtml()
    );
  }
  /* 12-19 망령 「조작 편의성이랑 ui 개선도 미리미리」: 고르는 창을 거치지 않고 부위별 단추를 한 번 눌러 낀다. 못 끼는 것은 흐리게, 까닭은 단추 위 글로 */
  function armaShelfHtml(worn) {
    var rest = armaAll().filter(function (e) {
      return worn.indexOf(e) < 0;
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
  function armaChipHtml(worn) {
    return function (e) {
      var why = D4EArma.blocks(e, worn, cur.level);
      var tip = why.length ? '못 껴요 — ' + why.join(' · ') : armaShort(cur, e) || D4EArma.line(e);
      return (
        '<button class="ar-chip' + (why.length ? ' no' : '') + '" data-arma-on="' + esc(e.id) + '" title="' + esc(tip) + '">' + esc(e.n) + '</button>'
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
  /* 단추 하나로 끼기: 못 끼면 까닭만 알린다 */
  function armaQuickWear(id) {
    var e = db.byId[id],
      why = e ? D4EArma.blocks(e, armaWorn(cur), cur.level) : ['없는 아르마예요'];
    if (why.length) status('못 껴요 — ' + why.join(' · '));
    else armaWear(id);
  }
  function armaPanelClick(ev) {
    var t = ev.target,
      act = t.getAttribute('data-arma'),
      off = t.getAttribute('data-arma-off'),
      on = t.getAttribute('data-arma-on'),
      el = t.getAttribute('data-el');
    if (act === 'add' || el) armaAside();
    if (act === 'add') armaPickOpen();
    else if (act === 'new') D4EArma.edit();
    else if (act === 'seed') D4EArma.importSeed(cur.set);
    else if (on) armaQuickWear(on);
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
      max = D4EArma.slotsFor(ch.level),
      tiles = worn.map(function (e) {
        return (
          '<div class="gtile arma"><div class="gt-h"><span class="gt-slot">' +
          esc(D4EArma.partOf(e) || '아르마') +
          '</span></div><div class="gt-n" data-el="' +
          esc(e.id) +
          '"><b>' +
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
  /* 요약(세션 노트가 읽는 sum.arma): 슬롯과 낀 것 — {max, used, list: [{id, n 이름, p 부위, s 슬롯, t 한 줄 효과}]} */
  function armaSum(ch) {
    var worn = armaWorn(ch);
    if (!worn.length) return undefined;
    return {
      max: D4EArma.slotsFor(ch.level),
      used: D4EArma.usedOf(worn),
      list: worn.map(function (e) {
        return { id: e.id, n: e.n, p: D4EArma.partOf(e), s: D4EArma.costOf(e), t: armaShort(ch, e) };
      })
    };
  }
