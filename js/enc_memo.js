/* 조우 메모 읽는 화면 (12-15 망령 「조우에 기믹도」 — 기믹 · 라운드 흐름처럼 긴 메모를 세션 중에 읽을 수 있게)
 * 글은 조우의 e.note 하나뿐이고 여기서는 보이는 꼴만 만든다: 줄 머리의 [제목] 이 항목 하나, 그 아래 빈칸으로 시작하는 줄은 딸린 줄.
 * [눈금] 줄은 세션 중에 눌러서 세는 칸이 된다(12-16 망령 「조우 재검토 해서 개선할거 해보고」 — 손으로 세던 기믹 눈금):
 *   [눈금] 졸음 0/6 (2 명중 -2; 6 잠든다) | 소란×4 0/5 | 남은 실 4/4   =  이름(×칸 수) 시작/최대 (값 글; 값 글)
 *   센 값은 조우 문서가 아니라 이 브라우저에만 둔다(판을 돌리는 GM 의 것 · 「처음으로」 로 되돌린다).
 * [기믹 …] 은 강조 카드. 메모가 있으면 읽는 화면으로 열고 「고치기」 로 글 칸을 편다. enc.js 가 html() 을 넣고 클릭을 handle() 에 넘긴다. */
(function () {
  'use strict';
  var esc = D4EUtil.esc;

  /* 글 → [{h 제목, t 첫 줄, sub [[이름, 글]]}] */
  function parse(note) {
    var out = [];
    String(note || '')
      .split('\n')
      .forEach(function (raw) {
        var line = raw.trim(),
          last = out[out.length - 1],
          head = /^\[([^\]]{1,40})\]\s*(.*)$/.exec(line);
        if (!line) return;
        if (head) out.push({ h: head[1], t: head[2], sub: [] });
        else if (last && /^\s/.test(raw)) {
          var kv = /^([^:.。]{1,24}):\s*(.+)$/.exec(line);
          last.sub.push(kv ? [kv[1], kv[2]] : ['', line]);
        } else out.push({ h: '', t: line, sub: [] });
      });
    return out;
  }
  /* ---------- 눈금 ---------- */
  var GAUGE = /^(.+?)(?:\s*×\s*(\d+))?\s+(\d+)\s*\/\s*(\d+)(?:\s*\((.+)\))?$/;
  /* 글 → [{n 이름, k 칸 수, v 시작, max, at [[값, 글]]}]. 시작이 최대면 줄어드는 눈금(값 이하가 되면 닿음) */
  function parseGauges(text) {
    return String(text || '')
      .split('|')
      .map(function (p) {
        var m = GAUGE.exec(p.trim());
        if (!m) return null;
        return {
          n: m[1],
          k: Math.min(8, +m[2] || 1),
          v: +m[3],
          max: +m[4],
          at: (m[5] || '')
            .split(';')
            .map(function (x) {
              var a = /^\s*(\d+)\s+(.+?)\s*$/.exec(x);
              return a ? [+a[1], a[2]] : ['', x.trim()];
            })
            .filter(function (a) {
              return a[1];
            })
        };
      })
      .filter(Boolean);
  }
  var KEY = 'd4e_gauge_';
  function stateOf(id) {
    try {
      return JSON.parse(localStorage.getItem(KEY + id) || '{}');
    } catch (e) {
      return {};
    }
  }
  function saveState(id, st) {
    try {
      if (st) localStorage.setItem(KEY + id, JSON.stringify(st));
      else localStorage.removeItem(KEY + id);
    } catch (e) {}
  }
  function valueOf(st, g, i) {
    var v = (st[g.n] || [])[i];
    return v == null ? g.v : Math.max(0, Math.min(g.max, v));
  }
  function hintHtml(g, v) {
    var down = g.v === g.max;
    return g.at
      .map(function (a) {
        var on = a[0] !== '' && (down ? v <= a[0] : v >= a[0]);
        return '<small' + (on ? ' class="on"' : '') + '>' + (a[0] === '' ? '' : a[0] + ' ') + esc(a[1]) + '</small>';
      })
      .join('');
  }
  function gaugeHtml(g, st) {
    var cells = '',
      top = 0;
    for (var i = 0; i < g.k; i++) {
      var v = valueOf(st, g, i);
      top = i ? Math.max(top, v) : v;
      cells +=
        '<span class="gz-c' +
        (v === (g.v === g.max ? 0 : g.max) ? ' full' : '') +
        '">' +
        (g.k > 1 ? '<i>' + (i + 1) + '</i>' : '') +
        '<button data-gz="-1" data-gi="' +
        i +
        '" aria-label="' +
        esc(g.n) +
        ' 내리기">−</button><b>' +
        v +
        '</b><button data-gz="1" data-gi="' +
        i +
        '" aria-label="' +
        esc(g.n) +
        ' 올리기">+</button></span>';
    }
    return (
      '<div class="gz" data-gn="' +
      esc(g.n) +
      '"><span class="gz-n">' +
      esc(g.n) +
      ' <em>/ ' +
      g.max +
      '</em></span><span class="gz-cs">' +
      cells +
      '</span>' +
      hintHtml(g, top) +
      '</div>'
    );
  }
  function gaugesOf(note) {
    return parse(note)
      .filter(function (x) {
        return x.h === '눈금';
      })
      .reduce(function (a, x) {
        return a.concat(parseGauges(x.t));
      }, []);
  }
  function gaugesHtml(note, id) {
    var G = gaugesOf(note),
      st = stateOf(id);
    if (!G.length) return '';
    return (
      '<div class="gzs">' +
      G.map(function (g) {
        return gaugeHtml(g, st);
      }).join('') +
      '<button class="mini ghost" data-gzreset title="모든 눈금을 시작 값으로">처음으로</button></div>'
    );
  }
  /* 눌러서 세기: 큰 수(HP 같은 것)는 10씩 */
  function count(btn, note, id) {
    var box = btn.closest('.gz'),
      name = box.getAttribute('data-gn'),
      i = +btn.getAttribute('data-gi'),
      st = stateOf(id),
      g = gaugesOf(note).filter(function (x) {
        return x.n === name;
      })[0];
    if (!g) return;
    var vals = [];
    for (var j = 0; j < g.k; j++) vals.push(valueOf(st, g, j));
    vals[i] = Math.max(0, Math.min(g.max, vals[i] + +btn.getAttribute('data-gz') * (g.max > 30 ? 10 : 1)));
    st[name] = vals;
    saveState(id, st);
  }

  function itemHtml(x) {
    var cls = !x.h ? 'lead' : /^기믹/.test(x.h) ? 'gim' : '';
    return (
      '<div class="mm ' +
      cls +
      '">' +
      (x.h ? '<b>' + esc(x.h) + '</b>' : '') +
      (x.t ? '<p>' + esc(x.t) + '</p>' : '') +
      (x.sub.length
        ? '<ul>' +
          x.sub
            .map(function (s) {
              return '<li>' + (s[0] ? '<em>' + esc(s[0]) + '</em> ' : '') + esc(s[1]) + '</li>';
            })
            .join('') +
          '</ul>'
        : '') +
      '</div>'
    );
  }
  function viewHtml(note) {
    return parse(note)
      .filter(function (x) {
        return x.h !== '눈금';
      })
      .map(itemHtml)
      .join('');
  }
  function html(note, id) {
    var has = !!String(note || '').trim();
    return (
      '<div class="encmemo' +
      (has ? ' read' : '') +
      '"><div class="encmemo-h"><b>조우 메모</b><button class="mini ghost" data-memo>' +
      (has ? '고치기' : '읽는 화면') +
      '</button></div><div class="encmemo-g">' +
      gaugesHtml(note, id) +
      '</div><div class="encmemo-v">' +
      viewHtml(note) +
      '</div><textarea id="encNote" rows="3" placeholder="전술 · 지형 효과 · 증원 시점 같은 것 (GM만 봐요). 줄 머리에 [기믹] 처럼 제목을 적으면 읽는 화면에서 카드로 나뉘고, [눈금] 졸음 0/6 (2 명중 -2; 6 잠든다) 처럼 적으면 눌러서 세는 칸이 생겨요">' +
      esc(note || '') +
      '</textarea></div>'
    );
  }
  /* 「고치기」 ↔ 「읽는 화면」. 글 칸은 글 길이만큼 펴 준다 */
  function toggle(btn, id) {
    var box = btn.closest('.encmemo'),
      ta = box.querySelector('textarea'),
      read = box.classList.toggle('read');
    btn.textContent = read ? '고치기' : '읽는 화면';
    if (read) {
      box.querySelector('.encmemo-v').innerHTML = viewHtml(ta.value);
      box.querySelector('.encmemo-g').innerHTML = gaugesHtml(ta.value, id);
    } else {
      ta.style.height = Math.min(ta.scrollHeight + 4, 640) + 'px';
      ta.focus({ preventScroll: true });
    }
  }

  /* 조우 화면의 클릭. 메모 쪽 것이면 처리하고 true */
  function handle(t, e) {
    var id = e.id || 'new',
      box = t.closest('.encmemo'),
      btn = t.closest('[data-memo],[data-gz],[data-gzreset]');
    if (!box || !btn) return false;
    if (btn.hasAttribute('data-memo')) toggle(btn, id);
    else {
      if (btn.hasAttribute('data-gzreset')) saveState(id, null);
      else count(btn, e.note, id);
      box.querySelector('.encmemo-g').innerHTML = gaugesHtml(e.note, id);
    }
    return true;
  }

  window.D4EEncMemo = { html: html, handle: handle };
})();
