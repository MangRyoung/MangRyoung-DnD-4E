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
  var V = { q: '', set: '', part: '', sort: 'n', sel: null, wear: null, wearAt: 0 };
  var SORTS = [
    ['n', '이름 순'],
    ['lv', '레벨 순'],
    ['at', '최근 고친 것부터']
  ];
  var NO_PART = '_none';

  /* ---------- 자료 ---------- */
  function rows() {
    return D4EHouse.all().filter(function (d) {
      return !d.off && D4EArma.is(d.el);
    });
  }
  function setName(id) {
    if (!id) return '모든 세팅 공통';
    var s = D4EHouse.sets()[id];
    return (s && s.name) || id;
  }
  function lvOf(e) {
    return +(e.sp || {})['Level'] || 0;
  }
  function hit(d) {
    var e = d.el,
      p = D4EArma.partOf(e);
    if (V.set && (V.set === '_common' ? d.set : d.set && d.set !== V.set)) return false;
    if (V.part && (V.part === NO_PART ? p : p !== V.part)) return false;
    if (!V.q) return true;
    var sp = e.sp || {};
    return lc([e.n, p, sp['Property'], sp['Power'], sp['Special'], sp['장비 조건'], e.fl, D4EArma.line(e)].join(' ')).indexOf(lc(V.q)) >= 0;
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
      .filter(hit)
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
  function setOpts() {
    var ids = {};
    rows().forEach(function (d) {
      if (d.set) ids[d.set] = 1;
    });
    D4EHouse.setIds().forEach(function (id) {
      ids[id] = 1;
    });
    return [
      ['', '세팅 전체'],
      ['_common', '모든 세팅 공통']
    ].concat(
      Object.keys(ids).map(function (id) {
        return [id, setName(id)];
      })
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
      '"><select id="adbSet">' +
      optList(setOpts(), V.set) +
      '</select><select id="adbPart">' +
      optList(partOpts(), V.part) +
      '</select><select id="adbSort">' +
      optList(SORTS, V.sort) +
      '</select><span class="sp"></span>' +
      (g ? '<button data-adb="new">+ 새 아르마</button>' : '') +
      '<button class="ghost" data-adb="export" title="보이는 아르마를 파일(JSON)로 받아요 — 다른 세팅 · 백업용">파일로 내보내기</button>' +
      (g ? '<button class="ghost" data-adb="import" title="내보낸 파일을 다시 넣어요. 같은 아르마는 덮어써요">파일에서 넣기</button>' : '') +
      (g ? '<button class="ghost" data-adb="seed" title="맵툴 캠페인의 아르마 카드 23장을 보는 세팅에 넣어요">대투기장 카드 들여오기</button>' : '') +
      '<input type="file" id="adbFile" accept=".json,application/json" hidden>'
    );
  }
  function rowHtml(d) {
    var e = d.el,
      w = wearers(d.id).length,
      bits = [D4EArma.partOf(e) || '부위 없음', '슬롯 ' + D4EArma.costOf(e), lvOf(e) ? lvOf(e) + '레벨' : '', setName(d.set)].filter(Boolean);
    return (
      '<div class="drow adb-row' +
      (V.sel === d.id ? ' on' : '') +
      '" data-adb-id="' +
      esc(d.id) +
      '">' +
      pic(e, 'adb-ic') +
      '<b>' +
      esc(e.n) +
      '</b><span>' +
      esc(bits.join(' · ')) +
      '</span>' +
      (w ? '<em class="adb-w" title="낀 캐릭터 ' + w + '명">' + w + '명 낌</em>' : '') +
      '</div>'
    );
  }
  function line(label, v) {
    return v ? '<p class="adb-l"><b>' + label + '</b> ' + esc(v).replace(/\n/g, '<br>') + '</p>' : '';
  }
  function viewHtml(d) {
    if (!d) return '<p class="hint">왼쪽에서 아르마를 고르면 내용과 낀 캐릭터가 여기에 나와요.</p>';
    var e = d.el,
      sp = e.sp || {},
      w = wearers(d.id),
      g = gm();
    return (
      '<div class="adb-v"><div class="adb-head">' +
      pic(e, 'adb-big') +
      '<div><h3>' +
      esc(e.n) +
      '</h3><p class="hint">' +
      esc([D4EArma.partOf(e) || '부위 없음', '슬롯 ' + D4EArma.costOf(e), setName(d.set)].join(' · ')) +
      '</p>' +
      (D4EArma.statsKo(e) ? '<p class="adb-stat">' + esc(D4EArma.statsKo(e)) + '</p>' : '') +
      '</div></div>' +
      line('장비 조건', [lvOf(e) ? lvOf(e) + '레벨 이상' : '', sp['장비 조건']].filter(Boolean).join(' · ')) +
      line('같이 못 끼는 부위', sp['착용 불가 부위']) +
      line('끼면 슬롯', sp['슬롯 더함'] ? '+' + sp['슬롯 더함'] : '') +
      line(
        '고르기',
        (e.pick || [])
          .map(function (p) {
            return p.n;
          })
          .join(' / ')
      ) +
      line('늘 켜진 효과', sp['Property']) +
      line('파워', D4EArma.powerKo(sp['Power'])) +
      line('그 밖의 효과', sp['Special']) +
      line('자동화 · 파워', (e.auto || {}).pw) +
      line('자동화 · 패시브', (e.auto || {}).pas) +
      line('설명', e.fl) +
      '<p class="adb-l"><b>낀 캐릭터</b> ' +
      (V.wear ? (w.length ? esc(w.join(', ')) : '아직 없어요') : '읽는 중…') +
      '</p>' +
      (g
        ? '<p class="adb-acts"><button data-adb="edit">고치기</button><button class="ghost" data-adb="copy" title="같은 내용으로 새 아르마를 만들어요(저장해야 생겨요)">복제</button><button class="ghost" data-adb="del">지우기</button></p>'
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
    $('adbCount').textContent = L.length + '개' + (L.length !== rows().length ? ' (전체 ' + rows().length + ')' : '');
    $('adbList').innerHTML = L.length
      ? L.map(rowHtml).join('')
      : '<p class="hint">' + (rows().length ? '조건에 맞는 아르마가 없어요.' : '아직 아르마가 없어요.') + '</p>';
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
  async function del(d) {
    if (!A().canGM('하우스룰')) return;
    var w = wearers(d.id),
      ask = '아르마 「' + d.el.n + '」를 지울까요?' + (w.length ? '\n지금 낀 캐릭터: ' + w.join(', ') + ' — 그 시트에서도 빠져요.' : '');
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
    if (!list.length) return alert('이 파일에서 아르마를 찾지 못했어요.');
    if (!confirm('아르마 ' + list.length + '개를 넣을까요? 이미 있는 것은 파일 내용으로 바뀌어요. 팀 모두에게 반영돼요.')) return;
    var group = {};
    list.forEach(function (x) {
      var s = x.set && sets[x.set] ? x.set : x.set ? fallback : '';
      (group[s] = group[s] || []).push(x.el);
    });
    for (var s in group) {
      if (s) await D4EHouse.putEls(group[s], s);
      else for (var i = 0; i < group[s].length; i++) await D4EHouse.saveEl(group[s][i], true);
    }
    A().status('아르마 ' + list.length + '개를 넣었어요');
    render();
  }

  /* ---------- 누르기 ---------- */
  function act(k) {
    var d = byId(V.sel),
      set = V.set && V.set !== '_common' ? V.set : '';
    if (k === 'new') D4EArma.edit(null, set, { common: V.set === '_common', saved: afterSave });
    else if (k === 'seed') D4EArma.importSeed(set || undefined);
    else if (k === 'export') exportFile();
    else if (k === 'import') $('adbFile').click();
    else if (d && k === 'edit') editOf(d, false);
    else if (d && k === 'copy') editOf(d, true);
    else if (d && k === 'del') del(d);
  }
  function wire() {
    var root = $('adbBody');
    if (root._w) return;
    root._w = 1;
    root.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-adb]'),
        r = ev.target.closest('[data-adb-id]');
      if (b) act(b.getAttribute('data-adb'));
      else if (r) {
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
      var t = ev.target,
        k = { adbSet: 'set', adbPart: 'part', adbSort: 'sort' }[t.id];
      if (k) {
        V[k] = t.value;
        renderList();
      } else if (t.id === 'adbFile' && t.files[0]) {
        importFile(t.files[0]).catch(function (err) {
          alert('넣지 못했어요: ' + err.message);
        });
        t.value = '';
      }
    });
  }
  window.D4EArmaDb = { render: render };
})();
