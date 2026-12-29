/* 아르마 카드 보기(12-19): 데이터 탭 아르마 DB 의 한 장 · 고치기 창의 미리 보기 · 세션 노트 자료 탭이 같이 쓴다.
 * 그림 · 부위 색 띠 · 수치 알약 · 효과 칸 · 파워(조우 빨강 · 일일 검정 · 무한 초록) · 맛글. 모양은 css/arma.css 의 .arc */
(function () {
  'use strict';
  var esc = D4EUtil.esc;
  /* 12-19 망령 「아르마 ui 디자인도 이거보단 더 개선하고」: 부위마다 색 — 카드 머리띠 · 부위 딱지에 쓴다 */
  var PART_COLOR = {
    '주 방어구': '#5f6f86',
    '보조 방어구': '#3f7a68',
    '공격성': '#a3323b',
    '기동': '#2f74a8',
    '장식품': '#80529a'
  };
  var USE_CLASS = { Encounter: 'enc', Daily: 'day', 'At-Will': 'will' };

  function colorOf(e) {
    return PART_COLOR[D4EArma.partOf(e)] || '#8a7650';
  }
  /* 12-22 망령 「분류별로 필터링도 있어야」: 거르는 단추 줄 — opts [[값, 이름, 색]], count(값) 개수. 시트의 아르마 창 · 아르마 DB 가 같이 쓴다 */
  function chipBar(attr, opts, now, count, always) {
    return opts
      .map(function (o) {
        var n = count(o[0]);
        return (
          '<button type="button" class="adb-pt' +
          (now === o[0] ? ' on' : '') +
          '" ' +
          attr +
          '="' +
          esc(o[0]) +
          '"' +
          (o[2] ? ' style="--pc:' + o[2] + '"' : '') +
          (n || always || now === o[0] ? '' : ' disabled') +
          ' aria-pressed="' +
          (now === o[0]) +
          '">' +
          esc(o[1]) +
          ' <i>' +
          n +
          '</i></button>'
        );
      })
      .join('');
  }
  /* 분류 단추 줄. list = 거르기 전의 아르마들 */
  function kindBar(attr, list, now) {
    var opts = [['', '전체', '']].concat(
      D4EArma.kindsOf(list).map(function (k) {
        return [k, k, D4EArma.kindColor(k)];
      })
    );
    return chipBar(attr, opts, now, function (v) {
      return list.filter(function (e) {
        return !v || D4EArma.kindOf(e) === v;
      }).length;
    });
  }
  /* 저장소 그림(img/arma/…)은 제작기 주소로 — 세션 노트 문서에 그려도 보이게 */
  function srcOf(img) {
    return /^(https?|data|blob):/.test(img) ? img : new URL(img, location.href).href;
  }
  function picHtml(e) {
    if (e.img) return '<img src="' + esc(srcOf(e.img)) + '" alt="">';
    return '<span>' + esc((e.n || '?').slice(0, 1)) + '</span>';
  }
  function tagsHtml(e, o) {
    var sp = e.sp || {},
      t = [
        '<span class="arc-part">' + esc(D4EArma.partOf(e) || '부위 없음') + '</span>',
        '<span>분류 ' + esc(D4EArma.kindOf(e)) + '</span>',
        '<span>슬롯 ' + D4EArma.costOf(e) + '</span>'
      ];
    if (D4EArma.addOf(e)) t.push('<span class="arc-up">끼면 슬롯 ' + (D4EArma.addOf(e) > 0 ? '+' : '') + D4EArma.addOf(e) + '</span>');
    if (+sp['Level']) t.push('<span>' + esc(sp['Level']) + '레벨부터</span>');
    if (D4EArma.isReward(e)) t.push('<span class="arc-up">보상 전용</span>');
    if (o.set) t.push('<span class="arc-set">' + esc(o.set) + '</span>');
    return '<div class="arc-tags">' + t.join('') + '</div>';
  }
  function statsHtml(e) {
    var L = D4EArma.statList(e);
    if (!L.length) return '';
    return (
      '<div class="arc-stats">' +
      L.map(function (x) {
        return '<em>' + esc(x.t) + (x.c ? '<small>' + esc(x.c) + '</small>' : '') + '</em>';
      }).join('') +
      '</div>'
    );
  }
  function headHtml(e, o) {
    return (
      '<header class="arc-h"><div class="arc-pic">' +
      picHtml(e) +
      '</div><div class="arc-ht">' +
      tagsHtml(e, o) +
      '<h3>' +
      esc(e.n || '이름 없는 아르마') +
      '</h3>' +
      statsHtml(e) +
      '</div></header>'
    );
  }
  /* 착용 규칙: 장비 조건 · 같이 못 끼는 부위 · 둘까지 끼게 하는 부위 */
  function rulesHtml(e) {
    var sp = e.sp || {},
      chips = function (key) {
        return D4EArma.listOf(e, key)
          .map(function (p) {
            return '<i>' + esc(p) + '</i>';
          })
          .join('');
      },
      rows = [];
    if (sp['장비 조건']) rows.push(['장비 조건', esc(sp['장비 조건'])]);
    if (sp['착용 불가 부위']) rows.push(['같이 못 낌', chips('착용 불가 부위')]);
    if (sp['부위 2개']) rows.push(['둘까지 낌', chips('부위 2개')]);
    if (!rows.length) return '';
    return (
      '<dl class="arc-rules">' +
      rows
        .map(function (r) {
          return '<div><dt>' + r[0] + '</dt><dd>' + r[1] + '</dd></div>';
        })
        .join('') +
      '</dl>'
    );
  }
  function secHtml(label, text, cls) {
    if (!text) return '';
    return '<section class="arc-sec' + (cls ? ' ' + cls : '') + '"><h4>' + label + '</h4><p>' + esc(text) + '</p></section>';
  }
  function pickHtml(e) {
    if (!e.pick || !e.pick.length) return '';
    return (
      '<section class="arc-sec"><h4>낄 때 하나 고르기</h4><div class="arc-picks">' +
      e.pick
        .map(function (p) {
          return '<span>' + esc(p.n) + '</span>';
        })
        .join('<b>또는</b>') +
      '</div></section>'
    );
  }
  function powersHtml(e) {
    return D4EArma.powersKo((e.sp || {})['Power'])
      .map(function (p) {
        return (
          '<section class="arc-pw ' +
          (USE_CLASS[p.use] || 'enc') +
          '"><div class="arc-pw-h"><b>' +
          esc(p.useKo) +
          ' 파워</b><span>' +
          esc(p.actKo + (p.actKo === '행동 없음' ? '' : ' 행동')) +
          '</span></div><p>' +
          esc(p.text) +
          '</p></section>'
        );
      })
      .join('');
  }
  function autoHtml(e) {
    var a = e.auto || {};
    if (!a.pw && !a.pas) return '';
    return (
      '<section class="arc-auto"><h4>자동화 구문</h4>' +
      (a.pw ? '<div><b>파워</b><code>' + esc(a.pw) + '</code></div>' : '') +
      (a.pas ? '<div><b>패시브</b><code>' + esc(a.pas) + '</code></div>' : '') +
      '</section>'
    );
  }
  /* o.wear: 낀 캐릭터 이름 목록(null = 읽는 중, undefined = 칸 없음) */
  function wearHtml(o) {
    if (o.wear === undefined) return '';
    var body =
      o.wear === null
        ? '<span class="arc-dim">읽는 중…</span>'
        : o.wear.length
          ? o.wear
              .map(function (n) {
                return '<i>' + esc(n) + '</i>';
              })
              .join('')
          : '<span class="arc-dim">아직 없어요</span>';
    return '<footer class="arc-wear"><b>낀 캐릭터</b>' + body + '</footer>';
  }
  /* 카드 한 장. o = {set 세팅 이름, wear 낀 캐릭터, auto 자동화 구문도 보일지} */
  function html(e, o) {
    var sp = e.sp || {};
    o = o || {};
    return (
      '<article class="arc" style="--arc-c:' +
      colorOf(e) +
      '">' +
      headHtml(e, o) +
      '<div class="arc-b">' +
      rulesHtml(e) +
      pickHtml(e) +
      secHtml('늘 켜진 효과', sp['Property']) +
      powersHtml(e) +
      secHtml('붙은 파워', D4EArmaGrant.namesOf(e).join(' · ')) +
      secHtml('그 밖의 효과', sp['Special']) +
      (o.auto ? autoHtml(e) : '') +
      (e.fl ? '<blockquote class="arc-fl">' + esc(e.fl) + '</blockquote>' : '') +
      '</div>' +
      wearHtml(o) +
      '</article>'
    );
  }
  window.D4EArmaCard = { html: html, colorOf: colorOf, srcOf: srcOf, chipBar: chipBar, kindBar: kindBar };
})();
