/* 데이터 탭 · 아르마 DB (12-19 망령 「데이터 탭에서 아르마도 전체적으로 보고 관리 — 개별 시트가 아니라 DB 에서 보고 수정 추가 편집 삭제」)
   모든 세팅의 아르마(하우스룰 문서 ID_HOUSE_ARMA_…)를 한 목록으로 보고, GM 은 만들기 · 고치기 · 복제 · 지우기 · 파일로 내보내기/들여오기를 한다.
   고치는 칸은 js/arma.js 의 것 하나(D4EArma.edit), 저장은 js/house.js(D4EHouse). 낀 캐릭터는 팀 시트 목록의 eq.arma 로 센다 */
(function () {
  var $ = D4EUtil.$,
    esc = D4EUtil.esc,
    lc = D4EUtil.lc;
  var A = function () {
    return window.D4EApp;
  };
  var V = { q: '', set: null, part: '', kind: '', sort: 'n', sel: null, wear: null, wearAt: 0 };
  var SORTS = [
    ['n', '이름 순'],
    ['lv', '레벨 순'],
    ['at', '최근 고친 것부터']
  ];
  var NO_PART = '_none';

  /* ---------- 자료 ---------- */
  function rows() {
    return D4EHouse.all().filter(function (d) {
      return !d.off && D4EArma.is(d.el) && (gm() || !D4EArma.isReward(d.el));
    });
  }
  function setName(id) {
    return id ? D4EHouse.campName(id) : '모든 캠페인 공통';
  }
  function lvOf(e) {
    return +(e.sp || {})['Level'] || 0;
  }
  /* set 의 목록에 드는 것인지: 캠페인을 고르면 공통 아르마도 같이 나온다 */
  function inSet(d, set) {
    return !set || (set === '_common' ? !d.set : !d.set || d.set === set);
  }
  /* skip = 따지지 않을 것('part' · 'kind') — 그 줄 단추의 개수를 셀 때 */
  function hit(d, skip) {
    var e = d.el,
      p = D4EArma.partOf(e);
    if (!inSet(d, V.set)) return false;
    if (skip !== 'kind' && V.kind && D4EArma.kindOf(e) !== V.kind) return false;
    if (skip !== 'part' && V.part && (V.part === NO_PART ? p : p !== V.part)) return false;
    if (!V.q) return true;
    var sp = e.sp || {};
    return (
      lc([e.n, p, D4EArma.kindOf(e), sp['Property'], sp['Power'], sp['Special'], sp['장비 조건'], e.fl, D4EArma.line(e)].join(' ')).indexOf(
        lc(V.q)
      ) >= 0
    );
  }
  var SORT_FN = {
    n: function (a, b) {
      return a.el.n < b.el.n ? -1 : 1;
    },
    lv: function (a, b) {
      return lvOf(a.el) - lvOf(b.el) || SORT_FN.n(a, b);
    },
    at: function (a, b) {
      return (b.at || 0) - (a.at || 0);
    }
  };
  function shown() {
    return rows()
      .filter(function (d) {
        return hit(d);
      })
      .sort(SORT_FN[V.sort] || SORT_FN.n);
  }
  /* 낀 캐릭터: 팀 시트 목록(가벼운 칸만)의 eq.arma — 1분 안에 다시 읽지 않는다 */
  async function loadWear(force) {
    if (V.wear && !force && Date.now() - V.wearAt < 60000) return;
    var list = await D4EShare.list(undefined, '', ['name', 'priv', 'eq']),
      by = {};
    list.forEach(function (r) {
      var d = r.data || {};
      ((d.eq || {}).arma || []).forEach(function (id) {
        (by[id] = by[id] || []).push(d.name || '이름 없음');
      });
    });
    V.wear = by;
    V.wearAt = Date.now();
  }
  function wearers(id) {
    return (V.wear || {})[id] || [];
  }

  /* ---------- 그리기 ---------- */
  function gm() {
    return A().isGM('house');
  }
  function pic(e, cls) {
    return e.img ? '<img class="' + cls + '" src="' + esc(e.img) + '" alt="" loading="lazy">' : '<span class="' + cls + ' none"></span>';
  }
  function optList(list, val) {
    return list
      .map(function (o) {
        return '<option value="' + esc(o[0]) + '"' + (o[0] === val ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
      })
      .join('');
  }
  /* 12-30 망령 「아르마도 구분해둬」: 고르는 칸 대신 캠페인 단추 줄. 처음에는 지금 보는 세팅의 캠페인만 보여 서로 섞이지 않는다 */
  function setBar() {
    var ids = {};
    rows().forEach(function (d) {
      if (d.set) ids[d.set] = 1;
    });
    D4EHouse.setIds().forEach(function (id) {
      ids[id] = 1;
    });
    if (V.set == null) V.set = ids[D4EHouse.curSet()] ? D4EHouse.curSet() : '';
    var opts = Object.keys(ids).map(function (id) {
      return [id, setName(id)];
    });
    opts.push(['_common', '공통만'], ['', '전체']);
    return (
      '<span class="adb-pl">캠페인</span>' +
      D4EArmaCard.chipBar(
        'data-adb-set',
        opts,
        V.set,
        function (set) {
          return rows().filter(function (d) {
            return inSet(d, set);
          }).length;
        },
        gm()
      )
    );
  }
  /* 보상 전용이 섞여 보이는 GM 에게: 누가 볼 수 있는지 */
  function rewardNote() {
    var n = shown().filter(function (d) {
      return D4EArma.isReward(d.el);
    }).length;
    if (!gm() || !n) return '';
    return (
      '<p class="hint adb-why">보상 전용 ' +
      n +
      '개는 이 캠페인 조우 폴더의 「볼 사람」에게만 보여요. 캐릭터에게 주거나 도안을 공개하면 그때 PL 에게도 보여요.</p>'
    );
  }
  function partOpts() {
    return [['', '부위 전체']]
      .concat(
        D4EArma.PARTS.map(function (p) {
          return [p, p];
        })
      )
      .concat([[NO_PART, '부위 없음']]);
  }
  function barHtml() {
    var g = gm();
    return (
      '<input type="text" id="adbQ" placeholder="이름 · 효과 · 조건 검색" value="' +
      esc(V.q) +
      '"><select id="adbSort">' +
      optList(SORTS, V.sort) +
      '</select><span class="sp"></span>' +
      (g
        ? D4EArmaKind.term(
            '<button data-adb="new">+ 새 아르마</button><button data-adb="quick" title="글이나 표를 붙여 넣어 한 번에 여러 개를 만들어요">여러 개 등록</button>'
          )
        : '') +
      D4EArmaKind.term(
        '<button class="ghost" data-adb="export" title="보이는 아르마를 파일(JSON)로 받아요 — 다른 세팅 · 백업용">파일로 내보내기</button>'
      ) +
      (g
        ? D4EArmaKind.term('<button class="ghost" data-adb="import" title="내보낸 파일을 다시 넣어요. 같은 아르마는 덮어써요">파일에서 넣기</button>')
        : '') +
      (g
        ? D4EArmaKind.term(
            '<button class="ghost" data-adb="seed" title="맵툴 캠페인의 아르마 카드 23장을 보는 세팅에 넣어요">대투기장 카드 들여오기</button>'
          )
        : '') +
      '<input type="file" id="adbFile" accept=".json,application/json" hidden>'
    );
  }
  /* 12-23 망령 「네가 보기에 중요한 것들 다 해봐」: 분류 줄과 부위 줄이 같은 이름으로 두 번 나와 길다 — 부위 줄은 지금 걸러진 목록에 하나도 없는 부위를 빼고 그린다(「부위 전체」와 고른 부위는 남김) */
  function usedPart(part, countPart) {
    return !part || part === V.part || countPart(part) > 0;
  }
  /* 12-21 망령 「ui/작동/조작/추가나 편집 모두 개선」: 부위는 고르는 칸 대신 개수가 보이는 단추 줄. 12-22: 그 위에 분류(하는 일) 줄 — 줄마다 다른 줄로 거른 뒤의 개수 */
  function chipsHtml() {
    var els = function (skip) {
        return rows()
          .filter(function (d) {
            return hit(d, skip);
          })
          .map(function (d) {
            return d.el;
          });
      },
      byPart = els('part'),
      countPart = function (v) {
        return byPart.filter(function (e) {
          return !v || (v === NO_PART ? !D4EArma.partOf(e) : D4EArma.partOf(e) === v);
        }).length;
      },
      opts = partOpts()
        .filter(function (o) {
          return usedPart(o[0], countPart);
        })
        .map(function (o) {
          return o.concat(o[0] && o[0] !== NO_PART ? D4EArmaCard.colorOf({ sp: { '부위': o[0] } }) : '');
        });
    return (
      setBar() +
      rewardNote() +
      '<span class="adb-pl">분류</span>' +
      D4EArmaCard.kindBar('data-adb-kind', els('kind'), V.kind) +
      (gm() ? '<button class="mini ghost" data-adb="kinds" title="분류의 이름 · 색 · 차례를 고치고, 더하거나 없애요">분류 고치기</button>' : '') +
      '<span class="adb-pl">부위</span>' +
      D4EArmaCard.chipBar('data-adb-part', opts, V.part, countPart)
    );
  }
  /* 세팅이 둘 넘게 섞여 보일 때만 줄에 세팅 이름을 적는다 */
  function mixedSets() {
    var seen = {};
    rows().forEach(function (d) {
      seen[d.set || ''] = 1;
    });
    return !V.set && Object.keys(seen).length > 1;
  }
  function rowHtml(d) {
    var e = d.el,
      w = wearers(d.id).length,
      cost = D4EArma.costOf(e),
      bits = [
        D4EArma.kindOf(e),
        D4EArma.partOf(e) !== D4EArma.kindOf(e) ? D4EArma.partOf(e) : '',
        cost !== 1 ? '슬롯 ' + cost : '',
        lvOf(e) ? lvOf(e) + '레벨' : '',
        mixedSets() ? setName(d.set) : ''
      ].filter(Boolean);
    return (
      '<div class="drow adb-row' +
      (V.sel === d.id ? ' on' : '') +
      '" style="border-left-color:' +
      D4EArma.kindColor(D4EArma.kindOf(e)) +
      '" data-adb-id="' +
      esc(d.id) +
      '">' +
      (gm() ? D4EArmaPack.boxHtml(d.id) : '') +
      pic(e, 'adb-ic') +
      '<div class="adb-rt"><b>' +
      esc(e.n) +
      '</b><small>' +
      esc(D4EArma.brief(e) || '효과 글 없음') +
      '</small></div><span>' +
      esc(bits.join(' · ')) +
      '</span>' +
      (w ? '<em class="adb-w" title="낀 캐릭터 ' + w + '명">' + w + '명 낌</em>' : '') +
      '</div>'
    );
  }
  /* 12-22 망령 「이런거 수정은 어디서 해야돼요?」(분류): 고치기 창을 열지 않고 카드 아래에서 눌러 바로 바꾼다 */
  function kindSetHtml(e) {
    var now = D4EArma.kindOf(e);
    return (
      '<div class="adb-parts adb-ks"><span class="adb-pl">분류 바꾸기 — 누르면 바로 저장돼요</span>' +
      D4EArma.kindsOf([])
        .map(function (k) {
          return (
            '<button type="button" class="adb-pt' +
            (k === now ? ' on' : '') +
            '" data-adb-setkind="' +
            esc(k) +
            '" style="--pc:' +
            D4EArma.kindColor(k) +
            '" aria-pressed="' +
            (k === now) +
            '">' +
            esc(k) +
            '</button>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function setKind(k) {
    var d = byId(V.sel);
    if (!d || !gm()) return;
    var el = JSON.parse(JSON.stringify(d.el));
    el.sp['분류'] = k;
    D4EHouse.putEls([el]).then(
      function () {
        renderList();
        A().status('「' + el.n + '」 분류를 「' + k + '」로 바꿨어요');
      },
      function (err) {
        alert('저장하지 못했어요: ' + err.message);
      }
    );
  }
  /* 12-19 망령 「아르마 ui 디자인도 이거보단 더 개선하고」: 한 장은 카드 보기(js/arma_card.js) + 아래 GM 단추 */
  function viewHtml(d) {
    if (!d) return D4EArmaKind.term('<p class="hint">목록에서 아르마를 고르면 카드와 낀 캐릭터가 여기에 나와요.</p>');
    var e = d.el;
    return (
      '<div class="adb-v">' +
      D4EArmaCard.html(e, { set: setName(d.set), wear: V.wear ? wearers(d.id) : null, auto: true }) +
      (gm() ? kindSetHtml(e) : '') +
      (gm()
        ? D4EArmaKind.term(
            '<p class="adb-acts"><button data-adb="edit">고치기</button><button class="ghost" data-adb="copy" title="같은 내용으로 새 아르마를 만들어요(저장해야 생겨요)">복제</button><button class="ghost" data-adb="del">지우기</button></p>'
          )
        : '') +
      '<p class="hint dexid">' +
      esc(d.id) +
      (d.by ? ' · ' + esc(d.by) : '') +
      (d.at ? ' · ' + new Date(d.at).toLocaleString('ko-KR') : '') +
      '</p></div>'
    );
  }
  function byId(id) {
    return (
      rows().filter(function (d) {
        return d.id === id;
      })[0] || null
    );
  }
  function renderList() {
    var L = shown();
    $('adbCount').textContent =
      L.length + '개' + (L.length !== rows().length ? ' (전체 ' + rows().length + ')' : '') + (gm() ? ' · 두 번 누르면 고치기' : '');
    $('adbPackBar').innerHTML = gm() ? D4EArmaPack.barHtml() : '';
    $('adbParts').innerHTML = chipsHtml();
    $('adbList').innerHTML = L.length
      ? L.map(rowHtml).join('')
      : '<p class="hint">' + (rows().length ? D4EArmaKind.term('조건에 맞는 아르마가 없어요.') : D4EArmaKind.term('아직 아르마가 없어요.')) + '</p>';
    $('adbView').innerHTML = viewHtml(byId(V.sel));
  }
  function render() {
    var root = $('adbBody');
    if (!root || !window.D4EHouse || !A()) return;
    wire();
    $('adbBar').innerHTML = barHtml();
    renderList();
    loadWear().then(renderList, function () {
      V.wear = V.wear || {};
    });
  }

  /* ---------- GM 일 ---------- */
  function editOf(d, copy) {
    var el = JSON.parse(JSON.stringify(d.el));
    if (copy) {
      el.id = '';
      el.n += ' (복제)';
    }
    D4EArma.edit(el, d.set, { common: !d.set, saved: afterSave });
  }
  function afterSave(out) {
    V.sel = out ? out.id : null;
    render();
  }
  /* 아르마가 가장 많은 세팅 — 세팅을 고르지 않고 「여러 개 등록」을 눌렀을 때 넣을 곳 */
  function mainSet() {
    var n = {};
    rows().forEach(function (d) {
      if (d.set) n[d.set] = (n[d.set] || 0) + 1;
    });
    return Object.keys(n).sort(function (a, b) {
      return n[b] - n[a];
    })[0];
  }
  function afterQuick(els) {
    V.sel = els[0].id;
    V.sort = 'at';
    render();
    A().status(D4EArmaKind.term('아르마 ') + els.length + '개를 등록했어요 — 「맵툴로 보내기」로 토큰 가방에 넣을 수 있어요');
  }
  async function del(d) {
    if (!A().canGM('하우스룰')) return;
    var w = wearers(d.id),
      ask =
        D4EArmaKind.term('아르마 「') +
        d.el.n +
        '」를 지울까요?' +
        (w.length ? '\n지금 낀 캐릭터: ' + w.join(', ') + ' — 그 시트에서도 빠져요.' : '');
    if (!confirm(ask)) return;
    try {
      await D4EHouse.dropEl(d.id);
      V.sel = null;
      render();
    } catch (err) {
      alert('지우지 못했어요: ' + err.message);
    }
  }
  function exportFile() {
    var list = shown().map(function (d) {
      return { set: d.set || '', el: d.el };
    });
    var blob = new Blob([JSON.stringify({ kind: 'd4e-arma', at: Date.now(), list: list }, null, 1)], { type: 'application/json' });
    D4EUtil.download(blob, 'arma_' + new Date().toISOString().slice(0, 10) + '.json');
  }
  /* 파일의 아르마를 제 세팅으로 넣는다. 세팅이 이 제작기에 없으면 지금 고른 세팅(전체면 기본 세팅)으로 */
  async function importFile(file) {
    if (!A().canGM('하우스룰')) return;
    var got = JSON.parse(await file.text()),
      list = (got.list || []).filter(function (x) {
        return x && D4EArma.is(x.el) && x.el.id;
      }),
      sets = D4EHouse.sets(),
      fallback = V.set && V.set !== '_common' ? V.set : D4EHouse.setIds()[0];
    if (!list.length) return alert(D4EArmaKind.term('이 파일에서 아르마를 찾지 못했어요.'));
    if (!confirm(D4EArmaKind.term('아르마 ') + list.length + '개를 넣을까요? 이미 있는 것은 파일 내용으로 바뀌어요. 팀 모두에게 반영돼요.')) return;
    var group = {};
    list.forEach(function (x) {
      var s = x.set && sets[x.set] ? x.set : x.set ? fallback : '';
      (group[s] = group[s] || []).push(x.el);
    });
    for (var s in group) {
      if (s) await D4EHouse.putEls(group[s], s);
      else for (var i = 0; i < group[s].length; i++) await D4EHouse.saveEl(group[s][i], true);
    }
    A().status(D4EArmaKind.term('아르마 ') + list.length + '개를 넣었어요');
    render();
  }

  /* 맵툴 가방 설정을 저장하고 다시 그린다 */
  function packSave(job) {
    job.then(renderList, function (err) {
      alert('저장하지 못했어요: ' + err.message);
      renderList();
    });
  }
  function packShown(on) {
    var ids = shown().map(function (d) {
      return d.id;
    });
    packSave(D4EArmaPack.toggle(ids, on));
  }

  function afterKinds(moved) {
    V.kind = '';
    renderList();
    A().status(
      D4EArmaKind.term('아르마 분류를 저장했어요') + (moved.length ? D4EArmaKind.term(' — 아르마 ') + moved.length + '개도 같이 바꿨어요' : '')
    );
  }

  /* ---------- 누르기 ---------- */
  function act(k) {
    var d = byId(V.sel),
      set = V.set && V.set !== '_common' ? V.set : '';
    if (k === 'new') D4EArma.edit(null, set, { common: V.set === '_common', saved: afterSave });
    else if (k === 'quick') D4EArmaQuick.open(set || mainSet(), afterQuick);
    else if (k === 'kinds') D4EArmaKind.open(afterKinds);
    else if (k === 'send') D4EArmaSend.open(D4EArmaPack.teamNow());
    else if (k === 'seed') D4EArma.importSeed(set || undefined);
    else if (k === 'packAll' || k === 'packNone') packShown(k === 'packAll');
    else if (k === 'export') exportFile();
    else if (k === 'import') $('adbFile').click();
    else if (d && k === 'edit') editOf(d, false);
    else if (d && k === 'copy') editOf(d, true);
    else if (d && k === 'del') del(d);
  }
  /* 목록에서 ↑ ↓ 로 옮기고 Enter 로 고치기(GM) */
  function listKey(ev) {
    var L = shown(),
      i = L.map(function (d) {
        return d.id;
      }).indexOf(V.sel),
      step = { ArrowDown: 1, ArrowUp: -1 }[ev.key];
    if (ev.key === 'Enter' && byId(V.sel) && gm()) return act('edit');
    if (!step || !L.length) return;
    ev.preventDefault();
    V.sel = L[Math.max(0, Math.min(L.length - 1, i + step))].id;
    renderList();
    var on = $('adbList').querySelector('.adb-row.on');
    if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function wire() {
    var root = $('adbBody');
    if (root._w) return;
    root._w = 1;
    $('adbList').tabIndex = 0;
    $('adbList').setAttribute('aria-label', D4EArmaKind.term('아르마 목록 — 위아래 화살표로 옮겨요'));
    $('adbList').addEventListener('keydown', listKey);
    root.addEventListener('dblclick', function (ev) {
      if (ev.target.closest('[data-adb-id]') && gm()) act('edit');
    });
    root.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-adb]'),
        st = ev.target.closest('[data-adb-set]'),
        pt = ev.target.closest('[data-adb-part]'),
        kd = ev.target.closest('[data-adb-kind]'),
        ks = ev.target.closest('[data-adb-setkind]'),
        r = ev.target.closest('[data-adb-id]');
      if (ev.target.closest('[data-adb-pack]')) return;
      if (b) act(b.getAttribute('data-adb'));
      else if (ks) setKind(ks.getAttribute('data-adb-setkind'));
      else if (st) {
        V.set = st.getAttribute('data-adb-set');
        renderList();
      } else if (kd) {
        V.kind = kd.getAttribute('data-adb-kind');
        renderList();
      } else if (pt) {
        V.part = pt.getAttribute('data-adb-part');
        renderList();
      } else if (r) {
        V.sel = r.getAttribute('data-adb-id');
        renderList();
        if (window.innerWidth < 820) $('adbView').scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
    root.addEventListener('input', function (ev) {
      if (ev.target.id !== 'adbQ') return;
      V.q = ev.target.value;
      renderList();
    });
    root.addEventListener('change', function (ev) {
      var t = ev.target;
      if (t.id === 'adbSort') {
        V.sort = t.value;
        renderList();
      } else if (t.id === 'adbTeam') {
        D4EArmaPack.setTeam(t.value);
        renderList();
      } else if (t.id === 'adbPack') packSave(D4EArmaPack.setMode(t.value));
      else if (t.hasAttribute('data-adb-pack')) packSave(D4EArmaPack.toggle([t.getAttribute('data-adb-pack')], t.checked));
      else if (t.id === 'adbFile' && t.files[0]) {
        importFile(t.files[0]).catch(function (err) {
          alert('넣지 못했어요: ' + err.message);
        });
        t.value = '';
      }
    });
  }
  window.D4EArmaDb = { render: render };
})();
