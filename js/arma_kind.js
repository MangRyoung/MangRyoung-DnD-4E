/* 아르마 분류(12-22 망령 「카테고리 재정렬하고 수정/편집도 가능하게」): 이름 · 색 · 차례를 GM 이 고친다. 부위(같은 것끼리 못 끼는 규칙)와는 따로다.
 * 저장 자리 = kind dnd4e_cfg 의 arma_kinds 문서 {list: [{k 열쇠, n 이름, c 색}]}. 없으면 DEF.
 * 아르마마다의 분류는 sp['분류'](이름 그대로). 비어 있으면 RULES 가 부위 · 이름 · 효과 글을 읽어 정한다 */
(function () {
  'use strict';
  var esc = D4EUtil.esc,
    DOC = 'arma_kinds';
  /* 캠페인 맵에 아르마를 줄 세워 둔 분류. 열쇠 k 는 RULES 가 가리키는 이름표라 이름을 바꿔도 그대로다 */
  var DEF = [
    { k: 'main', n: '주 방어구', c: '#5f6f86' },
    { k: 'sub', n: '보조 방어구', c: '#3f7a68' },
    { k: 'atk', n: '공격성', c: '#a3323b' },
    { k: 'move', n: '기동', c: '#2f74a8' },
    { k: 'potion', n: '비약', c: '#4f8a3a' },
    { k: 'etc', n: '보조', c: '#80529a' }
  ];
  /* [분류 열쇠, 부위 · 이름에서 찾는 말, 효과 글에서 찾는 말] — 위에서부터 처음 맞는 것. 아무것도 아니면 etc */
  var RULES = [
    ['potion', /비약|영약|증강제|촉매제|연무제|물약/, null],
    ['main', /주 방어구/, null],
    ['sub', /보조 방어구/, null],
    ['atk', /공격성/, null],
    ['move', /기동/, null],
    ['etc', /장식품/, null],
    ['sub', null, /(AC|체질|반사|의지|방어)[^.]{0,14}[+＋]\d|저항 \d|임시 HP|최대 HP/],
    ['atk', null, /명중(했을|한 뒤|에)|피해에|명중\/피해/],
    ['move', null, /순보|이동력/]
  ];

  function list() {
    var own = window.D4EHouse && D4EHouse.cfgDoc(DOC);
    return own && Array.isArray(own.list) && own.list.length ? own.list : DEF;
  }
  function byKey(key) {
    var L = list();
    return (
      L.filter(function (x) {
        return x.k === key;
      })[0] || null
    );
  }
  function ownOf(e) {
    return String((e.sp || {})['분류'] || '').trim();
  }
  function of(e) {
    var own = ownOf(e);
    if (own) return own;
    var sp = e.sp || {},
      name = D4EArma.partOf(e) + ' ' + (e.n || ''),
      text = [D4EArma.statsKo(e), sp['Property'], sp['Power'], sp['Special']].filter(Boolean).join(' '),
      hit = RULES.filter(function (r) {
        return byKey(r[0]) && ((r[1] && r[1].test(name)) || (r[2] && r[2].test(text)));
      })[0],
      L = list();
    return ((hit && byKey(hit[0])) || byKey('etc') || L[L.length - 1]).n;
  }
  /* 분류 이름들: 정한 차례대로 + 아르마에 직접 적은 다른 이름 */
  function names(els) {
    var out = list().map(function (x) {
      return x.n;
    });
    els.forEach(function (e) {
      var n = of(e);
      if (out.indexOf(n) < 0) out.push(n);
    });
    return out;
  }
  function color(name) {
    var x = list().filter(function (y) {
      return y.n === name;
    })[0];
    return x ? x.c : '#8a7650';
  }

  /* ---------- 분류 고치기 창 ---------- */
  var rows = [];
  function boxOf() {
    var box = document.getElementById('armaKind');
    if (!box) {
      box = document.createElement('div');
      box.id = 'armaKind';
      box.className = 'mtbox';
      document.body.appendChild(box);
    }
    return box;
  }
  function armas() {
    return D4EHouse.all()
      .map(function (d) {
        return d.el;
      })
      .filter(D4EArma.is);
  }
  function countOf(name, els) {
    return els.filter(function (e) {
      return of(e) === name;
    }).length;
  }
  function rowHtml(x, i) {
    return (
      '<div class="ak-row"><input type="color" data-ak-c="' +
      i +
      '" value="' +
      esc(x.c) +
      '" aria-label="색"><input type="text" data-ak-n="' +
      i +
      '" value="' +
      esc(x.n) +
      '" placeholder="분류 이름" aria-label="분류 이름"><span class="hint">' +
      (x.old ? x.count + '개' : '새것') +
      '</span><button class="mini ghost" data-ak="up" data-i="' +
      i +
      '"' +
      (i ? '' : ' disabled') +
      ' aria-label="위로" title="위로">↑</button><button class="mini ghost" data-ak="down" data-i="' +
      i +
      '"' +
      (i < rows.length - 1 ? '' : ' disabled') +
      ' aria-label="아래로" title="아래로">↓</button><button class="mini ghost" data-ak="del" data-i="' +
      i +
      '"' +
      (rows.length > 1 ? '' : ' disabled') +
      ' aria-label="지우기" title="이 분류를 없애요. 들어 있던 아르마는 저절로 정하는 분류로 가요">×</button></div>'
    );
  }
  function shell() {
    return (
      '<div class="mtin ak"><button class="mtx" data-ak="x" aria-label="닫기">×</button><h3>아르마 분류 고치기</h3>' +
      '<p class="hint">이름을 바꾸면 그 분류의 아르마도 같이 바뀌어요. 아르마 하나의 분류는 목록에서 골라 카드 아래 「분류 바꾸기」로 바꿔요.</p>' +
      '<div class="ak-list"></div><p class="ak-foot"><button class="mini ghost" data-ak="add">+ 분류</button><span class="hint" data-ak-msg></span><button data-ak="save">저장</button></p></div>'
    );
  }
  function draw(box) {
    box.querySelector('.ak-list').innerHTML = rows.map(rowHtml).join('');
  }
  function move(i, d) {
    var x = rows.splice(i, 1)[0];
    rows.splice(i + d, 0, x);
  }
  /* 저장해도 되는지: 빈 이름 · 같은 이름 · 맵툴 매크로가 걸리는 글자 */
  function wrong() {
    var seen = {};
    for (var i = 0; i < rows.length; i++) {
      var n = rows[i].n.trim();
      if (!n) return '이름이 빈 분류가 있어요.';
      if (/["'<>&,\[\]{}\\]/.test(n)) return '이름에 따옴표 · 쉼표 · 괄호([ ] { } < >)는 못 써요.';
      if (seen[n]) return '「' + n + '」가 둘이에요.';
      seen[n] = 1;
    }
    return '';
  }
  /* 이름이 바뀌었거나 없어진 분류를 적어 둔 아르마들을 고친 사본 */
  function movedArmas(before) {
    var to = {};
    before.forEach(function (x) {
      var now = rows.filter(function (r) {
        return r.old === x.n;
      })[0];
      to[x.n] = now ? now.n.trim() : '';
    });
    return armas()
      .filter(function (e) {
        var own = ownOf(e);
        return own && to[own] !== undefined && to[own] !== own;
      })
      .map(function (e) {
        var el = JSON.parse(JSON.stringify(e));
        el.sp['분류'] = to[ownOf(e)];
        if (!el.sp['분류']) delete el.sp['분류'];
        return el;
      });
  }
  async function save() {
    var els = movedArmas(list());
    await D4EHouse.saveCfg(DOC, {
      list: rows.map(function (r) {
        return { k: r.k || '', n: r.n.trim(), c: r.c };
      })
    });
    await D4EHouse.putEls(els);
    return els;
  }
  function open(done) {
    if (!D4EApp.canGM('하우스룰')) return;
    var box = boxOf(),
      els = armas();
    rows = list().map(function (x) {
      return { k: x.k, n: x.n, c: x.c, old: x.n, count: countOf(x.n, els) };
    });
    var say = function (t) {
      box.querySelector('[data-ak-msg]').textContent = t;
    };
    box.innerHTML = shell();
    draw(box);
    box.oninput = function (ev) {
      var n = ev.target.getAttribute('data-ak-n'),
        c = ev.target.getAttribute('data-ak-c');
      if (n !== null) rows[+n].n = ev.target.value;
      if (c !== null) rows[+c].c = ev.target.value;
      say('');
    };
    box.onclick = async function (ev) {
      var b = ev.target.closest('[data-ak]');
      if (!b) return;
      var k = b.getAttribute('data-ak'),
        i = +b.getAttribute('data-i');
      if (k === 'x') box.style.display = 'none';
      else if (k === 'up' || k === 'down') move(i, k === 'up' ? -1 : 1);
      else if (k === 'del') rows.splice(i, 1);
      else if (k === 'add') rows.push({ k: '', n: '', c: '#8a7650', old: '', count: 0 });
      if (k !== 'save') return draw(box);
      if (wrong()) return say(wrong());
      b.disabled = true;
      say('저장하는 중…');
      try {
        var moved = await save();
        box.style.display = 'none';
        done(moved);
      } catch (err) {
        b.disabled = false;
        say('저장하지 못했어요: ' + err.message);
      }
    };
    box.style.display = 'flex';
  }
  window.D4EArmaKind = { list: list, of: of, names: names, color: color, open: open };
})();
