/* 불러내는 것(소환수 · 미니언 · 오브젝트)의 스펙 칸 (12-30 망령 「소환물 스펙 편집도 당연히 쉽게 되겠지?」 · 「이미지도 넣을 수 있겠지」)
 * 구문 칸에 「소환 …」 · 「오브젝트 …」 줄이 있으면 그 칸 아래에 그 줄을 이름 · HP · 방어 · 공격 칸으로 펼친다. 칸을 고치면 줄이 다시 적힌다(원본은 늘 구문 줄 하나).
 * 12-30 망령 「두개 다 ui와 디자인 개선」: 몬스터 카드처럼 머리(그림 · 이름 · 무엇) → 수치 표 → 공격 → 나머지 차례. 칸이 다 말해 주는 구문 줄은 접어 두고 「구문으로 보기」 로 편다.
 * 구문 칸은 「단추로 조합」(js/fx_build.js)이 붙은 자리 전부 — 파워 · 패시브 · 몬스터 · 아르마 · 기믹 · 사냥. 화면이 다시 그려지면 저절로 다시 붙는다.
 * 그림은 줄이 아니라 시트 · 몬스터의 sumImg = { 이름: 그림 } 에 든다. 어디에 넣을지는 addStore 로 알려 준 쪽이 정한다(없으면 그림 칸을 안 보인다).
 *   lineOf(칸들) = 구문 줄 · fieldsOf(줄) = 칸들 · namesIn(글) = 부르는 이름들 */
(function () {
  'use strict';
  var esc = D4EUtil.esc;
  var KINDS = [
      ['미니언', '미니언', '한 대 맞으면 쓰러지는 적'],
      ['', '적', '보통 적'],
      ['소환수', '소환수', '부른 사람이 명령으로 부려요'],
      ['오브젝트', '오브젝트', '부술 수 있는 물건']
    ],
    SIZES = [
      ['', '1칸'],
      ['2', '2칸'],
      ['3', '3칸'],
      ['4', '4칸']
    ],
    DEFENSES = [
      ['AC', 'AC'],
      ['인내', 'Fort'],
      ['반사', 'Reflex'],
      ['의지', 'Will']
    ],
    WHO = [
      ['', '모두에게'],
      ['적', '적에게만'],
      ['아군', '아군에게만']
    ],
    RANGES = ['근접 1', '근접 2', '원거리 10', '근거리 폭발 1', '근거리 분사 3', '범위 폭발 1 (10칸 안)'],
    RIDERS = ['밀기 1', '당기기 2', '넘어뜨리기', '상태 감속', '상태 마크', '지속피해 5', '빗나감: 반감'],
    IS_LINE = /^\s*(?:(?:명중|빗나감|치명타|효과|반죽음|우선권)\s*[:：]\s*)?(?:소환|오브젝트)(?=\s)/,
    IMG_MAX = 256;
  var stores = [],
    lastFocus = null,
    showLine = false;

  /* ---------- 구문 줄 ↔ 칸 ---------- */
  function lineText(ops, isAtk) {
    return ops.map(function (o) {
      return window.D4EFx.str([o], isAtk).replace(/^상시: /, '');
    });
  }
  function defenseText(op, key) {
    if (op.df[key] != null) return String(op.df[key]);
    if (op.dm[key] != null) return (op.dm[key] >= 0 ? '+' : '') + op.dm[key];
    return '';
  }
  function fieldsOf(line) {
    var op = window.D4EFx.parse(line, false).ops[0];
    if (!op || op.k !== 'sum') return null;
    return {
      pre: (/^\s*(명중|빗나감|치명타|효과|반죽음|우선권)\s*[:：]/.exec(line) || [])[1] || '',
      name: op.n,
      q: op.q,
      kind: op.kind,
      hp: op.hp || '',
      sz: op.sz || '',
      mv: op.mv || '',
      far: op.far || '',
      by: !!op.by,
      free: !!op.free,
      def: DEFENSES.map(function (d) {
        return defenseText(op, d[1]);
      }),
      atk: op.atk.map(function (a) {
        return { n: a.n, b: a.b, vs: a.vs, v: a.v, ty: a.ty, rng: a.rng, fx: lineText(a.fx, true).join(' → ') };
      }),
      cmd: op.cmd,
      own: lineText(op.own, false).join('; '),
      on: lineText(op.on, false).join('; '),
      die: lineText(op.die, false).join('; '),
      dr: op.dr || '',
      dw: op.dw || '',
      ins: op.ins || ''
    };
  }
  function many(head, text) {
    return String(text || '')
      .split(/\s*;\s*/)
      .filter(Boolean)
      .map(function (t) {
        return head + ': ' + t;
      });
  }
  function attackCell(a) {
    return [
      '공격 ' + (a.n || '공격') + ' ' + (/^\d+$/.test(a.b) ? '+' + a.b : a.b || '+0') + ' vs ' + a.vs,
      a.v && '피해 ' + String(a.v).replace(/\s+/g, '') + (a.ty ? ' ' + a.ty : ''),
      a.rng && '(' + a.rng.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim() + ')',
      a.fx && '→ ' + a.fx
    ]
      .filter(Boolean)
      .join(' ');
  }
  function lineOf(f) {
    var object = f.kind === '오브젝트',
      def = DEFENSES.map(function (d, i) {
        var v = String(f.def[i] || '').replace(/\s+/g, '');
        return v && d[0] + (/^[+-]/.test(v) ? v : ' ' + v);
      }).filter(Boolean);
    return (
      (f.pre ? f.pre + ': ' : '') +
      [(object ? '오브젝트 ' : '소환 ') + String(f.name || '이름').replace(/[|\n]/g, ' ') + (f.q > 1 ? ' ' + f.q : '')]
        .concat(
          !object && f.kind,
          f.hp && 'HP ' + String(f.hp).replace(/\s+/g, ''),
          def.length && '방어 ' + def.join(','),
          f.sz && '크기 ' + f.sz,
          f.mv !== '' && '이동력 ' + f.mv,
          f.far && '거리 ' + f.far,
          f.by && '대상 곁',
          f.atk.map(attackCell),
          f.cmd.map(function (c) {
            return '명령 ' + (c.n || '명령') + ': ' + c.t;
          }),
          many('몸', f.own),
          many('있는 동안', f.on),
          many((object ? '부서지면' : '쓰러지면') + (f.dr ? ' ' + f.dr + '칸' : '') + (f.dw ? ' ' + f.dw : ''), f.die),
          f.ins && '명령 없으면: ' + f.ins,
          f.free && '원기 그대로'
        )
        .filter(Boolean)
        .join(' | ')
    );
  }
  function namesIn(text) {
    return window.D4EFx.parse(text || '', false)
      .ops.filter(function (o) {
        return o.k === 'sum';
      })
      .map(function (o) {
        return o.n;
      });
  }

  /* ---------- 화면 ---------- */
  function opts(list, v) {
    return list
      .map(function (o) {
        o = typeof o === 'string' ? [o, o] : o;
        return '<option value="' + esc(o[0]) + '"' + (String(v) === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
      })
      .join('');
  }
  function sel(k, list, v, label) {
    return '<select data-sf="' + k + '" aria-label="' + label + '">' + opts(list, v) + '</select>';
  }
  function text(k, v, label, hint, cls, list) {
    return (
      '<label class="' +
      (cls || '') +
      '"><span>' +
      label +
      '</span><input type="text" data-sf="' +
      k +
      '" value="' +
      esc(v == null ? '' : v) +
      '" placeholder="' +
      esc(hint || '') +
      '"' +
      (list ? ' list="sumc-' + list + '"' : '') +
      '></label>'
    );
  }
  /* 글로 적는 칸: 길면 잘리지 않고 아래로 늘어난다. 구문은 한 줄이라 줄바꿈은 읽을 때 칸으로 바꾼다 */
  function longText(k, v, label, hint, cls) {
    return (
      '<label class="' +
      (cls || '') +
      '"><span>' +
      label +
      '</span><textarea rows="1" data-sf="' +
      k +
      '" placeholder="' +
      esc(hint) +
      '">' +
      esc(v == null ? '' : v) +
      '</textarea></label>'
    );
  }
  function typeOpts() {
    var T = window.D4EFx.types;
    return [['', '없음']].concat(
      Object.keys(T).map(function (k) {
        return T[k];
      })
    );
  }
  function pick(k, list, v, label, cls) {
    return '<label class="' + (cls || '') + '"><span>' + label + '</span>' + sel(k, list, v, label) + '</label>';
  }
  function check(k, on, label) {
    return '<label class="ck"><input type="checkbox" data-sf="' + k + '"' + (on ? ' checked' : '') + '>' + label + '</label>';
  }
  function dropButton(label) {
    return '<button type="button" class="sumc-x" data-sdel title="빼기" aria-label="' + label + '">✕</button>';
  }
  function attackRow(a) {
    var types = typeOpts().concat(/,/.test(a.ty) ? [a.ty] : []),
      sides = DEFENSES.map(function (d) {
        return d[0];
      });
    return (
      '<div class="sumc-row atk" data-srow="atk"><div class="sumc-name">' +
      text('n', a.n, '공격 이름', '할퀴기') +
      dropButton('이 공격 빼기') +
      '</div>' +
      text('b', a.b, '명중', '+12 · 지혜', 'c2', 'hit') +
      pick('vs', sides, a.vs, '어느 방어', 'c2') +
      text('v', a.v, '피해', '1d8+4', 'c3') +
      pick('ty', types, a.ty, '속성', 'c2') +
      text('rng', a.rng, '거리', '근접 1', 'c3', 'rng') +
      '<div class="sumc-fx">' +
      text('fx', a.fx, '맞으면', '밀기 1 → 상태 감속') +
      '<select data-sfx aria-label="맞으면 하는 일 더하기">' +
      opts([['', '＋ 고르기']].concat(RIDERS), '') +
      '</select></div></div>'
    );
  }
  function commandRow(c) {
    return (
      '<div class="sumc-row" data-srow="cmd"><div class="sumc-name">' +
      text('n', c.n, '명령 이름', '간략 명령') +
      dropButton('이 명령 빼기') +
      '</div>' +
      longText('t', c.t, '하는 일', '3칸 시프트하고 대상을 붙잡는다', 'all') +
      '</div>'
    );
  }
  function picHtml(store, name) {
    if (!store) return '';
    var src = (store.get() || {})[name] || '';
    return (
      '<div class="sumc-pic"><button type="button" data-spic title="눌러서 그림 고르기 · 끌어다 놓아도 돼요">' +
      (src ? '<img src="' + esc(src) + '" alt="' + esc(name) + ' 그림">' : '<span>그림<br>넣기</span>') +
      '</button>' +
      (src ? '<button type="button" class="sumc-x" data-spicdel title="그림 빼기" aria-label="그림 빼기">✕</button>' : '') +
      '</div>'
    );
  }
  function headHtml(f, store) {
    return (
      '<div class="sumc-top">' +
      picHtml(store, f.name) +
      '<div class="sumc-id">' +
      text('name', f.name, '이름', '사막 전갈') +
      '<div class="sumc-kinds" role="group" aria-label="무엇"><input type="hidden" data-sf="kind" value="' +
      f.kind +
      '">' +
      KINDS.map(function (k) {
        return '<button type="button" data-skind="' + k[0] + '" title="' + k[2] + '" aria-pressed="' + (k[0] === f.kind) + '">' + k[1] + '</button>';
      }).join('') +
      '</div></div></div>'
    );
  }
  function statsHtml(f, own) {
    return (
      '<div class="sumc-stats">' +
      text('hp', f.hp, 'HP', own ? '내 중상' : '1') +
      text('mv', f.mv, '이동력', f.kind === '오브젝트' ? '0' : '6') +
      pick('sz', SIZES, String(f.sz), '크기') +
      text('q', f.q, f.kind === '오브젝트' ? '몇 개' : '몇 마리', '1') +
      DEFENSES.map(function (d, n) {
        return text('def' + n, f.def[n], d[0], own ? '나와 같음' : '18');
      }).join('') +
      '</div>'
    );
  }
  function wayRow(name, body) {
    return '<div class="sumc-way"><b>' + name + '</b><div>' + body + '</div></div>';
  }
  function moreHtml(f, own) {
    return (
      '<details class="sumc-more"' +
      (f.own || f.on || f.die || f.ins || f.far || f.by || f.free ? ' open' : '') +
      '><summary>자리 · 능력 · 쓰러질 때</summary>' +
      wayRow('놓는 자리', '<span class="in">' + text('far', f.far, '놓는 거리(칸)', '1', 'n') + '칸 안</span>' + check('by', f.by, '대상 곁에')) +
      wayRow('몸의 능력', text('own', f.own, '몸의 능력', '저항 5 화염; 재생 5')) +
      wayRow('있는 동안<small>부른 쪽이 받음</small>', text('on', f.on, '있는 동안 부른 쪽이 받는 것', '저항 5; 보정 AC+2')) +
      wayRow(
        f.kind === '오브젝트' ? '부서지면' : '쓰러지면',
        text('die', f.die, '쓰러질 때 하는 일', '피해 10 화염') +
          '<span class="in">둘레 ' +
          text('dr', f.dr, '둘레(칸)', '1', 'n') +
          '칸 ' +
          sel('dw', WHO, f.dw, '누구에게') +
          '</span>'
      ) +
      (own
        ? wayRow(
            '명령이 없으면',
            longText('ins', f.ins, '명령을 못 받은 턴에 하는 일', '가까운 적을 문다') + check('free', f.free, '쓰러져도 원기를 안 잃음')
          )
        : '') +
      '<p>여러 개는 ; 로 나눠 적어요.</p></details>'
    );
  }
  function cardHtml(f, i, store) {
    var own = f.kind === '소환수',
      look = own ? ' ally' : f.kind === '오브젝트' ? ' thing' : '';
    return (
      '<div class="sumc-card' +
      look +
      '" data-line="' +
      i +
      '" data-pre="' +
      f.pre +
      '">' +
      headHtml(f, store) +
      statsHtml(f, own) +
      '<div class="sumc-list">' +
      f.atk.map(attackRow).join('') +
      f.cmd.map(commandRow).join('') +
      '</div><div class="sumc-adds"><button type="button" data-sadd="atk">＋ 공격</button><button type="button" data-sadd="cmd">＋ 굴림 없는 명령</button></div>' +
      moreHtml(f, own) +
      '<p class="sumc-err" hidden></p></div>'
    );
  }
  function lists() {
    var one = function (id, list) {
      return '<datalist id="sumc-' + id + '">' + opts(list) + '</datalist>';
    };
    return one('hit', ['+5', '+10', '근력', '건강', '민첩', '지능', '지혜', '매력']) + one('rng', RANGES);
  }

  /* ---------- 칸 읽기 ---------- */
  function value(box, k) {
    var e = box.querySelector('[data-sf="' + k + '"]');
    return !e ? '' : e.type === 'checkbox' ? e.checked : e.value.replace(/\s*\n\s*/g, ' ').trim();
  }
  function rows(card, kind, keys) {
    return [].map.call(card.querySelectorAll('[data-srow="' + kind + '"]'), function (r) {
      var o = {};
      keys.forEach(function (k) {
        o[k] = value(r, k);
      });
      return o;
    });
  }
  function readCard(card) {
    var f = {
      pre: card.getAttribute('data-pre'),
      atk: rows(card, 'atk', ['n', 'b', 'vs', 'v', 'ty', 'rng', 'fx']),
      cmd: rows(card, 'cmd', ['n', 't'])
    };
    ['name', 'q', 'kind', 'hp', 'mv', 'sz', 'far', 'by', 'own', 'on', 'die', 'dr', 'dw', 'ins', 'free'].forEach(function (k) {
      f[k] = value(card, k);
    });
    f.q = Math.max(1, Math.min(12, parseInt(f.q, 10) || 1));
    f.def = DEFENSES.map(function (d, i) {
      return value(card, 'def' + i);
    });
    return f;
  }

  /* ---------- 구문 칸과 잇기 ---------- */
  /* 조합기(단추)가 붙은 구문 칸 */
  function inputOf(tool) {
    for (var e = tool.previousElementSibling; e; e = e.previousElementSibling) if (e.matches('textarea')) return e;
    return tool.parentElement.querySelector('textarea');
  }
  function storeOf(input) {
    return stores.filter(function (s) {
      return s.has(input);
    })[0];
  }
  function draw(box, input) {
    var store = storeOf(input),
      cards = input.value.split('\n').map(function (l, i) {
        var f = IS_LINE.test(l) && fieldsOf(l);
        return f ? cardHtml(f, i, store) : '';
      });
    box.innerHTML = cards.join('')
      ? '<div class="sumc-bar"><b>불러내는 것</b><button type="button" data-sline>' +
        (showLine ? '구문 접기' : '구문으로 보기') +
        '</button></div>' +
        cards.join('') +
        lists()
      : '';
    box._text = input.value;
  }
  /* 소환 줄만 든 구문 칸은 아래 칸들이 다 말해 주므로 접어 둔다. 다른 줄이 섞이면 늘 보인다 */
  function foldLine(input) {
    var lines = input.value.split('\n').filter(function (l) {
        return l.trim();
      }),
      all =
        lines.length > 0 &&
        lines.every(function (l) {
          return IS_LINE.test(l) && fieldsOf(l);
        });
    input.classList.toggle('sumc-src', all && !showLine);
    return all;
  }
  function mount(tool) {
    var input = inputOf(tool),
      box = tool.previousElementSibling;
    if (!input) return;
    if (!box || !box.classList.contains('sumc')) {
      if (!IS_LINE.test(input.value) && !/\n\s*(\S+\s*[:：]\s*)?(소환|오브젝트)\s/.test(input.value)) return;
      box = document.createElement('div');
      box.className = 'sumc';
      tool.insertAdjacentElement('beforebegin', box);
      wire(box);
    }
    box._input = input;
    if (box._text !== input.value) draw(box, input);
    box.classList.toggle('mixed', !foldLine(input));
  }
  function mountAll() {
    [].forEach.call(document.querySelectorAll('.fxb[data-fxb],.fxb-open[data-fxb-open]'), mount);
    refocus();
  }
  /* 칸을 고치면 화면 전체를 다시 그리는 곳이 있어서, 마지막에 있던 칸으로 돌아간다 */
  function refocus() {
    if (!lastFocus || document.activeElement !== document.body) return;
    var card = [].filter.call(document.querySelectorAll('.sumc-card'), function (c) {
        return c.parentElement._input.value === lastFocus.text && c.getAttribute('data-line') === lastFocus.line;
      })[0],
      el = card && card.querySelectorAll('[data-sf]')[lastFocus.at];
    lastFocus = null;
    if (el) el.focus({ preventScroll: true });
  }
  function keepFocus(card, input, el) {
    var at = [].indexOf.call(card.querySelectorAll('[data-sf]'), el);
    lastFocus = at < 0 ? null : { text: input.value, line: card.getAttribute('data-line'), at: at };
    setTimeout(function () {
      lastFocus = null;
    }, 800);
  }
  /* 칸 → 줄. 줄이 틀렸으면 까닭만 보이고 구문은 그대로 둔다 */
  function commit(card, el) {
    var box = card.parentElement,
      input = box._input,
      f = readCard(card),
      line = lineOf(f),
      bad = window.D4EFx.parse(line, false).errs[0],
      err = card.querySelector('.sumc-err'),
      all = input.value.split('\n'),
      i = +card.getAttribute('data-line'),
      was = fieldsOf(all[i]);
    err.hidden = !bad;
    err.textContent = bad ? bad.msg : '';
    if (bad || !was) return;
    if (was.name !== f.name) renamePic(input, was.name, f.name);
    all[i] = line;
    input.value = all.join('\n');
    if (was.kind !== f.kind || was.name !== f.name) draw(box, input);
    box._text = input.value;
    keepFocus(card, input, el);
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
    input.dispatchEvent(new window.Event('change', { bubbles: true }));
  }
  function renamePic(input, from, to) {
    var store = storeOf(input),
      pics = store && store.get();
    if (!pics || !pics[from] || pics[to]) return;
    pics = Object.assign({}, pics);
    pics[to] = pics[from];
    delete pics[from];
    store.set(pics);
  }

  /* ---------- 그림 ---------- */
  function shrink(file) {
    return new Promise(function (ok, no) {
      var im = new Image(),
        url = URL.createObjectURL(file);
      im.onload = function () {
        var k = Math.min(1, IMG_MAX / Math.max(im.width, im.height)),
          c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.width * k));
        c.height = Math.max(1, Math.round(im.height * k));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        var out = c.toDataURL('image/webp', 0.86);
        ok(out.indexOf('data:image/webp') === 0 ? out : c.toDataURL('image/png'));
      };
      im.onerror = function () {
        URL.revokeObjectURL(url);
        no(new Error('그림 파일을 읽지 못했어요.'));
      };
      im.src = url;
    });
  }
  async function putPic(card, file) {
    var box = card.parentElement,
      store = storeOf(box._input),
      name = fieldsOf(box._input.value.split('\n')[+card.getAttribute('data-line')]).name,
      pics = Object.assign({}, store.get()),
      err = card.querySelector('.sumc-err');
    try {
      if (file) pics[name] = await shrink(file);
      else delete pics[name];
    } catch (e) {
      err.hidden = false;
      err.textContent = e.message;
      return;
    }
    store.set(pics);
    draw(box, box._input);
  }
  function pickPic(card) {
    var f = document.createElement('input');
    f.type = 'file';
    f.accept = 'image/*';
    f.onchange = function () {
      if (f.files[0]) putPic(card, f.files[0]);
    };
    f.click();
  }

  function toggleLine() {
    showLine = !showLine;
    [].forEach.call(document.querySelectorAll('.sumc'), function (box) {
      if (box._input) box._text = null;
    });
    mountAll();
  }
  /* 「＋ 고르기」 에서 고른 것을 「맞으면」 칸 뒤에 잇는다 */
  function addRider(select) {
    var to = select.closest('.sumc-fx').querySelector('[data-sf="fx"]');
    to.value = [to.value.trim(), select.value].filter(Boolean).join(' → ');
    select.value = '';
  }
  function click(ev) {
    var card = ev.target.closest('.sumc-card'),
      add = ev.target.closest('[data-sadd]'),
      del = ev.target.closest('[data-sdel]'),
      kind = ev.target.closest('[data-skind]');
    if (ev.target.closest('[data-sline]')) return toggleLine();
    if (!card) return;
    if (ev.target.closest('[data-spic]')) return pickPic(card);
    if (ev.target.closest('[data-spicdel]')) return void putPic(card, null);
    if (kind) {
      card.querySelector('[data-sf="kind"]').value = kind.getAttribute('data-skind');
      return commit(card, null);
    }
    if (!add && !del) return;
    if (del) del.closest('.sumc-row').remove();
    else {
      var html =
        add.getAttribute('data-sadd') === 'atk'
          ? attackRow({ n: '공격', b: '+5', vs: 'AC', v: '1d6', ty: '', rng: '근접 1', fx: '' })
          : commandRow({ n: '명령', t: '하는 일을 적어요' });
      card.querySelector('.sumc-list').insertAdjacentHTML('beforeend', html);
    }
    commit(card, null);
  }
  function wire(box) {
    ['click', 'input', 'change', 'keydown'].forEach(function (type) {
      box.addEventListener(type, function (ev) {
        ev.stopPropagation();
        var card = ev.target.closest('.sumc-card');
        if (type === 'click') click(ev);
        else if (type === 'change' && card) {
          if (ev.target.hasAttribute('data-sfx')) addRider(ev.target);
          /* Tab 으로 다음 칸에 닿은 뒤에 적는다 — 화면을 다시 그려도 그 칸으로 돌아가게 */
          setTimeout(function () {
            if (card.isConnected) commit(card, document.activeElement);
          });
        }
      });
    });
    box.addEventListener('dragover', function (ev) {
      if (ev.target.closest('[data-spic]')) ev.preventDefault();
    });
    box.addEventListener('drop', function (ev) {
      var file = ev.dataTransfer && ev.dataTransfer.files[0];
      if (!ev.target.closest('[data-spic]') || !file) return;
      ev.preventDefault();
      ev.stopPropagation();
      putPic(ev.target.closest('.sumc-card'), file);
    });
  }
  var waiting = false;
  function later() {
    if (waiting) return;
    waiting = true;
    window.requestAnimationFrame(function () {
      waiting = false;
      mountAll();
    });
  }
  function start() {
    new window.MutationObserver(later).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('input', later);
    document.addEventListener('change', later);
  }
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start);

  /* s = { has(구문 칸) → 이 칸이 내 것인지, get() → { 이름: 그림 }, set(새 표) } */
  function addStore(s) {
    stores.push(s);
  }
  window.D4ESumUi = { lineOf: lineOf, fieldsOf: fieldsOf, namesIn: namesIn, addStore: addStore };
})();
