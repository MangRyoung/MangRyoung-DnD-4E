/* 조우 폴더 (12-15 망령 「조우 제작기 폴더 기능 만들어서 분류해둬」)
 * 폴더 하나 = 공유 DB 문서 하나(kind = dnd4e_encfold · {n 이름, p 윗폴더 id, see 볼 사람, set 이 캠페인의 세팅, at}). 조우에는 e.fold 에 폴더 id 만 적는다(없거나 지워진 폴더면 맨 위).
 * 12-30: 맨 위 폴더 하나가 캠페인 하나고, 「볼 사람」(js/enc_see.js)이 붙는다. 「몬스터 목록」의 만든 몬스터도 m.fold 에 이 폴더를 적어 캠페인별로 나눈다.
 * 폴더 안에 폴더를 둘 수 있다(캠페인 → 막). 폴더를 지워도 안의 조우 · 폴더는 지워지지 않고 윗폴더로 올라간다.
 * 목록 화면은 enc.js 가 부른다: load() · listHtml(조우 목록, 카드 그리기) · handle(클릭) · wire(끌어 놓기). */
(function () {
  'use strict';
  var KIND = 'dnd4e_encfold',
    ENCKIND = 'dnd4e_enc',
    CUR_KEY = 'd4e_encfold';
  var esc = D4EUtil.esc,
    SEE = window.D4EEncSee; /* 볼 사람(js/enc_see.js) */
  var folds = [],
    cur = '',
    form = null /* {mode: 'new' | 'ren' | 'see' | 'del', id} — 이름 칸 · 지우기 확인을 브라우저 창 대신 화면 안에서 */,
    host = null; /* enc.js 가 넘겨주는 것: {list(), replace(조우), render(), msg(글)} */

  function byId(id) {
    return folds.filter(function (f) {
      return f.id === id;
    })[0];
  }
  function parentOf(f) {
    return f && f.p && byId(f.p) ? f.p : '';
  }
  function foldOf(e) {
    return e.fold && byId(e.fold) ? e.fold : '';
  }
  function byName(a, b) {
    return String(a.n || a.name || '').localeCompare(String(b.n || b.name || ''), 'ko', { numeric: true });
  }
  function kids(id) {
    return folds
      .filter(function (f) {
        return parentOf(f) === id;
      })
      .sort(byName);
  }
  /* 맨 위부터 이 폴더까지. 서로를 윗폴더로 가리키는 잘못된 자료에서도 멈춘다 */
  function pathOf(id) {
    var out = [],
      f = byId(id);
    while (f && out.indexOf(f) < 0) {
      out.unshift(f);
      f = byId(f.p);
    }
    return out;
  }
  /* 이 폴더가 든 캠페인(맨 위 폴더) id. 없는 폴더면 '' */
  function topOf(id) {
    return (pathOf(id)[0] || { id: '' }).id;
  }
  /* 새 몬스터를 넣어 둘 캠페인: 지금 연 폴더의 캠페인, 아니면 볼 사람을 정해 둔 캠페인이 하나뿐일 때 그것 */
  function home() {
    var mine = kids('').filter(SEE.closed);
    return topOf(cur) || (mine.length === 1 ? mine[0].id : '');
  }
  function inside(id, top) {
    return pathOf(id).some(function (f) {
      return f.id === top;
    });
  }
  function encsIn(id, deep) {
    return host.list().filter(function (e) {
      var at = foldOf(e);
      return at === id || (deep && at && inside(at, id));
    });
  }
  function go(id) {
    cur = byId(id) ? id : '';
    form = null;
    try {
      localStorage.setItem(CUR_KEY, cur);
    } catch (e) {}
  }

  /* ---------- 읽기 · 쓰기 ---------- */
  async function load() {
    folds = (await D4EShare.list(KIND)).map(function (r) {
      return Object.assign({}, r.data, { id: r.id });
    });
    var last = '';
    try {
      last = localStorage.getItem(CUR_KEY) || '';
    } catch (e) {}
    go(last);
  }
  /* 저장한 뒤 다시 읽는다: 맨 위로 나온 폴더에는 DB 가 볼 사람(own · see)을 적는다 */
  async function putFold(f) {
    await D4EShare.put(f.id, Object.assign({}, f, { p: f.p || '', at: Date.now() }), KIND);
    var r = await D4EShare.get(f.id, KIND);
    folds = folds
      .filter(function (x) {
        return x.id !== f.id;
      })
      .concat(Object.assign({}, r.data, { id: f.id }));
  }
  /* 폴더만 바꾼다: 그 사이 다른 사람이 고친 조우를 옛 사본으로 덮지 않게 지금 것을 다시 받아서 쓴다 */
  async function moveEnc(id, to) {
    var r = await D4EShare.get(id, ENCKIND);
    if (!r || !r.data) throw new Error('조우를 찾지 못했어요.');
    var d = Object.assign({}, r.data, { id: id, fold: to });
    await D4EShare.put(id, d, ENCKIND);
    host.replace(d);
  }
  async function moveFold(id, to) {
    var f = byId(id);
    if (!f || id === to || inside(to, id)) throw new Error('폴더를 자기 안으로 옮길 수는 없어요.');
    await putFold(Object.assign({}, f, { p: to }));
  }
  async function delFold(id) {
    var up = parentOf(byId(id)),
      E = encsIn(id),
      K = kids(id);
    for (var i = 0; i < E.length; i++) await moveEnc(E[i].id, up);
    for (var j = 0; j < K.length; j++) await moveFold(K[j].id, up);
    await D4EMon.refold(id, up);
    await D4EShare.del(id, KIND);
    folds = folds.filter(function (f) {
      return f.id !== id;
    });
    if (cur === id) go(up);
  }
  async function submit(name) {
    name = String(name || '').trim();
    if (/new|ren/.test(form.mode) && !name) {
      document.getElementById('encFoldName').focus();
      return host.msg('폴더 이름을 적어 주세요.');
    }
    if (form.mode === 'new') await putFold({ id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), n: name, p: cur });
    else if (form.mode === 'ren') await putFold(Object.assign({}, byId(form.id), { n: name }));
    else if (form.mode === 'see') await putFold(Object.assign({}, byId(form.id), SEE.read(document.querySelector('.encfold-form'))));
    else await delFold(form.id);
    form = null;
    host.render();
  }

  /* ---------- 화면 ---------- */
  function crumbsHtml() {
    var P = pathOf(cur);
    return (
      '<nav class="encfold-path" aria-label="폴더 자리"><button data-fgo="" data-fdrop=""' +
      (cur ? '' : ' class="on"') +
      '>전체</button>' +
      P.map(function (f) {
        return (
          '<i>›</i><button data-fgo="' +
          esc(f.id) +
          '" data-fdrop="' +
          esc(f.id) +
          '"' +
          (f.id === cur ? ' class="on"' : '') +
          '>' +
          esc(f.n) +
          '</button>'
        );
      }).join('') +
      '<span class="sp"></span><button class="mini ghost" data-fnew>+ 폴더</button></nav>'
    );
  }
  function formHtml() {
    if (!form) return '';
    var f = byId(form.id) || {};
    if (form.mode === 'del')
      return (
        '<div class="encfold-form"><span>「' +
        esc(f.n) +
        '」 폴더를 지울까요? 안의 조우 ' +
        encsIn(form.id, true).length +
        '개는 지워지지 않고 ' +
        (parentOf(f) ? '윗자리로 올라가요' : '폴더 밖으로 나와 나에게만 보여요') +
        '.</span><button class="mini danger" data-fok>폴더 지우기</button><button class="mini ghost" data-fno>그만두기</button></div>'
      );
    if (form.mode === 'see')
      return (
        '<div class="encfold-form">' +
        SEE.pickHtml(f) +
        '<button class="mini" data-fok>저장</button><button class="mini ghost" data-fno>그만두기</button></div>'
      );
    return (
      '<div class="encfold-form"><input type="text" id="encFoldName" maxlength="40" placeholder="폴더 이름" aria-label="폴더 이름" value="' +
      esc(form.mode === 'ren' ? f.n : '') +
      '"><button class="mini" data-fok>' +
      (form.mode === 'ren' ? '이름 바꾸기' : '만들기') +
      '</button><button class="mini ghost" data-fno>그만두기</button>' +
      (form.mode === 'new' && !cur ? '<span class="hint">맨 위 폴더는 처음엔 나만 보여요. 만든 뒤 「볼 사람」에서 더해요.</span>' : '') +
      '</div>'
    );
  }
  function foldCard(f) {
    var E = encsIn(f.id, true),
      pics = E.filter(function (e) {
        return e.th;
      })
        .sort(byName)
        .slice(0, 4),
      sub = kids(f.id).length;
    return (
      '<div class="encfold" draggable="true" role="button" tabindex="0" data-fgo="' +
      esc(f.id) +
      '" data-fdrop="' +
      esc(f.id) +
      '" data-fdrag="' +
      esc(f.id) +
      '"><div class="encfold-th n' +
      pics.length +
      '">' +
      pics
        .map(function (e) {
          return '<img src="' + esc(e.th) + '" alt="" draggable="false">';
        })
        .join('') +
      '</div><div class="encfold-b"><b>' +
      esc(f.n) +
      '</b><span>' +
      (sub ? '폴더 ' + sub + ' · ' : '') +
      '조우 ' +
      E.length +
      '</span>' +
      (parentOf(f) ? '' : '<span class="encfold-see">볼 사람 · ' + esc(SEE.text(f)) + '</span>') +
      '<span class="encfold-f">' +
      moveHtml('fold', f.id, parentOf(f)) +
      (parentOf(f) ? '' : '<button class="mini ghost" data-fsees="' + esc(f.id) + '">볼 사람</button>') +
      '<button class="mini ghost" data-fren="' +
      esc(f.id) +
      '">이름</button><button class="mini ghost" data-fdel="' +
      esc(f.id) +
      '">지우기</button></span></div></div>'
    );
  }
  /* 휴대폰처럼 끌 수 없는 곳에서도 옮길 수 있게: 카드마다 폴더 고르는 칸 */
  function moveHtml(what, id, at) {
    var opts = [];
    (function walk(p, depth) {
      kids(p).forEach(function (f) {
        if (what === 'fold' && f.id === id) return;
        opts.push([f.id, '  '.repeat(depth) + f.n]);
        walk(f.id, depth + 1);
      });
    })('', 0);
    if (!opts.length) return '';
    return (
      '<select class="encfold-mv" data-fmv="' +
      what +
      '|' +
      esc(id) +
      '" title="다른 폴더로 옮기기" aria-label="다른 폴더로 옮기기">' +
      [['', '폴더 없음']]
        .concat(opts)
        .map(function (o) {
          return '<option value="' + esc(o[0]) + '"' + (o[0] === at ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
        })
        .join('') +
      '</select>'
    );
  }
  function listHtml(list, card) {
    var K = kids(cur),
      E = encsIn(cur);
    if (cur) E.sort(byName);
    return (
      crumbsHtml() +
      formHtml() +
      (K.length ? '<div class="encfolds">' + K.map(foldCard).join('') + '</div>' : '') +
      (E.length && !cur && K.length ? '<p class="hint encfold-out">폴더에 넣지 않은 조우는 만든 사람만 볼 수 있어요.</p>' : '') +
      (E.length
        ? '<div class="enccards">' + E.map(card).join('') + '</div>'
        : K.length
          ? ''
          : '<p class="hint">' +
            (list.length
              ? '이 폴더는 비어 있어요. 조우 카드를 폴더로 끌어다 놓거나, 카드의 폴더 칸에서 골라 옮겨요.'
              : '아직 저장한 조우가 없어요. 「+ 새 조우」로 시작해 보세요.') +
            '</p>')
    );
  }

  /* ---------- 조작 ---------- */
  async function run(job) {
    try {
      await job();
    } catch (e) {
      host.msg('폴더를 고치지 못했어요: ' + e.message);
    }
  }
  function openForm(mode, id) {
    form = { mode: mode, id: id || '' };
    host.render();
    var el = document.getElementById('encFoldName');
    if (el) {
      el.focus();
      el.select();
    }
  }
  /* 목록 화면의 클릭. 폴더 쪽 것이면 처리하고 true */
  function handle(t) {
    var hit = function (a) {
      var el = t.closest('[' + a + ']');
      return el ? el.getAttribute(a) : null;
    };
    if (t.closest('[data-fmv], .encsee, .encsee-set')) return true;
    if (hit('data-fnew') != null) openForm('new');
    else if (hit('data-fren') != null) openForm('ren', hit('data-fren'));
    else if (hit('data-fsees') != null) openForm('see', hit('data-fsees'));
    else if (hit('data-fdel') != null) openForm('del', hit('data-fdel'));
    else if (hit('data-fno') != null) {
      form = null;
      host.render();
    } else if (hit('data-fok') != null) {
      var el = document.getElementById('encFoldName');
      run(function () {
        return submit(el && el.value);
      });
    } else if (hit('data-fgo') != null) {
      go(hit('data-fgo'));
      host.render();
    } else return false;
    return true;
  }
  function move(what, id, to) {
    var at = host.list().filter(function (e) {
      return e.id === id;
    })[0];
    if ((what === 'fold' ? parentOf(byId(id)) : at && foldOf(at)) === to) return; /* 이미 거기 있으면 저장하지 않는다 */
    return run(async function () {
      await (what === 'fold' ? moveFold : moveEnc)(id, to);
      host.render();
      host.msg('「' + (to ? byId(to).n : '전체') + '」(으)로 옮겼어요.');
    });
  }
  function wireDrag(root) {
    var drag = null,
      mark = function (el) {
        root.querySelectorAll('.fdrop').forEach(function (x) {
          if (x !== el) x.classList.remove('fdrop');
        });
        if (el) el.classList.add('fdrop');
      },
      target = function (ev) {
        var el = drag && ev.target.closest('[data-fdrop]');
        return el && !(drag.what === 'fold' && inside(el.getAttribute('data-fdrop'), drag.id)) ? el : null;
      };
    root.addEventListener('dragstart', function (ev) {
      var f = ev.target.closest('[data-fdrag]'),
        e = ev.target.closest('.enccard[data-eid]');
      drag = f ? { what: 'fold', id: f.getAttribute('data-fdrag') } : e ? { what: 'enc', id: e.getAttribute('data-eid') } : null;
      if (!drag) return;
      ev.dataTransfer.effectAllowed = 'move';
      ev.dataTransfer.setData('text/plain', drag.id);
    });
    /* 끄는 동안은 어디서든 받겠다고 해 둔다. 폴더 위에서만 받으면, 휙 던질 때 그 위의 신호가 오기 전에 손을 떼어 놓기가 취소된다.
       폴더가 아닌 곳에 놓으면 drop 에서 아무 일도 하지 않는다 */
    ['dragenter', 'dragover'].forEach(function (n) {
      root.addEventListener(n, function (ev) {
        if (!drag) return;
        ev.preventDefault();
        mark(target(ev));
      });
    });
    root.addEventListener('drop', function (ev) {
      if (!drag) return;
      ev.preventDefault();
      ev.stopPropagation();
      var el = target(ev);
      if (!el) return;
      move(drag.what, drag.id, el.getAttribute('data-fdrop'));
    });
    root.addEventListener('dragend', function () {
      drag = null;
      mark(null);
    });
  }
  function wire(root, h) {
    host = h;
    wireDrag(root);
    root.addEventListener('change', function (ev) {
      var s = ev.target.closest('[data-fmv]');
      if (!s) return;
      var a = s.getAttribute('data-fmv').split('|');
      move(a[0], a[1], s.value);
    });
    root.addEventListener('keydown', function (ev) {
      if (ev.isComposing) return;
      var no = ev.key === 'Escape' && root.querySelector('[data-fno]'); /* 이름 칸 밖을 눌렀어도 Esc 로 닫힌다 */
      if (no || (ev.key === 'Enter' && ev.target.id === 'encFoldName')) {
        ev.preventDefault();
        (no || root.querySelector('[data-fok]')).click();
      } else if (ev.key === 'Enter' && ev.target.matches('.encfold')) ev.target.click();
    });
  }

  window.D4EEncFold = {
    load: load,
    wire: wire,
    handle: handle,
    listHtml: listHtml,
    moveHtml: function (e) {
      return moveHtml('enc', e.id, foldOf(e));
    },
    cur: function () {
      return cur;
    },
    tops: function () {
      return kids('');
    },
    topOf: topOf,
    home: home
  };
})();
