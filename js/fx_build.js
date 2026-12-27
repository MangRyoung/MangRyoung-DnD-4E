/* 자동화 구문 조합기 (12-23 망령 「가능한 구문 확인해서 단추로 조합해서 입력할 수 있는 도우미 왜 없는데?」)
 * 때 · 동작 · 값 · 대상 · 지속을 단추와 고르는 칸으로 골라 구문 한 줄을 만든다. 만든 줄은 D4EFx.parse 로 바로 확인해 「넣기」 로 구문 칸 끝에 붙인다.
 * 고를 수 있는 낱말(상태 · 지속 · 보정 · 조건 · 속성 · 이동)은 전부 js/fx4e.js 에서 받아 온다 — 문법이 늘면 여기도 따라 는다.
 *   html(target, kind)  target = 줄을 넣을 칸의 id, kind = 'pw' 파워 단추 | 'pas' 패시브
 *   opener(target, kind)  칸이 많은 화면(시트의 패시브 고치기)용 — 누르면 그 자리에 조합기가 펴지는 단추
 * 12-23 망령 「상시 패시브도 제대로 추천기나 조합단추 만든거임?」: 패시브 쪽에 시트 수치 · 걸림 조건 · 반죽음/우선권 때 · 이름 붙은 상태 부여를 더하고, 시트의 패시브 고치기에도 붙였다
 *   onEvent(ev, findInput)  click · change · input 을 넘기면 조합기 것만 처리하고 true 를 돌려준다 */
(function () {
  'use strict';
  var esc = D4EUtil.esc;
  var WHEN = {
      pw: [
        ['', '때: 알아서'],
        ['명중', '명중했을 때'],
        ['빗나감', '빗나갔을 때'],
        ['치명타', '치명타일 때'],
        ['효과', '맞든 안 맞든']
      ],
      pas: [
        ['', '발동 단추로'],
        ['상시', '상시(늘 켜짐)'],
        ['반죽음', '내가 반죽음이 될 때'],
        ['우선권', '우선권을 굴릴 때']
      ]
    },
    /* 12-27 PC 시트의 패시브 칸(p: · hx:)에서만: 무기 공격 파워에 얹혀 굴림 결과대로 저절로 걸린다(js/app/06_mtdata.js pasHitOps) */
    WHEN_HIT = [
      ['명중', '무기 공격이 명중하면'],
      ['빗나감', '무기 공격이 빗나가면'],
      ['치명타', '무기 공격이 치명타면']
    ],
    /* [동작 키, 보이는 글, 구문 머리말, 대상 · 지속을 붙이는지, 이 종류에서만] */
    ACTS = [
      ['st', '상태 걸기', '상태', 1],
      ['og', '지속 피해', '지속피해', 1],
      ['mod', '보정(명중 · 피해 · 방어)', '보정', 1],
      ['stat', '시트 수치(방어 · 이동 · 우선권)', '수치', 0, 'pas'],
      ['give', '이름 붙은 상태 부여', '부여', 1],
      ['thp', '임시 HP', '임시HP', 1],
      ['heal', '회복', '회복', 1],
      ['mv', '강제 이동 · 시프트', '', 1],
      ['prone', '넘어뜨리기', '넘어뜨리기', 1],
      ['save', '내성 굴림 한 번', '내성굴림', 1],
      ['half', '빗나가도 피해 절반', '반감', 0],
      ['etc', '글 효과(지속 끝나면 풀림)', '기타', 1],
      ['note', '메모(글만 찍기)', '메모', 0],
      /* 12-23 망령 「구문 자동화 추천버튼 제대로 달고」: 조합기가 못 만들던 줄 다섯 — 아군사용 · 피해전환(맵툴로 감) · 얻기 · 무기 · 변형무기(시트에만 쓰는 줄) */
      ['ally', '이 파워를 아군에게도 쓰기', '아군사용', 0],
      ['trade', '피해 전환(원기 써서 임시 HP)', '피해전환', 0],
      ['grant', '요소 얻기(시트에만)', '얻기', 0],
      ['gear', '주 무기 바꾸기 묻기(시트에만)', '무기', 0],
      ['morph', '변형무기(시트에만)', '변형무기', 0]
    ],
    /* 글 칸의 안내: 동작마다 무엇을 적는지 */
    TEXT_HINT = {
      grant: '얻을 요소 이름이나 id (파워 · 숙련 · 재주)',
      gear: '무기 이름(영어 원문)이나 id — 띄어쓰기는 _ 로',
      morph: '클래스(비우면 Fighter)',
      give: '상태 이름',
      etc: '효과 글',
      note: '찍을 글'
    },
    ALLY_ACTS = ['간략', '이동', '자유', '표준'],
    HEAL = [
      ['', '적은 양만큼'],
      ['서지', '원기 1 소모 + 양'],
      ['서지값', '원기 소모 없이 서지 값 + 양']
    ],
    EXPR = ['레벨', '반레벨', '근력', '건강', '민첩', '지능', '지혜', '매력', '1d6', '1d8', '1d10', '5'];

  function opts(list, first) {
    return (first ? [first] : [])
      .concat(
        list.map(function (x) {
          return typeof x === 'string' ? [x, x] : x;
        })
      )
      .map(function (o) {
        return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>';
      })
      .join('');
  }
  function sel(k, list, label, first) {
    return '<select data-fb="' + k + '" aria-label="' + label + '" title="' + label + '">' + opts(list, first) + '</select>';
  }
  function part(acts, inner) {
    return '<span class="fxb-p" data-for="' + acts + '">' + inner + '</span>';
  }
  function typeNames() {
    var T = window.D4EFx.types;
    return Object.keys(T).map(function (k) {
      return T[k];
    });
  }
  function html(target, kind) {
    var F = window.D4EFx;
    if (!F) return '';
    return (
      '<div class="fxb" data-fxb="' +
      target +
      '" data-act="st"><b>단추로 조합</b>' +
      sel('when', WHEN[kind].concat(/^(p|hx):/.test(target) ? WHEN_HIT : []), '언제') +
      sel(
        'act',
        ACTS.filter(function (a) {
          return !a[4] || a[4] === kind;
        }),
        '무엇을'
      ) +
      part(
        'st',
        F.states
          .map(function (n) {
            return '<label><input type="checkbox" data-fb="st" value="' + n + '">' + n + '</label>';
          })
          .join('')
      ) +
      part(
        'og',
        '<input type="number" data-fb="ogN" value="5" min="1" aria-label="지속 피해 양">' + sel('ogTy', typeNames(), '피해 속성', ['', '속성 없음'])
      ) +
      part(
        'mod',
        sel('modK', F.modKeys, '무엇에') +
          '<input type="number" data-fb="modN" value="2" aria-label="보정 값">' +
          sel('cnd', F.conds, '조건', ['', '조건 없이']) +
          (kind === 'pas' ? '<input type="text" data-fb="has" placeholder="걸림: 내게 걸린 상태 이름(상시만)" aria-label="걸림 조건">' : '')
      ) +
      part(
        'stat',
        sel('statK', F.statKeys, '어느 수치') +
          '<input type="number" data-fb="statN" value="1" aria-label="수치 값">' +
          sel('statT', F.statTypes, '보너스 종류', ['', '종류 없음'])
      ) +
      part('heal', sel('healK', HEAL, '회복 방식')) +
      part(
        'thp heal',
        '<input type="text" data-fb="expr" placeholder="1d6+레벨" aria-label="양(식)">' +
          EXPR.map(function (t) {
            return '<button type="button" data-fxb-tok="' + t + '">' + t + '</button>';
          }).join('')
      ) +
      part('mv', sel('mvK', F.moves, '이동 종류') + '<input type="number" data-fb="mvN" value="1" min="1" aria-label="칸 수">칸') +
      part('save', '<input type="number" data-fb="saveN" value="0" aria-label="내성 굴림 보정">보정') +
      part('etc note give grant gear morph', '<input type="text" data-fb="text" placeholder="글 · 상태 이름" aria-label="글">') +
      part(
        'ally',
        sel('allyA', ALLY_ACTS, '아군에게 쓸 때의 행동') +
          '<input type="text" data-fb="allyR" value="5칸" placeholder="5칸 · 인접" aria-label="거리">'
      ) +
      part('trade', sel('tradeTo', ['대상'], '누구의 피해를', ['', '내가 받는 피해'])) +
      '<span class="fxb-p fxb-tail">' +
      sel('to', ['대상', '자신'], '누구에게', ['', '누구에게: 기본']) +
      sel('dur', F.durs, '지속', ['', '지속: 기본']) +
      '</span><code class="fxb-out"></code><button type="button" class="ar-add" data-fxb-add>이 줄 넣기</button></div>'
    );
  }
  /* 조합기에 고른 것 → 구문 한 줄 */
  function lineOf(root) {
    var v = function (k) {
        var e = root.querySelector('[data-fb="' + k + '"]');
        return e ? e.value.trim() : '';
      },
      act = ACTS.filter(function (a) {
        return a[0] === v('act');
      })[0],
      n = function (k) {
        return parseInt(v(k), 10) || 0;
      },
      body = {
        st: function () {
          return [].map
            .call(root.querySelectorAll('[data-fb="st"]:checked'), function (c) {
              return c.value;
            })
            .join(',');
        },
        og: function () {
          return (v('ogN') + ' ' + v('ogTy')).trim();
        },
        mod: function () {
          return [v('modK') + (n('modN') >= 0 ? '+' : '') + n('modN'), v('cnd'), v('has') && '걸림:' + v('has')].filter(Boolean).join(' ');
        },
        stat: function () {
          return (v('statK') + (n('statN') >= 0 ? '+' : '') + n('statN') + ' ' + v('statT')).trim();
        },
        give: function () {
          return v('text');
        },
        thp: function () {
          return v('expr');
        },
        heal: function () {
          return v('healK') + (v('healK') && v('expr') ? '+' : '') + v('expr');
        },
        mv: function () {
          return v('mvK') + ' ' + v('mvN');
        },
        save: function () {
          return n('saveN') ? (n('saveN') > 0 ? '+' : '') + n('saveN') : '';
        },
        etc: function () {
          return v('text');
        },
        note: function () {
          return v('text');
        },
        ally: function () {
          return v('allyA') + ' ' + (v('allyR') || '인접');
        },
        trade: function () {
          return v('tradeTo');
        },
        grant: function () {
          return v('text');
        },
        gear: function () {
          return v('text').replace(/\s+/g, '_');
        },
        morph: function () {
          return v('text');
        }
      }[act[0]],
      when = v('when');
    return [when && when + ':', act[2], body ? body() : '', act[3] && v('to'), act[3] && v('dur')].filter(Boolean).join(' ');
  }
  /* 고른 것이 바뀔 때마다: 쓰는 칸만 보이고, 만든 줄과 그 뜻(또는 틀린 까닭)을 보여 준다 */
  function refresh(root) {
    var line = lineOf(root),
      res = window.D4EFx.parse(line, false),
      out = root.querySelector('.fxb-out'),
      bad = res.errs[0] || (!res.ops.length ? { msg: '고를 것이 남았어요' } : null);
    root.setAttribute('data-act', root.querySelector('[data-fb="act"]').value);
    root.querySelector('[data-fb="text"]').placeholder = TEXT_HINT[root.getAttribute('data-act')] || '';
    out.textContent = line + (bad ? '  ← ' + bad.msg : '');
    out.classList.toggle('bad', !!bad);
    root.querySelector('[data-fxb-add]').disabled = !!bad;
    return bad ? '' : line;
  }
  function add(root, findInput) {
    var line = refresh(root),
      inp = findInput(root.getAttribute('data-fxb'));
    if (!line || !inp) return;
    inp.value = (inp.value.trim() ? inp.value.trim() + '\n' : '') + line;
    inp.focus();
    /* 칸을 바로 저장하는 화면(시트의 패시브 고치기)이 알도록 */
    inp.dispatchEvent(new window.Event('change', { bubbles: true }));
  }
  function opener(target, kind) {
    return window.D4EFx ? '<button type="button" class="fxb-open" data-fxb-open="' + target + '" data-kind="' + kind + '">단추로 조합</button>' : '';
  }
  /* 「단추로 조합」 을 누르면 그 자리에 조합기를 편다 */
  function open(btn) {
    btn.insertAdjacentHTML('afterend', html(btn.getAttribute('data-fxb-open'), btn.getAttribute('data-kind')));
    refresh(btn.nextElementSibling);
    btn.remove();
  }
  function tok(root, t) {
    var e = root.querySelector('[data-fb="expr"]');
    e.value = e.value.trim() ? e.value.trim() + '+' + t : t;
  }
  function onEvent(ev, findInput) {
    var root = ev.target.closest && ev.target.closest('.fxb');
    if (ev.type === 'click' && ev.target.hasAttribute && ev.target.hasAttribute('data-fxb-open')) {
      open(ev.target);
      return true;
    }
    if (!root) return false;
    if (ev.type === 'click' && ev.target.hasAttribute('data-fxb-tok')) tok(root, ev.target.getAttribute('data-fxb-tok'));
    if (ev.type === 'click' && ev.target.hasAttribute('data-fxb-add')) add(root, findInput);
    else refresh(root);
    return true;
  }
  /* 처음 그린 뒤 한 번: 칸 보이기 · 줄 미리 보기 */
  function init(box) {
    [].forEach.call(box.querySelectorAll('.fxb'), refresh);
  }
  window.D4EFxBuild = { html: html, opener: opener, onEvent: onEvent, init: init, lineOf: lineOf };
})();
