/* 아르마(Arma): 「운명의 대투기장」 캠페인의 장비 카드. 무기 · 갑옷 · 목 칸과 따로, 아르마 슬롯에 낀다.
 * 아르마 하나 = 하우스룰 요소 하나(kind dnd4e_house, id ID_HOUSE_ARMA_…) — t 'Magic Item' · sp['Magic Item Type'] 'Arma'.
 *   그래서 늘 켜진 효과(Property · Special)는 패시브에, 파워(Power 글)는 파워 카드 · 맵툴 단추에 그대로 들어간다.
 *   수치는 규칙(r 의 statadd), 착용 때 하나 고르는 수치는 pick = [{n, r}] (고른 번호는 캐릭터의 eq.armaPick[id]).
 * 여기에는 착용 규칙(슬롯 · 부위 · 조건)과 GM 이 쓰는 만들기 · 고치기 창만 둔다. 장비 탭 · 시트의 아르마 칸은 js/app/11_arma.js. */
(function () {
  'use strict';
  var $ = D4EUtil.$,
    esc = D4EUtil.esc;
  var A = function () {
    return window.D4EApp;
  };
  /* 고치는 칸은 제작기 문서에도 세션 노트 문서에도 그려지므로, 칸은 늘 그 상자 안에서 찾는다 */
  var find = function (box, id) {
    return box.querySelector('#' + id);
  };
  /* 12-19 망령 「아르마」: 영웅 티어 4개 · 정점 티어 5개, 보통 1개 = 슬롯 1. 「부위」가 같은 것끼리는 같이 못 낀다. 장비 조건이 붙은 것도 있다 */
  var PARTS = ['주 방어구', '보조 방어구', '공격성', '기동', '장식품'];
  /* [룰 수치 이름, 화면 이름, 맵툴 열쇠] — 맵툴 열쇠는 Lib:4E ar_do 가 토큰 속성으로 바꾼다(AC → MaxAC, hit → ar_hit …) */
  var STATS = [
    ['AC', 'AC', 'AC'],
    ['Fortitude Defense', '체질', 'Fort'],
    ['Reflex Defense', '반사', 'Reflex'],
    ['Will Defense', '의지', 'Will'],
    ['Speed', '이동력', 'Mov'],
    ['Hit Points', '최대 HP', 'HP'],
    ['Healing Surges', '원기 횟수', 'Surge'],
    ['Initiative', '우선권', 'Ini'],
    ['attack rolls', '명중', 'hit'],
    ['damage rolls', '피해', 'dmg']
  ];
  var USES = [
    ['Encounter', '조우'],
    ['Daily', '일일'],
    ['At-Will', '무한']
  ];
  var ACTS = [
    ['Minor Action', '간략'],
    ['Standard Action', '표준'],
    ['Move Action', '이동'],
    ['Free Action', '자유'],
    ['Immediate Interrupt', '즉각 간섭'],
    ['Immediate Reaction', '즉각 대응'],
    ['No Action', '행동 없음']
  ];
  /* 「+1 아르마 보너스」는 4판 보너스 종류 하나 — 같은 수치에 둘이면 큰 것만 */
  var BONUS = 'Arma';

  /* ---------- 착용 규칙 ---------- */
  function is(e) {
    return !!(e && e.t === 'Magic Item' && e.sp && e.sp['Magic Item Type'] === 'Arma');
  }
  function partOf(e) {
    var p = String((e.sp || {})['부위'] || '').trim();
    return p === '없음' ? '' : p;
  }
  function costOf(e) {
    var s = String((e.sp || {})['슬롯'] || '').trim();
    return s === '' ? 1 : Math.max(0, +s || 0);
  }
  function listOf(e, key) {
    return String((e.sp || {})[key] || '')
      .split(/[,·]/)
      .map(function (x) {
        return x.trim();
      })
      .filter(Boolean);
  }
  function slotsFor(level) {
    return +level >= 11 ? 5 : 4;
  }
  /* 12-19 망령 「슬롯 갯수 편집은 물론 되는거겠지?」: 전체 슬롯 = 레벨 기본 + 캐릭터에 더한 수(eq.armaSlots) + 낀 아르마의 「슬롯 더함」 */
  function addOf(e) {
    return +(e.sp || {})['슬롯 더함'] || 0;
  }
  function maxOf(level, worn, add) {
    var got = worn.reduce(function (a, e) {
      return a + addOf(e);
    }, 0);
    return Math.max(0, slotsFor(level) + (+add || 0) + got);
  }
  function usedOf(worn) {
    return worn.reduce(function (a, e) {
      return a + costOf(e);
    }, 0);
  }
  /* 같은 부위는 하나만 — 「부위 2개」 칸에 그 부위를 적은 아르마(결전의 종: 공격성)를 끼고 있으면 둘까지 */
  function partBlock(e, worn) {
    var p = partOf(e);
    if (!p) return '';
    var same = worn.filter(function (w) {
        return partOf(w) === p;
      }),
      two = worn.concat([e]).some(function (w) {
        return listOf(w, '부위 2개').indexOf(p) >= 0;
      });
    if (same.length < (two ? 2 : 1)) return '';
    return '「' + p + '」 부위는 ' + same.map(nameOf).join(' · ') + '(으)로 찼어요';
  }
  /* 「착용 불가 부위」: 열정의 토템은 주 방어구와, 결전의 종은 보조 방어구와 같이 못 낀다 (어느 쪽에 적혀 있어도) */
  function banBlock(e, worn) {
    var p = partOf(e);
    var hit = worn.filter(function (w) {
      return listOf(e, '착용 불가 부위').indexOf(partOf(w)) >= 0 || (p && listOf(w, '착용 불가 부위').indexOf(p) >= 0);
    });
    return hit.length ? hit.map(nameOf).join(' · ') + '와(과) 같이 못 껴요' : '';
  }
  /* 이 아르마를 지금 낄 수 없는 까닭들. worn = 이미 낀 아르마(이것은 빼고), add = 캐릭터에 더한 슬롯 */
  function blocks(e, worn, level, add) {
    var max = maxOf(level, worn.concat([e]), add),
      used = usedOf(worn),
      out = ruleBlocks(e, worn, level);
    if (used + costOf(e) > max) out.unshift('슬롯이 모자라요 (' + used + ' / ' + max + ', 이것 ' + costOf(e) + ')');
    return out;
  }
  /* 슬롯 말고 부위 · 레벨 규칙 */
  function ruleBlocks(e, worn, level) {
    var out = [],
      lv = +((e.sp || {})['Level'] || 0);
    if (lv > +level) out.push(lv + '레벨부터 낄 수 있어요');
    [partBlock(e, worn), banBlock(e, worn)].forEach(function (x) {
      if (x) out.push(x);
    });
    return out;
  }
  /* 낀 것 전체를 다시 볼 때(레벨이 내려갔거나 슬롯을 줄였을 때): 슬롯은 합계로 한 번, 부위 · 레벨은 하나씩 앞의 것과 맞춰 본다 */
  function problems(worn, level, add) {
    var max = maxOf(level, worn, add),
      used = usedOf(worn),
      out = used > max ? ['슬롯이 넘쳐요 (' + used + ' / ' + max + ') — 하나 빼 주세요'] : [];
    worn.forEach(function (e, i) {
      ruleBlocks(e, worn.slice(0, i), level).forEach(function (x) {
        out.push(nameOf(e) + ': ' + x);
      });
    });
    return out;
  }
  function nameOf(e) {
    return e ? e.n : '';
  }
  /* 12-19 망령 「아르마 이미지와 자동화 구문/첨부 등은?」: 아르마에 적어 둔 자동화 구문(e.auto = {pw 파워 단추, pas 패시브}).
     캐릭터의 구문 칸(ch.fx)이 비어 있으면 이것이 맵툴로 나간다 — 표식 기본값과 같은 자리 */
  function auto(e, kind) {
    return (is(e) && e.auto && e.auto[kind]) || '';
  }
  /* 12-19 망령 「맵툴에 적용 되는지도」: 맵툴에서 끼고 뺄 때 더하고 빼는 수치 — 조건 없는 수치 규칙만, 고르는 효과는 pick 번호의 것.
     [{k 맵툴 열쇠, v 수, ty 보너스 종류}] */
  function bonusesOf(rules) {
    var out = [];
    (rules || []).forEach(function (x) {
      var a = x[1] || {},
        s = STATS.filter(function (y) {
          return y[0] === a.name;
        })[0];
      if (x[0] !== 'statadd' || !s || a.condition || !isFinite(+a.value) || !+a.value) return;
      out.push({ k: s[2], v: +a.value, ty: a.type || '' });
    });
    return out;
  }
  /* 낀 것들의 합: 종류 없는 것은 더하고, 같은 종류끼리는 가장 큰 것만(엔진과 같은 규칙 — Lib:4E ar_tot 도 같은 셈) */
  function totalsOf(lists) {
    var sum = {},
      top = {};
    lists.forEach(function (bs) {
      bs.forEach(function (b) {
        if (!b.ty) sum[b.k] = (sum[b.k] || 0) + b.v;
        else if (top[b.k + '|' + b.ty] == null || b.v > top[b.k + '|' + b.ty]) top[b.k + '|' + b.ty] = b.v;
      });
    });
    Object.keys(top).forEach(function (key) {
      var k = key.split('|')[0];
      sum[k] = (sum[k] || 0) + top[key];
    });
    return sum;
  }
  /* 목록 한 줄: 부위 · 슬롯 · 조건 */
  function line(e) {
    var a = [partOf(e) || '부위 없음'];
    if (costOf(e) !== 1) a.push('슬롯 ' + costOf(e));
    if (addOf(e)) a.push('슬롯 ' + (addOf(e) > 0 ? '+' : '') + addOf(e) + ' 늘림');
    if ((e.sp || {})['장비 조건']) a.push('조건: ' + e.sp['장비 조건']);
    return a.join(' · ');
  }

  /* 12-21: 목록의 둘째 줄 — 수치 · 늘 켜진 효과 · 파워 · 그 밖을 한 줄로(데이터 탭 아르마 DB) */
  function brief(e) {
    var sp = e.sp || {};
    return [statsKo(e), sp['Property'], powerKo(sp['Power']), sp['Special']].filter(Boolean).join(' · ').replace(/\s+/g, ' ');
  }

  /* ---------- 파워 글 ↔ 칸 ---------- */
  /* 아이템 파워 글 꼴(「Power (Encounter): Minor Action. 효과 글」)로 적어 두면 파워 카드 · 맵툴 단추가 그대로 읽는다(js/app/07_power_card.js itemPowersOf) */
  function powerText(rows) {
    return rows
      .filter(function (p) {
        return p.text.trim();
      })
      .map(function (p) {
        return 'Power (' + p.use + '): ' + p.act + '. ' + p.text.trim();
      })
      .join('\n');
  }
  /* 한 줄 보기: 「Power (Encounter): Minor Action. 3칸 순보」 → 「조우 · 간략 — 3칸 순보」 */
  function powerKo(text) {
    return powersKo(text)
      .map(function (p) {
        return p.useKo + ' · ' + p.actKo + ' — ' + p.text;
      })
      .join(' / ');
  }
  /* 파워 글을 줄마다 [{use, useKo 조우 · 일일 · 무한, actKo 간략 …, text}] — 카드 보기가 쓴다 */
  function powersKo(text) {
    var ko = function (list, v) {
      var m = list.filter(function (x) {
        return x[0] === v;
      })[0];
      return m ? m[1] : v;
    };
    return powerRows(text).map(function (p) {
      return { use: p.use, useKo: ko(USES, p.use), actKo: ko(ACTS, p.act), text: p.text };
    });
  }
  function powerRows(text) {
    return String(text || '')
      .split(/\n(?=Power \()/)
      .filter(function (x) {
        return x.trim();
      })
      .map(function (x) {
        var m = /^Power \(([^)]*)\):\s*([A-Za-z ]+?)\.\s*([\s\S]*)$/.exec(x.trim());
        return m ? { use: m[1], act: m[2], text: m[3] } : { use: 'Encounter', act: 'Minor Action', text: x.trim() };
      });
  }

  /* ---------- GM 의 만들기 · 고치기 창 ---------- */
  function blank() {
    return { id: '', n: '', t: 'Magic Item', src: ['아르마'], sp: { 'Magic Item Type': 'Arma', '부위': '', '슬롯': '1' }, r: [], pick: [], fl: '' };
  }
  function opts(list, val) {
    return list
      .map(function (o) {
        return '<option value="' + esc(o[0]) + '"' + (o[0] === val ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
      })
      .join('');
  }
  /* 수치 한 줄. kind: stat = 아르마의 수치(조건 칸 있음) · pst = 고를 것 안의 수치 */
  function statRow(rule, kind) {
    var a = (rule && rule[1]) || {};
    return (
      '<div class="ar-row' +
      (kind === 'pst' ? ' sub' : '') +
      '" data-ar="' +
      kind +
      '"><select data-k="name" aria-label="수치">' +
      opts(STATS, a.name) +
      '</select><input type="number" data-k="value" aria-label="값" value="' +
      esc(a.value || '1') +
      '"><select data-k="type" aria-label="보너스 종류">' +
      opts(
        [
          [BONUS, '아르마 보너스'],
          ['', '종류 없음']
        ],
        a.type == null ? BONUS : a.type
      ) +
      '</select>' +
      (kind === 'stat'
        ? '<input type="text" data-k="condition" placeholder="조건(있으면) — 예: HP가 가득 찬 적" value="' + esc(a.condition || '') + '">'
        : '') +
      '<button type="button" class="mini ghost" data-ar-del title="이 줄 지우기" aria-label="이 줄 지우기">×</button></div>'
    );
  }
  /* 12-21 망령 「추가나 편집 모두 개선」: 고를 것 하나 = 이름 + 수치 여러 줄(예: 「공격 태세 — 명중 +1 · AC -1」). 예전에는 수치 한 줄뿐이었다.
     수치 없이 이름만 둘 수도 있다(효과는 글로) */
  function pickRow(o) {
    o = o || { n: '', r: [null] };
    return (
      '<div class="ar-row ar-pick" data-ar="pick"><input type="text" data-k="n" placeholder="고를 때 이름 — 비우면 수치로 지어요" value="' +
      esc(o.n || '') +
      '"><button type="button" class="mini ghost" data-ar-del title="이 고를 것 지우기" aria-label="이 고를 것 지우기">×</button><div class="ar-subs">' +
      (o.r || [])
        .map(function (r) {
          return statRow(r, 'pst');
        })
        .join('') +
      '</div><button type="button" class="ar-add" data-ar-add="pst">+ 수치</button></div>'
    );
  }
  function powerRow(p) {
    p = p || { use: 'Encounter', act: 'Minor Action', text: '' };
    return (
      '<div class="ar-row" data-ar="pw"><select data-k="use">' +
      opts(USES, p.use) +
      '</select><select data-k="act">' +
      opts(ACTS, p.act) +
      '</select><textarea data-k="text" placeholder="효과 — 예: 3칸 순보합니다.">' +
      esc(p.text) +
      '</textarea><button type="button" class="mini ghost" data-ar-up title="위로 올리기 — 파워 카드 · 맵툴 단추 순서" aria-label="위로 올리기">↑</button>' +
      '<button type="button" class="mini ghost" data-ar-del title="이 파워 지우기" aria-label="이 파워 지우기">×</button></div>'
    );
  }
  function field(label, html, hint) {
    return '<div class="ar-fd"><label>' + label + (hint ? ' <span class="hint">' + hint + '</span>' : '') + '</label>' + html + '</div>';
  }
  /* 12-19 망령 「아르마 고치기는 UI 꼬라지가 이것 밖에 안돼?」: 칸을 기본 · 착용 규칙 · 수치 · 고르기 · 효과 · 자동화 · 설명 덩어리로 묶는다 */
  function group(title, hint, body) {
    return '<section class="ar-grp"><h4>' + title + (hint ? '<small>' + hint + '</small>' : '') + '</h4>' + body + '</section>';
  }
  function num(id, v, min) {
    return '<input type="number" id="' + id + '"' + (min != null ? ' min="' + min + '"' : '') + ' value="' + esc(v == null ? '' : v) + '">';
  }
  function rowsBox(id, html, kind, label) {
    return (
      '<div id="' + id + '" class="ar-rows">' + html + '</div><button type="button" class="ar-add" data-ar-add="' + kind + '">' + label + '</button>'
    );
  }
  /* 부위 단추: 누르면 글 칸에 들어간다(부위는 하나, 같이 못 끼는 부위 · 둘까지는 여럿). 글 칸에 직접 적어도 된다 */
  function partTags(id, v, multi, ph) {
    return (
      '<div class="ar-tgs">' +
      PARTS.map(function (p) {
        var c = D4EArmaCard.colorOf({ sp: { '부위': p } });
        return (
          '<button type="button" class="ar-tg" data-ar-tg="' +
          id +
          '"' +
          (multi ? ' data-multi' : '') +
          ' data-v="' +
          esc(p) +
          '" style="--tg:' +
          c +
          '">' +
          esc(p) +
          '</button>'
        );
      }).join('') +
      text(id, v, ph) +
      '</div>'
    );
  }
  function tagClick(box, b) {
    var inp = find(box, b.getAttribute('data-ar-tg')),
      v = b.getAttribute('data-v'),
      cur = inp.value
        .split(/[,·]/)
        .map(function (x) {
          return x.trim();
        })
        .filter(Boolean);
    if (!b.hasAttribute('data-multi')) inp.value = cur.join() === v ? '' : v;
    else
      inp.value = (
        cur.indexOf(v) >= 0
          ? cur.filter(function (x) {
              return x !== v;
            })
          : cur.concat([v])
      ).join(', ');
  }
  function syncTags(box) {
    box.querySelectorAll('[data-ar-tg]').forEach(function (b) {
      var vals = find(box, b.getAttribute('data-ar-tg'))
        .value.split(/[,·]/)
        .map(function (x) {
          return x.trim();
        });
      b.classList.toggle('on', vals.indexOf(b.getAttribute('data-v')) >= 0);
      b.setAttribute('aria-pressed', String(b.classList.contains('on')));
    });
  }
  /* 미리 보기: 적는 대로 카드 한 장을 다시 그린다 */
  function preview(box, el) {
    var pv = find(box, 'arPv');
    syncTags(box);
    var out = collect(box, el);
    if (pv) pv.innerHTML = D4EArmaCard.html(out, { auto: true });
    sugShow(box, el);
    checkShow(box, el, out);
  }
  /* 12-21: 저장하기 전에 걸리는 것을 적는 대로 알린다 — [{bad 저장을 막는 것, t 글}]. 예전에는 구문 오류를 저장을 눌러야 알았다 */
  function checksOf(el, out) {
    var list = [],
      names = function (e) {
        return (e.pick || []).map(function (o) {
          return o.n;
        });
      },
      was = names(el),
      now = names(out);
    if (!out.n) list.push({ bad: true, t: '이름을 적어 주세요' });
    autoErrs(out).forEach(function (t) {
      list.push({ bad: true, t: '자동화 구문 — ' + t });
    });
    if (now.length === 1) list.push({ t: '고를 것이 하나뿐이에요 — 둘 넘게 두거나 「수치」로 옮겨요' });
    if (el.id && was.length && now.slice(0, was.length).join('|') !== was.join('|'))
      list.push({ t: '고를 것의 순서 · 이름이 바뀌었어요 — 이미 낀 캐릭터는 고른 번호로 기억하니 확인해 주세요' });
    return list;
  }
  function checkShow(box, el, out) {
    var chk = find(box, 'arChk'),
      list = checksOf(el, out),
      dirty = !!box._start && JSON.stringify(out) !== box._start;
    chk.hidden = !list.length;
    chk.innerHTML = list
      .map(function (x) {
        return '<li' + (x.bad ? ' class="bad"' : '') + '>' + esc(x.t) + '</li>';
      })
      .join('');
    if (dirty && !find(box, 'arMsg').textContent) say(box, DIRTY_MSG);
    else if (!dirty && find(box, 'arMsg').textContent === DIRTY_MSG) say(box, '');
  }
  var DIRTY_MSG = '고친 것이 있어요 — Ctrl+S 로도 저장돼요';
  /* 세션 노트 문서에 그릴 때는 모양(css/arma.css)을 그 문서에 한 번 붙인다 */
  function useCss(doc) {
    var mine = document.querySelector('link[href*="css/arma.css"]');
    if (doc === document || !mine || doc.querySelector('link[data-arma-css]')) return;
    var l = doc.createElement('link');
    l.rel = 'stylesheet';
    l.href = mine.href;
    l.setAttribute('data-arma-css', '');
    doc.head.appendChild(l);
  }
  function text(id, v, ph) {
    return '<input type="text" id="' + id + '" value="' + esc(v || '') + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '>';
  }
  function area(id, v, ph) {
    return '<textarea id="' + id + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '>' + esc(v || '') + '</textarea>';
  }
  /* ---------- 그림 ---------- */
  /* 12-19 망령 「supa 용량 문제도 검토」: 그림은 문서(dnd4e_house)에 넣지 않고 그림 저장소(oremas 버킷)에 올려 주소만 둔다.
     문서는 제작기 · 노트를 열 때마다 통째로 읽히므로 작게. 저장소에 못 올리면(설정 없음) 256px webp 그대로 둔다 */
  function imgField(el) {
    return (
      '<div class="ar-ed-img"><button type="button" class="ar-pic-pick" data-ar-img title="눌러서 고르기 · 끌어다 놓기 — 정사각형으로 잘라요">' +
      (el.img ? '<img src="' + esc(D4EArmaCard.srcOf(el.img)) + '" alt="">' : '<span>그림 고르기</span>') +
      '</button>' +
      (el.img ? '<button class="mini ghost" data-ar-imgdel>그림 빼기</button>' : '') +
      '<input type="file" id="arImgF" accept="image/*" hidden></div>'
    );
  }
  function setImg(box, el, url) {
    el.img = url;
    box.querySelector('.ar-ed-img').outerHTML = imgField(el);
    wireImg(box, el);
    preview(box, el);
  }
  function readPicked(box, el, file) {
    if (!file || !window.D4EMon) return;
    D4EMon.readImg(file).then(function (u) {
      setImg(box, el, u);
    }, D4EMon.imgFail);
  }
  function wireImg(box, el) {
    var f = find(box, 'arImgF'),
      pad = box.querySelector('[data-ar-img]');
    f.onchange = function () {
      readPicked(box, el, f.files[0]);
    };
    pad.ondragover = function (ev) {
      ev.preventDefault();
    };
    pad.ondrop = function (ev) {
      ev.preventDefault();
      readPicked(box, el, ev.dataTransfer && ev.dataTransfer.files[0]);
    };
  }
  /* 저장할 때: 새로 고른 그림(data URL)만 저장소에 올리고 주소로 바꾼다 */
  async function uploadImg(out) {
    if (!/^data:/.test(out.img || '') || !window.D4EShare.upload) return;
    try {
      var blob = await (await fetch(out.img)).blob();
      out.img = await window.D4EShare.upload('d4e/arma/' + out.id, blob);
    } catch (err) {
      console.warn('아르마 그림을 저장소에 올리지 못해 문서에 그대로 둬요', err);
    }
  }

  /* 12-19 망령 「DB 로 등록 시킬거면 토큰을 따로 안 올려도」: 맵툴 창(frame5)은 웹 주소 그림을 띄우지만 webp 는 못 읽는다.
     그래서 맵툴용 작은 jpg 를 따로 둔다 — 저장소 그림은 img/arma/mt/ 에, 올린 그림은 저장할 때 imgMt 로 */
  var MT_IMG = 128;
  function jpgThumb(src) {
    return new Promise(function (ok, no) {
      var im = new Image();
      im.crossOrigin = 'anonymous';
      im.onerror = function () {
        no(new Error('그림을 읽지 못했어요'));
      };
      im.onload = function () {
        var k = Math.min(1, MT_IMG / Math.max(im.width, im.height)),
          cv = document.createElement('canvas'),
          x = cv.getContext('2d');
        cv.width = Math.round(im.width * k);
        cv.height = Math.round(im.height * k);
        x.fillStyle = '#fff';
        x.fillRect(0, 0, cv.width, cv.height);
        x.drawImage(im, 0, 0, cv.width, cv.height);
        cv.toBlob(
          function (b) {
            if (b) ok(b);
            else no(new Error('jpg 를 만들지 못했어요'));
          },
          'image/jpeg',
          0.85
        );
      };
      im.src = src;
    });
  }
  /* 저장할 때: 그림이 없거나 저장소 그림(img/arma/…)이면 맵툴 그림도 따로 두지 않고, 새로 고른 그림 · 맵툴 그림이 없는 올린 그림만 만든다 */
  async function uploadMtImg(out) {
    var fresh = /^data:/.test(out.img || '');
    if (!out.img || /^img\//.test(out.img)) delete out.imgMt;
    if (!out.img || /^img\//.test(out.img) || (out.imgMt && !fresh) || !window.D4EShare.upload) return;
    try {
      out.imgMt = await window.D4EShare.upload('d4e/arma/' + out.id + '_mt', await jpgThumb(out.img));
    } catch (err) {
      console.warn('맵툴용 아르마 그림을 올리지 못했어요', err);
    }
  }
  /* 맵툴 토큰(ar4e 의 im)에 싣는 그림 주소 — 없으면 '' */
  function mtImgOf(e) {
    var m = /^img\/arma\/([\w-]+)\.webp$/.exec(e.img || '');
    if (e.imgMt) return e.imgMt;
    if (m) return new URL('img/arma/mt/' + m[1] + '.jpg', location.href).href;
    return /^https?:.*\.(png|jpe?g)$/i.test(e.img || '') ? e.img : '';
  }

  /* ---------- 자동화 구문 ---------- */
  function autoFields(el) {
    var a = el.auto || {},
      s = suggestAuto(el);
    return (
      '<details class="ar-grp"' +
      (a.pw || a.pas || s.pw.length || s.pas.length ? ' open' : '') +
      '><summary><h4>자동화 구문<small>맵툴 · 노트 전투가 실행해요 — 비워 두면 글만</small></h4></summary>' +
      '<div class="ar-sug" id="arSug" hidden></div>' +
      field(
        '자동화 구문 — 파워 단추',
        area('arFxPw', a.pw, '예) 회복 서지+1d6 자신 · 상태 멍함 대상 내다음턴끝'),
        '파워를 쓸 때 맵툴이 실행해요. 낀 캐릭터에게 저절로 들어가요'
      ) +
      field(
        '자동화 구문 — 패시브',
        area('arFxPas', a.pas, '예) 상시: 보정 피해+4 대상혈흔 · 발동 단추: 임시HP 레벨 자신'),
        '「상시:」 는 조건이 맞을 때 굴림에 더해지고, 그냥 적으면 패시브 탭에 발동 단추가 생겨요'
      ) +
      '</details>'
    );
  }
  /* ---------- 자동화 추천 ---------- */
  /* 12-19 망령 「자동화 구문은 추천기가 있긴 해야될 것 같은데?」 · 「호환 구문을 되게 다양하게 미리 만들어둬야」: 아르마 효과 글(한글)을 읽어 구문 줄을 추천한다.
     표 한 줄 = [무리, 정규식, 줄 만들기(m, 문장)]. 한 문장에서 무리마다 처음 맞은 줄 하나만 — 위에 둔 것이 더 자세한 꼴.
     대상에게 거는 상태 · 밀기는 몬스터 추천기(D4EMonFx.suggestKo), 조건 붙은 상시 보정은 D4EMonFx.suggestTrait 를 같이 쓴다 */
  var KO_DUR_A = [
    [/내성\s*(?:종료|굴림으로 (?:끝|종료))|\(내성\)/, '내성'],
    [/(?:자신의|내|당신의) 다음 (?:차례|턴) (?:시작)/, '내다음턴시작'],
    [/(?:자신의|내|당신의) 다음 (?:차례|턴) (?:종료|끝)/, '내다음턴끝'],
    [/(?:대상|적|그)의 다음 (?:차례|턴) (?:시작)/, '대상다음턴시작'],
    [/(?:대상|적|그)의 다음 (?:차례|턴) (?:종료|끝)/, '대상다음턴끝'],
    [/이번 (?:차례|턴) (?:종료|끝)/, '내턴끝'],
    [/조우 (?:종료|끝|가 끝날)/, '조우']
  ];
  function durKo(s) {
    for (var i = 0; i < KO_DUR_A.length; i++) if (KO_DUR_A[i][0].test(s)) return KO_DUR_A[i][1];
    return '';
  }
  /* 「1d6+레벨」 · 「지혜 수정치」 · 「레벨의 절반」 → 구문 식. 못 읽으면 '' */
  var EXPR_KO = /^(?:\d+d\d+|\d+|레벨|반레벨|근력|건강|민첩|지능|지혜|매력)(?:[+-](?:\d+d\d+|\d+|레벨|반레벨|근력|건강|민첩|지능|지혜|매력))*$/;
  function exprKo(t) {
    var x = String(t || '')
      .replace(/레벨의\s*(?:절반|반)|레벨\s*\/\s*2|1\/2\s*레벨/g, '반레벨')
      .replace(/(근력|건강|민첩|지능|지혜|매력)\s*(?:능력\s*)?수정치/g, '$1')
      .replace(/자신의|당신의|\s+/g, '')
      .replace(/D/g, 'd');
    return EXPR_KO.test(x) ? x : '';
  }
  var DEF_KO = [
    [/AC/, 'AC'],
    [/체질|인내/, '인내'],
    [/반사/, '반사'],
    [/의지/, '의지'],
    [/모든 방어/, '모든방어']
  ];
  function durTail(s) {
    var d = durKo(s);
    return d ? ' ' + d : '';
  }
  var AUTO_KO = [
    /* 회복: 원기 + 더하기 → 원기만 → HP 만 */
    [
      'heal',
      /원기(?:를|를 1회|\s*1회)?\s*소모(?:하고|하여|해|한 뒤)[^.]*?HP를\s*([^.]+?)만큼\s*(?:추가로\s*|더\s*)?회복/,
      function (m) {
        var e = exprKo(m[1]);
        return e ? '회복 서지+' + e + ' 자신' : '회복 서지 자신';
      }
    ],
    [
      'heal',
      /원기(?:를|를 1회|\s*1회)?\s*소모(?:하여|해|하고)?\s*(?:HP를\s*)?회복|원기를 (?:소모|사용)한 것처럼 회복/,
      function (m) {
        return /것처럼/.test(m[0]) ? '회복 서지값 자신' : '회복 서지 자신';
      }
    ],
    [
      'heal',
      /HP를\s*([^.]+?)(?:만큼|을|를)?\s*회복/,
      function (m) {
        var e = exprKo(m[1]);
        return e ? '회복 ' + e + ' 자신' : '';
      }
    ],
    /* 임시 HP */
    [
      'thp',
      /((?:자신의\s*)?(?:레벨의\s*(?:절반|반)|(?:근력|건강|민첩|지능|지혜|매력)\s*(?:능력\s*)?수정치|[^.\s]+?))만큼의 임시 HP|임시 HP(?:를)?\s*([^.\s]+?)(?:만큼|을|를)?\s*(?:얻|받|\.|$)|([^.\s]+?)의 임시 HP/,
      function (m) {
        var e = exprKo(m[1] || m[2] || m[3]);
        return e ? '임시HP ' + e + ' 자신' : '';
      }
    ],
    /* 내성 굴림(+보너스) */
    [
      'save',
      /내성 굴림(?:에|을)?\s*\+(\d+)[^.]*?(?:굴|합)|\+(\d+) 보너스를 받아 내성 굴림/,
      function (m) {
        return '내성굴림 +' + (m[1] || m[2]);
      }
    ],
    [
      'save',
      /내성 굴림을\s*(?:한 번\s*)?(?:굴립|합|굴린|한다|할 수)/,
      function () {
        return '내성굴림';
      }
    ],
    /* 자기 이동 */
    [
      'move',
      /(\d+)\s*칸(?:까지)?\s*(?:을\s*)?순보/,
      function (m) {
        return '시프트 ' + m[1] + ' 자신';
      }
    ],
    [
      'move',
      /(\d+)\s*칸(?:까지)?\s*(?:을\s*)?순간\s*이동/,
      function (m) {
        return '순간이동 ' + m[1] + ' 자신';
      }
    ],
    /* 자신에게 거는 글 효과(지속이 적혀 있을 때만): 투명 · 은신 · 저항 · 방어 · 명중 · 피해 보정 */
    [
      'self',
      /(투명화|투명|은신|비행)\s*(?:상태가 됩니다|상태가 된다|상태로|합니다|해집니다)/,
      function (m, s) {
        return '기타 ' + (m[1] === '투명' ? '투명화' : m[1]) + ' 자신' + durTail(s);
      }
    ],
    [
      'res',
      /모든 피해에\s*(?:대해\s*)?저항\s*(\d+)|저항\s*(\d+)\s*\(모든 피해\)/,
      function (m, s) {
        return durKo(s) ? '기타 저항 ' + (m[1] || m[2]) + ' 자신' + durTail(s) : '';
      }
    ],
    [
      'def',
      /((?:AC|체질|인내|반사|의지|모든 방어)(?:(?:와|과|,|및|\s)+(?:AC|체질|인내|반사|의지|모든 방어))*)\s*(?:방어)?에\s*\+(\d+)/,
      function (m, s) {
        if (!durKo(s) || /or|또는|중 하나/.test(m[1])) return '';
        var ks = DEF_KO.filter(function (d) {
          return d[0].test(m[1]);
        }).map(function (d) {
          return d[1] + '+' + m[2];
        });
        return ks.length ? '보정 ' + ks.join(',') + ' 자신' + durTail(s) : '';
      }
    ],
    [
      'atk',
      /(명중|공격 굴림|피해 굴림|피해)에\s*\+(\d+)/,
      function (m, s) {
        if (!durKo(s) || /때|경우|동안|대상|적에게/.test(s.replace(/까지[^.]*$/, ''))) return '';
        return '보정 ' + (/명중|공격/.test(m[1]) ? '명중' : '피해') + '+' + m[2] + ' 자신' + durTail(s);
      }
    ],
    /* 대상에게 상태: 「적을 기절시킵니다 · 대상을 멍함 상태로 만듭니다」.
       12-19 망령 「TO가 높은 적 상대론 좀 약해지는거지」(포효의 향유 — 보통 적 기절, 정예 · 단독 멍함): 괄호 안은 정예 · 단독용 상태 — 몬스터 토큰에 등급이 없어 메모 줄로 */
    [
      'tstate',
      /(?:적|대상|그)(?:을|를|은|는)?\s*(멍함|멍하게|기절|감속|고정|구속|약화|실명|넘어짐)(?:\(([^)]*)\))?\s*(?:상태로 만듭니다|상태로 만든다|시킵니다|시킨다|상태가 됩니다|됩니다|만듭니다)/,
      function (m, s) {
        var st = { '멍하게': '멍함' }[m[1]] || m[1];
        if (st === '넘어짐') return '넘어뜨리기';
        var line = '상태 ' + st + ' 대상' + (durTail(s) || ' 내다음턴끝');
        return m[2] && /정예|단독/.test(s) ? [line, '메모 정예 · 단독에게는 ' + st + ' 대신 ' + m[2]] : line;
      }
    ],
    /* 자신에게 상태가 「끝난다 · 풀린다」는 손으로(구문 없음) */
    [
      'misc',
      /(\d+)\s*칸\s*(?:밀어냅니다|밀어낸다|밀칩니다)/,
      function (m) {
        return '밀기 ' + m[1];
      }
    ]
  ];
  function koLines(text) {
    var out = [];
    String(text || '')
      .split(/(?<=[.])\s+/)
      .forEach(function (s) {
        var done = {};
        AUTO_KO.forEach(function (r) {
          if (done[r[0]]) return;
          var m = r[1].exec(s),
            l = m ? r[2](m, s) : '';
          if (l) {
            done[r[0]] = 1;
            out = out.concat(l);
          }
        });
      });
    return out;
  }
  function uniq(list) {
    return list.filter(function (l, i) {
      return l && list.indexOf(l) === i;
    });
  }
  /* 추천: {pw 파워 단추 줄들, pas 패시브 줄들}. 조건 없는 상시 보정(「피해에 +4」)은 수치 칸이 맡으므로 뺀다 */
  /* 상시 칸 추천은 「조우 / …」 · 「일일 / …」처럼 쓸 때가 붙은 문장을 뺀다(그건 단추로 쓰는 효과라 상시로 걸면 안 됨) */
  var USE_HEAD = /^\s*(?:조우|일일|무제한|At-Will|Encounter|Daily)\s*\//i;
  function passiveText(text) {
    return String(text || '')
      .split(/(?<=[.])\s+/)
      .filter(function (s) {
        return !USE_HEAD.test(s);
      })
      .join(' ');
  }
  function suggestAuto(e) {
    var sp = e.sp || {},
      M = window.D4EMonFx,
      pw = powerRows(sp['Power'])
        .map(function (p) {
          return p.text;
        })
        .join(' '),
      pas = [sp['Property'], sp['Special']].filter(Boolean).join(' ');
    return {
      pw: uniq(koLines(pw).concat(M ? M.suggestKo(pw, '') : [])),
      pas: uniq(
        koLines(passiveText(pas)).concat(
          M
            ? M.suggestTrait({ t: pas }).filter(function (l) {
                return /\+\d+\s+\S/.test(l);
              })
            : []
        )
      )
    };
  }
  /* 「추천 넣기」: 칸에 없는 줄만 뒤에 붙인다 */
  function sugFill(box, el) {
    var s = suggestAuto(collect(box, el)),
      n = 0;
    [
      ['arFxPw', s.pw],
      ['arFxPas', s.pas]
    ].forEach(function (k) {
      var inp = find(box, k[0]),
        have = inp.value.split('\n').map(function (x) {
          return x.trim();
        }),
        add = k[1].filter(function (l) {
          return have.indexOf(l) < 0;
        });
      n += add.length;
      if (add.length) inp.value = (inp.value.trim() ? inp.value.trim() + '\n' : '') + add.join('\n');
    });
    say(box, n ? '추천 ' + n + '줄을 넣었어요 — 저장 전에 한 번 봐 주세요' : '더 넣을 추천이 없어요');
  }
  /* 미리 보기와 같이: 칸에 아직 없는 추천 줄을 보여 준다 */
  function sugShow(box, el) {
    var host = find(box, 'arSug');
    if (!host) return;
    var s = suggestAuto(collect(box, el)),
      a = collect(box, el).auto || {},
      miss = function (list, have) {
        return list.filter(function (l) {
          return (
            String(have || '')
              .split('\n')
              .map(function (x) {
                return x.trim();
              })
              .indexOf(l) < 0
          );
        });
      },
      pw = miss(s.pw, a.pw),
      pas = miss(s.pas, a.pas);
    host.hidden = !pw.length && !pas.length;
    host.innerHTML = host.hidden
      ? ''
      : '<b>글에서 읽은 추천</b>' +
        pw
          .map(function (l) {
            return '<code>파워 · ' + esc(l) + '</code>';
          })
          .join('') +
        pas
          .map(function (l) {
            return '<code>패시브 · ' + esc(l) + '</code>';
          })
          .join('') +
        '<button type="button" class="ar-add" data-ar-sug>추천 넣기</button>';
  }
  /* 구문이 틀렸으면 저장하지 않고 몇째 줄인지 알린다 */
  function autoErrs(out) {
    if (!out.auto || !window.D4EFx) return [];
    var errs = [];
    [
      ['pw', '파워 단추'],
      ['pas', '패시브']
    ].forEach(function (k) {
      D4EFx.parse(out.auto[k[0]] || '', false).errs.forEach(function (x) {
        errs.push(k[1] + ' ' + x.line + '번째 줄: ' + x.msg);
      });
    });
    return errs;
  }
  function collectAuto(box, out) {
    var pw = find(box, 'arFxPw').value.trim(),
      pas = find(box, 'arFxPas').value.trim();
    if (pw || pas) out.auto = { pw: pw, pas: pas };
    else delete out.auto;
  }

  function formHtml(el, common) {
    var sp = el.sp || {};
    return (
      '<div class="mtin ar-ed"><header class="ar-ed-top"><h3>' +
      (el.id ? '아르마 고치기' : '새 아르마') +
      '</h3><label class="ar-common"><input type="checkbox" id="arAll"' +
      (common ? ' checked' : '') +
      '> 모든 세팅에 공통</label><button type="button" class="mini ghost ar-pvt" data-ar-pv>미리 보기</button>' +
      '<button class="mtx" data-ar-x title="닫기 (Esc)" aria-label="닫기">×</button></header>' +
      '<div class="ar-ed-cols"><aside class="ar-ed-prev"><div id="arPv"></div><p>미리 보기 — 적는 대로 바로 바뀌어요</p></aside><div class="ar-ed-main">' +
      basicGroup(el, sp) +
      group(
        '착용 규칙',
        '',
        field('같이 못 끼는 부위', partTags('arBan', sp['착용 불가 부위'], true, '직접 적기 — 쉼표로 여럿')) +
          field('둘까지 낄 수 있게 하는 부위', partTags('arTwo', sp['부위 2개'], true, '직접 적기'), '예: 결전의 종 — 공격성') +
          field('장비 조건', text('arC', sp['장비 조건'], '글로 — GM 이 보고 판단'), '레벨 조건은 위 「최소 레벨」')
      ) +
      group('수치', '시트에 바로 더해져요', rowsBox('arStats', statRows(el.r), 'stat', '+ 수치')) +
      group(
        '낄 때 하나 고르기',
        '예: 강철 흉갑 「체질 또는 반사 +2」 · 하나에 수치 여러 줄도 돼요',
        rowsBox('arPicks', pickRows(el.pick), 'pick', '+ 고를 것')
      ) +
      group(
        '효과 · 파워',
        '',
        field('늘 켜진 효과', area('arProp', sp['Property'], '예: 저항 2(무기 공격)'), '패시브 칸에 나와요') +
          field('파워', rowsBox('arPws', powerRows(sp['Power']).map(powerRow).join(''), 'pw', '+ 파워'), '파워 카드 · 맵툴 단추가 돼요') +
          field('그 밖의 효과', area('arSpec', sp['Special']))
      ) +
      autoFields(el) +
      group('설명', '카드 아래에 맛글로 나와요', area('arFl', el.fl, '맛글')) +
      '</div></div><footer class="ar-ed-foot"><ul id="arChk" class="ar-chk" hidden></ul><button data-ar-save>저장</button>' +
      (el.id ? '<button class="ghost" data-ar-drop>지우기</button>' : '') +
      '<span id="arMsg"></span></footer></div>'
    );
  }
  function basicGroup(el, sp) {
    return group(
      '기본',
      '',
      '<div class="ar-basic">' +
        imgField(el) +
        '<div>' +
        field('이름', text('arN', el.n, '예: 세그만타타')) +
        field('부위', partTags('arP', sp['부위'], false, '직접 적기 — 비우면 부위 없음'), '같은 부위끼리는 같이 못 껴요') +
        '</div></div><div class="ar-fr">' +
        field('슬롯', num('arS', sp['슬롯'] == null ? '1' : sp['슬롯'], 0)) +
        field('끼면 늘어나는 슬롯', num('arAdd', sp['슬롯 더함'] || ''), '비우면 0') +
        field('최소 레벨', num('arL', sp['Level'] || '', 0)) +
        '</div>'
    );
  }
  function statRows(r) {
    return (r || [])
      .filter(function (x) {
        return x[0] === 'statadd';
      })
      .map(function (x) {
        return statRow(x, 'stat');
      })
      .join('');
  }
  function pickRows(pick) {
    return (pick || []).map(pickRow).join('');
  }
  function rowVal(row, k) {
    var i = row.querySelector('[data-k="' + k + '"]');
    return i ? i.value.trim() : '';
  }
  function statOf(row) {
    var a = { name: rowVal(row, 'name'), value: rowVal(row, 'value') || '0', type: rowVal(row, 'type') };
    var c = rowVal(row, 'condition');
    if (c) a.condition = c;
    return ['statadd', a];
  }
  function statLabel(a) {
    var s = STATS.filter(function (x) {
      return x[0] === a.name;
    })[0];
    return (s ? s[1] : a.name) + ' ' + (+a.value > 0 ? '+' : '') + a.value;
  }
  /* 수치 한 줄: 「AC +1 · 피해 +4 (HP가 가득 찬 적)」 — 데이터 탭 아르마 DB 가 보인다 */
  function statsKo(e) {
    return statList(e)
      .map(function (x) {
        return x.t + (x.c ? ' (' + x.c + ')' : '');
      })
      .join(' · ');
  }
  /* 수치를 하나씩: [{t 「AC +1」, c 조건}] — 카드 보기의 수치 알약 */
  function statList(e) {
    return (e.r || [])
      .filter(function (x) {
        return x[0] === 'statadd';
      })
      .map(function (x) {
        return { t: statLabel(x[1]), c: x[1].condition || '' };
      });
  }
  function rowsOf(box, kind) {
    return [].slice.call(box.querySelectorAll('[data-ar="' + kind + '"]'));
  }
  function setSp(sp, key, v) {
    if (v) sp[key] = v;
    else delete sp[key];
  }
  function collect(box, el) {
    var out = JSON.parse(JSON.stringify(el)),
      sp = out.sp;
    out.n = find(box, 'arN').value.trim();
    setSp(sp, '부위', find(box, 'arP').value.trim());
    sp['슬롯'] = String(Math.max(0, +find(box, 'arS').value || 0));
    setSp(sp, '슬롯 더함', +find(box, 'arAdd').value ? String(+find(box, 'arAdd').value) : '');
    setSp(sp, '착용 불가 부위', find(box, 'arBan').value.trim());
    setSp(sp, '부위 2개', find(box, 'arTwo').value.trim());
    setSp(sp, '장비 조건', find(box, 'arC').value.trim());
    setSp(sp, 'Level', +find(box, 'arL').value > 0 ? String(+find(box, 'arL').value) : '');
    setSp(sp, 'Property', find(box, 'arProp').value.trim());
    setSp(sp, 'Special', find(box, 'arSpec').value.trim());
    setSp(sp, 'Power', powerText(rowsOf(box, 'pw').map(powerOf)));
    out.fl = find(box, 'arFl').value.trim();
    collectAuto(box, out);
    if (!out.img) delete out.img;
    out.r = (el.r || []).filter(function (x) {
      return x[0] !== 'statadd';
    });
    out.r = rowsOf(box, 'stat').map(statOf).concat(out.r);
    out.pick = rowsOf(box, 'pick')
      .map(pickOf)
      .filter(function (o) {
        return o.n;
      });
    return out;
  }
  function pickOf(row) {
    var r = [].slice.call(row.querySelectorAll('[data-ar="pst"]')).map(statOf);
    return {
      n:
        rowVal(row, 'n') ||
        r
          .map(function (x) {
            return statLabel(x[1]);
          })
          .join(' · '),
      r: r
    };
  }
  function powerOf(row) {
    return { use: rowVal(row, 'use'), act: rowVal(row, 'act'), text: rowVal(row, 'text') };
  }
  var ROW_HOST = { stat: 'arStats', pick: 'arPicks', pw: 'arPws' };
  var ROW_NEW = {
    stat: function () {
      return statRow(null, 'stat');
    },
    pst: function () {
      return statRow(null, 'pst');
    },
    pick: pickRow,
    pw: powerRow
  };
  /* 줄 더하기 — 고를 것 안의 수치(pst)는 누른 단추가 있는 그 고를 것에. 새 줄의 첫 칸에 커서를 둔다 */
  function addRow(box, kind, btn) {
    var host = kind === 'pst' ? btn.parentNode.querySelector('.ar-subs') : find(box, ROW_HOST[kind]);
    host.insertAdjacentHTML('beforeend', ROW_NEW[kind]());
    var first = host.lastElementChild.querySelector('input,select,textarea');
    if (first) first.focus();
  }
  function rowUp(row) {
    if (row.previousElementSibling) row.parentNode.insertBefore(row, row.previousElementSibling);
  }
  /* 저장 · 지우기는 GM 만: 제작기에서는 GM 서명, 세션 노트에서는 노트가 캠페인 GM 인지 보고 trusted 로 넘긴다 */
  function gmOk(opts) {
    return !!opts.trusted || A().canGM('하우스룰');
  }
  function say(box, msg) {
    find(box, 'arMsg').textContent = msg;
  }
  /* 다 채운 아르마 하나를 올린다(그림은 저장소로). 구문이 틀렸으면 올리지 않고 까닭을 던진다 */
  async function saveEl(out, common, set) {
    var errs = autoErrs(out);
    if (!out.n) throw new Error('이름을 적어 주세요.');
    if (errs.length) throw new Error('구문을 고쳐 주세요 — ' + errs.join(' · '));
    if (!out.id) out.id = D4EHouse.newId('ARMA');
    await uploadMtImg(out);
    await uploadImg(out);
    await D4EHouse.saveEl(out, common, set);
    return out;
  }
  async function save(box, el, opts) {
    if (!gmOk(opts)) return;
    say(box, '저장하는 중…');
    try {
      var out = await saveEl(collect(box, el), find(box, 'arAll').checked, opts.set);
      opts.close();
      if (opts.saved) opts.saved(out);
      A().status('아르마 「' + out.n + '」를 저장했어요');
    } catch (err) {
      say(box, '저장하지 못했어요: ' + err.message);
    }
  }
  async function drop(box, el, opts) {
    if (!gmOk(opts)) return;
    if (!askBox(box, '아르마 「' + el.n + '」를 지울까요? 낀 캐릭터에게서도 빠져요.')) return;
    try {
      await D4EHouse.dropEl(el.id);
      opts.close();
      if (opts.saved) opts.saved(null);
    } catch (err) {
      say(box, '지우지 못했어요: ' + err.message);
    }
  }
  /* 12-19 망령 「더 개선하거나 추가할 부분 없는지 검토」: 고친 것이 있으면 닫기 전에 묻는다 · Esc 닫기 · Ctrl+S 저장.
     묻는 창은 그 상자가 있는 문서(세션 노트면 노트 창)에서 띄운다 */
  function askBox(box, msg) {
    return box.ownerDocument.defaultView.confirm(msg);
  }
  function closeAsk(box, el, opts) {
    if (JSON.stringify(collect(box, el)) !== box._start && !askBox(box, '고친 것을 저장하지 않고 닫을까요?')) return;
    opts.close();
  }
  function onKey(ev, box, el, opts) {
    if (ev.key === 'Escape') {
      ev.stopPropagation();
      closeAsk(box, el, opts);
    } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') {
      ev.preventDefault();
      save(box, el, opts);
    }
  }
  /* 글 칸 밖을 눌러 둔 때도 Esc 가 듣게 문서에 건다. 창이 문서에서 빠지면 스스로 뗀다 */
  function keyWire(box, el, opts) {
    var doc = box.ownerDocument;
    if (box._key) doc.removeEventListener('keydown', box._key);
    box._key = function (ev) {
      if (!box.isConnected) doc.removeEventListener('keydown', box._key);
      else if (box.getClientRects().length) onKey(ev, box, el, opts);
    };
    doc.addEventListener('keydown', box._key);
  }
  function onClick(ev, box, el, opts) {
    var t = ev.target;
    if (t === box || t.hasAttribute('data-ar-x')) closeAsk(box, el, opts);
    else if (t.hasAttribute('data-ar-del')) t.parentNode.remove();
    else if (t.hasAttribute('data-ar-up')) rowUp(t.parentNode);
    else if (t.hasAttribute('data-ar-add')) addRow(box, t.getAttribute('data-ar-add'), t);
    else if (t.hasAttribute('data-ar-pv')) box.querySelector('.ar-ed').classList.toggle('pv');
    else if (t.hasAttribute('data-ar-tg')) tagClick(box, t);
    else if (t.hasAttribute('data-ar-sug')) sugFill(box, el);
    else if (t.hasAttribute('data-ar-save')) save(box, el, opts);
    else if (t.hasAttribute('data-ar-drop')) drop(box, el, opts);
    else if (t.closest('[data-ar-img]')) find(box, 'arImgF').click();
    else if (t.hasAttribute('data-ar-imgdel')) setImg(box, el, '');
    if (t.matches('[data-ar-del],[data-ar-up],[data-ar-add],[data-ar-tg],[data-ar-sug]')) preview(box, el);
  }
  /* 12-19 망령 「물론 제작기 창으로 보내버리면 안되는거 알지?」: 고치는 칸을 아무 상자(box)에나 그린다 — 제작기의 창도, 세션 노트 자기 화면의 창도 이 하나를 쓴다.
     opts: set 저장할 세팅 · common 새것을 모든 세팅 공통으로 · close 닫기 · saved(out | null 지움) · trusted 노트가 GM 을 확인함 */
  function mount(box, el, opts) {
    opts = Object.assign({}, opts);
    opts.close =
      opts.close ||
      function () {
        box.style.display = 'none';
      };
    el = el ? JSON.parse(JSON.stringify(el)) : blank();
    useCss(box.ownerDocument);
    box.innerHTML = formHtml(el, el.id ? D4EHouse.isCommon(el.id) : !!opts.common);
    box.onclick = function (ev) {
      onClick(ev, box, el, opts);
    };
    box.oninput = function () {
      preview(box, el);
    };
    keyWire(box, el, opts);
    wireImg(box, el);
    preview(box, el);
    box._start = JSON.stringify(collect(box, el));
  }
  /* 제작기의 창: el 이 없으면 새 아르마. set = 저장할 세팅(없으면 지금 보는 세팅) */
  function edit(el, set, opts) {
    if (!A().canGM('하우스룰')) return;
    var box = $('armaEd');
    if (!box) {
      box = document.createElement('div');
      box.id = 'armaEd';
      box.className = 'mtbox';
    }
    /* 늘 맨 뒤에 붙여 다른 창(아르마 칸 · 카드) 위에 뜨게 */
    document.body.appendChild(box);
    mount(box, el, Object.assign({ set: set || '' }, opts));
    box.style.display = 'flex';
  }

  /* ---------- 캠페인 카드 들여오기 (GM) ---------- */
  /* 12-19 망령 「조작 편의성 · UI 개선도 미리미리」: 맵툴 캠페인(26.12.19 운명의 대투기장)의 아르마 카드 23장을 data/arma_arena.json 으로 옮겨 두고,
     GM 이 한 번 눌러 그 세팅의 하우스룰로 넣는다. id 가 정해져 있어 다시 눌러도 이미 있는 것은 건너뛴다 */
  var SEED = 'data/arma_arena.json';
  async function seedList() {
    var r = await fetch(SEED + '?v=' + Date.now());
    if (!r.ok) throw new Error('카드 파일을 읽지 못했어요');
    return (await r.json()).list || [];
  }
  /* 12-19: 그림 · 자동화 구문이 붙기 전에 들여온 카드는 GM 이 고친 것은 두고 빈 그림 · 구문만 채운다 */
  function seedFill(seed) {
    var have = D4EHouse.elOf(seed.id);
    if (!have || (have.img && have.auto) || (!seed.img && !seed.auto)) return null;
    var out = JSON.parse(JSON.stringify(have));
    if (!out.img && seed.img) out.img = seed.img;
    if (!out.auto && seed.auto) out.auto = seed.auto;
    return JSON.stringify(out) === JSON.stringify(have) ? null : out;
  }
  async function importSeed(set) {
    if (!A().canGM('하우스룰')) return;
    try {
      var seeds = await seedList(),
        fresh = seeds.filter(function (e) {
          return !D4EHouse.elOf(e.id);
        }),
        fill = seeds.map(seedFill).filter(Boolean);
      if (!fresh.length && !fill.length) return A().status('대투기장 아르마 카드는 이미 다 들어와 있어요');
      var ask = [
        fresh.length ? '새 카드 ' + fresh.length + '장을 넣고' : '',
        fill.length ? '이미 있는 ' + fill.length + '장에 그림 · 자동화 구문을 채울까요?' : '넣을까요?'
      ];
      if (!confirm('대투기장 아르마: ' + ask.join(' ') + ' 팀 모두에게 반영돼요.')) return;
      await D4EHouse.putEls(fresh.concat(fill), set);
      A().status('아르마 카드: 새로 ' + fresh.length + '장 · 채움 ' + fill.length + '장');
    } catch (err) {
      alert('넣지 못했어요: ' + err.message);
    }
  }

  window.D4EArma = {
    PARTS: PARTS,
    is: is,
    partOf: partOf,
    costOf: costOf,
    slotsFor: slotsFor,
    maxOf: maxOf,
    usedOf: usedOf,
    blocks: blocks,
    problems: problems,
    line: line,
    statsKo: statsKo,
    brief: brief,
    statList: statList,
    suggestAuto: suggestAuto,
    powersKo: powersKo,
    mtImgOf: mtImgOf,
    listOf: listOf,
    addOf: addOf,
    bonusesOf: bonusesOf,
    totalsOf: totalsOf,
    powerKo: powerKo,
    auto: auto,
    edit: edit,
    mount: mount,
    useCss: useCss,
    saveEl: saveEl,
    blank: blank,
    importSeed: importSeed
  };
})();
