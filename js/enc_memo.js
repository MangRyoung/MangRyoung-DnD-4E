/* 조우 메모 읽는 화면 (12-15 망령 「조우에 기믹도」 — 기믹 · 라운드 흐름처럼 긴 메모를 세션 중에 읽을 수 있게)
 * 글은 조우의 e.note 하나뿐이고 여기서는 보이는 꼴만 만든다: 줄 머리의 [제목] 이 항목 하나, 그 아래 빈칸으로 시작하는 줄은 딸린 줄.
 * [눈금] 줄은 세션 중에 눌러서 세는 칸이 된다(12-16 망령 「조우 재검토 해서 개선할거 해보고」 — 손으로 세던 기믹 눈금):
 *   [눈금] 졸음 0/6 (2 명중 -2; 6 잠든다) | 소란×4 0/5 | 남은 실 4/4   =  이름(×칸 수) 시작/최대 (값 글; 값 글)
 *   센 값은 조우 문서가 아니라 이 브라우저에만 둔다(판을 돌리는 GM 의 것 · 「처음으로」 로 되돌린다).
 * [기믹 …] 은 강조 카드이자 맵툴 맵의 메모 단추(12-23, 아래 「기믹 → 맵툴 메모」). 메모가 있으면 읽는 화면으로 열고 「고치기」 로 글 칸을 편다. enc.js 가 html() 을 넣고 클릭을 handle() 에 넘긴다. */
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

  /* ---------- 기믹 → 맵툴 메모 ----------
   * 12-23 망령 「조우제작기에 저런 기믹 메모를 적어놓을 수 있어야겠다」 · 「스킬체크 요구 창 같은 것도」 · 「비공개였다가 공개로 전환」:
   *   [기믹 · 무너지는 다리] 글        → GM 만 보는 메모 단추(맵툴에서 「공개로 바꾸기」 를 누르면 PL 단추로 옮겨 간다)
   *   [공개 기믹 · 뜨거운 증기] 글     → 처음부터 PL 도 누르는 메모 단추
   *     판정: 곡예 15, 운동 DC 17      → 카드에 「굴리기」(기능 이름은 맵툴 토큰의 기능 이름 그대로)
   * 맵툴 맵을 받을 때 enc_gim.js 가 이 꼴을 토큰 둘(「조우 기믹」 · 「조우 기믹 (GM)」)의 단추로 만든다 */
  var GIM_HEAD = /^(공개\s*)?기믹\s*(?:[·:\-]\s*)?(.*)$/,
    GIM_CHECK = /^\s*(.+?)\s*(?:DC\s*)?(\d+)\s*$/i;
  /* 「곡예 15, 운동 DC 17」 → [['곡예', 15], ['운동', 17]] */
  function checksOf(text) {
    return String(text || '')
      .split(/[,，、]/)
      .map(function (p) {
        var m = GIM_CHECK.exec(p);
        return m ? [m[1], +m[2]] : null;
      })
      .filter(Boolean);
  }
  /* 항목 하나 → {t 이름, s 글(딸린 줄은 줄바꿈), ck 판정, pub 공개} 또는 기믹이 아니면 null */
  function gimmickOf(x) {
    var head = GIM_HEAD.exec(String(x.h || '').trim());
    if (!head) return null;
    var lines = x.t ? [x.t] : [],
      ck = [];
    x.sub.forEach(function (row) {
      if (row[0] === '판정') ck = ck.concat(checksOf(row[1]));
      else lines.push((row[0] ? row[0] + ': ' : '') + row[1]);
    });
    return { t: (head[2] || '').trim() || '기믹', s: lines.join('\n'), ck: ck, pub: !!head[1] };
  }
  function gimmicks(note) {
    return parse(note).map(gimmickOf).filter(Boolean);
  }
  /* 읽는 화면 카드 머리의 꼬리표: 맵툴에서 누가 보는 단추가 되는지 · 굴릴 판정 */
  function gimmickTags(g) {
    return (
      '<span class="mm-mt' +
      (g.pub ? ' pub' : '') +
      '" title="맵툴 맵을 받으면 「' +
      (g.pub ? '조우 기믹' : '조우 기믹 (GM)') +
      '」 토큰의 메모 단추가 돼요">' +
      (g.pub ? '맵툴 · 공개' : '맵툴 · GM만') +
      '</span>' +
      g.ck
        .map(function (c) {
          return '<span class="mm-ck">' + esc(c[0]) + ' DC ' + c[1] + '</span>';
        })
        .join('')
    );
  }

  function itemHtml(x) {
    var g = gimmickOf(x),
      cls = !x.h ? 'lead' : g ? 'gim' : '';
    return (
      '<div class="mm ' +
      cls +
      '">' +
      (x.h ? '<b>' + esc(x.h) + (g ? gimmickTags(g) : '') + '</b>' : '') +
      (x.t ? '<p>' + esc(x.t) + '</p>' : '') +
      (x.sub.length
        ? '<ul>' +
          x.sub
            .filter(function (s) {
              return !(g && s[0] === '판정');
            })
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
      '</textarea><small class="encmemo-tip">[기믹 · 이름] 은 맵툴 맵에 GM 만 보는 메모 단추로, [공개 기믹 · 이름] 은 PL 도 누르는 단추로 나가요. 그 아래 줄을 한 칸 들여 「판정: 곡예 15, 운동 17」 이라고 적으면 카드에 굴리기가 붙어요.</small></div>'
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

  window.D4EEncMemo = { html: html, handle: handle, gimmicks: gimmicks };
})();
