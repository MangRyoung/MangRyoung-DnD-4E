  /* ── 조각 07_look.js — 수치 · 칸의 그림글자와 색, 보정 한 줄, 수치 내역 ── */
  /* 01-02 망령 「저런식으로 되있는 것들 전체적으로 다 꾸며줘 너무 무미건조하잖아 가시성도 별로고」:
   * 회색 줄만 늘어놓던 표(고르기 비교 · 수치 내역 · 종족/클래스 칸 · 맵툴 미리 보기)가 여기 그림글자와 색을 같이 쓴다. */
  var LOOK_ICON = {
    heart: 'M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.2 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z',
    plus: 'M12 5v14M5 12h14',
    shield: 'M12 3l7.5 2.8v5.7c0 4.6-3.2 7.7-7.5 9.5-4.3-1.8-7.5-4.9-7.5-9.5V5.8z',
    tower: 'M6 21V9.5M18 21V9.5M4.5 9.5V4h3.2v2.2h2.7V4h3.2v2.2h2.7V4h3.2v5.5zM10 21v-4.5a2 2 0 0 1 4 0V21M4 21h16',
    wind: 'M3 9h11.5a2.7 2.7 0 1 0-2.6-3.5M3 13h16a2.7 2.7 0 1 1-2.6 3.5M3 17h8',
    eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.3a2.7 2.7 0 1 1 0 5.4 2.7 2.7 0 0 1 0-5.4z',
    speed: 'M5 6l6 6-6 6M12.5 6l6 6-6 6',
    bolt: 'M13 2.5L5 13.5h6l-1 8 8-11h-6z',
    sword: 'M20 4l-9.5 9.5M20 4h-4.5L8 11.5M20 4v4.5L12.5 16M6.5 12l5.5 5.5M8.7 15.3L4 20',
    wand: 'M4 20L14.5 9.5M17 3v4M15 5h4M19.5 10.5v3M18 12h3M9 4v2.5M7.7 5.2h2.6',
    book: 'M12 6.5C10 5 7 4.5 4 5v13.5c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5V20',
    gem: 'M7 4.5h10l4 5.5-9 10L3 10zM3 10h18M9.5 10L12 20l2.5-10',
    star: 'M12 3.5l2.6 5.4 5.9.800-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z',
    talk: 'M4 5h16v11h-8.5L7 20v-4H4z',
    coin: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM12 8v8M9.5 10.5h5M9.5 13.5h5',
    weight: 'M6.5 9h11l2 11h-15zM12 9a2.7 2.7 0 1 1 0-5.4A2.7 2.7 0 0 1 12 9z',
    tag: 'M4 4h8l8.5 8.5-8 8L4 12zM8.2 8.2h.01',
    lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
    target: 'M12 4a8 8 0 1 1 0 16 8 8 0 0 1 0-16zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM12 2v4M12 18v4M2 12h4M18 12h4',
    size: 'M4 20L20 4M4 14v6h6M14 4h6v6',
    link: 'M9.5 14.5l5-5M8 11l-2.5 2.5a3.5 3.5 0 0 0 5 5L13 16M16 13l2.5-2.5a3.5 3.5 0 0 0-5-5L11 8',
    swap: 'M4 8.5h14M14.5 5L18 8.5 14.5 12M20 15.5H6M9.5 12L6 15.5 9.5 19'
  };
  function lookIcon(name) {
    return '<svg class="lki" viewBox="0 0 24 24" aria-hidden="true"><path d="' + LOOK_ICON[name] + '"/></svg>';
  }
  /* 수치 열쇠 → [이름, 그림글자, 색 이름(css 의 .tn-…)] */
  var STAT_LOOK = {
    'hit points': ['HP', 'heart', 'hp'],
    'healing surges': ['원기 횟수', 'plus', 'sg'],
    'healing surge value': ['원기 회복량', 'plus', 'sg'],
    'ac': ['AC', 'shield', 'ac'],
    'fortitude defense': ['Fort', 'tower', 'fo'],
    'reflex defense': ['Ref', 'wind', 're'],
    'will defense': ['Will', 'eye', 'wi'],
    'speed': ['이동 속도', 'speed', 'mv'],
    'initiative': ['우선권', 'bolt', 'in'],
    'saving throws': ['내성 굴림', 'shield', 'sg'],
    'death saving throws': ['죽음 내성 굴림', 'heart', 'hp'],
    'attack rolls': ['공격 굴림', 'target', 'hp'],
    'damage rolls': ['피해 굴림', 'sword', 'hp'],
    'damage': ['피해', 'sword', 'hp'],
    'inherent attack': ['내재 공격 · 피해', 'sword', 'in'],
    'inherent defense': ['내재 방어', 'shield', 'in'],
    'action points': ['액션 포인트', 'star', 'in']
  };
  /* 「저항 화염」 · 「공격 (근접)」처럼 꼬리표가 붙은 수치 */
  function scopedLook(k) {
    var m = /^resist:(.+)$/.exec(k);
    if (m) return ['저항 ' + (gloss(m[1]) || m[1]), 'shield', 'sg'];
    m = /^(.+):(attack|damage)$/.exec(k);
    if (!m) return null;
    var scope = m[1]
      .split(',')
      .map(function (x) {
        x = x.trim();
        var e = db.byId[x.toUpperCase()];
        return e ? e.n : gloss(x.replace(/ group$/, '')) || x;
      })
      .join(' · ');
    return [(m[2] === 'attack' ? '공격' : '피해') + ' (' + scope + ')', m[2] === 'attack' ? 'target' : 'sword', 'hp'];
  }
  function sheetLook(k) {
    return STAT_LOOK[k] || scopedLook(k);
  }
  /* 능력치 · 기술까지. 모르는 수치는 열쇠 글자 그대로 */
  function statLook(k) {
    var ab = E.ABILITIES.filter(function (a) {
      return lc(a) === k;
    })[0];
    if (ab) return [AB_KO[ab], 'gem', 'ab'];
    var sk = (db.byType['Skill'] || []).filter(function (x) {
      return lc(x.n) === k;
    })[0];
    if (sk) return [koName('Skill', sk.n) || sk.n, 'star', 'sk'];
    return sheetLook(k) || [gloss(k) || k, 'star', 'sk'];
  }
  /* 칸 이름(무게 · 방어구 보너스 · 능력치 …) → 그림글자 · 색. 위에서부터 먼저 맞는 것 */
  var CELL_LOOK = [
    [/HP/, 'heart', 'hp'],
    [/^원기/, 'plus', 'sg'],
    [/선행|요구|발동/, 'lock', 'wi'],
    [/무게/, 'weight', 'sk'],
    [/가격/, 'coin', 'in'],
    [/방어|갑옷|저항/, 'shield', 'ac'],
    [/이동|속도/, 'speed', 'mv'],
    [/판정 벌점/, 'wind', 're'],
    [/피해|무기|치명타|공격|명중/, 'sword', 'hp'],
    [/도구|파워 원천|키워드/, 'wand', 'wi'],
    [/기술/, 'book', 'sg'],
    [/능력치|빌드|희귀도/, 'gem', 'ab'],
    [/시야/, 'eye', 'wi'],
    [/언어/, 'talk', 'mv'],
    [/크기|거리|사거리|손|부위/, 'size', 'fo'],
    [/대상|역할/, 'target', 'hp'],
    [/딸린/, 'link', 'ab'],
    [/레벨|티어|사용|숙련/, 'star', 'in']
  ];
  function cellLook(label) {
    return (
      CELL_LOOK.filter(function (x) {
        return x[0].test(label);
      })[0] || [0, 'tag', 'sk']
    );
  }
  function signed(n) {
    return (n >= 0 ? '+' : '') + n;
  }
  /* 보정 한 줄(파워 카드의 명중 · 피해 내역과 시트의 수치 내역이 같이 쓴다). o = { v, label, type, scope, cond, off } */
  function bonusLine(o) {
    return (
      '<div class="bl' +
      (o.off ? ' off' : '') +
      '"><b class="' +
      (o.v < 0 ? 'dn' : 'up') +
      '">' +
      signed(o.v) +
      '</b><span>' +
      esc(o.label) +
      (o.type ? ' <i>' + esc(gloss(o.type + ' Bonus') || o.type) + '</i>' : '') +
      (o.scope ? ' <small>' + esc(o.scope) + '</small>' : '') +
      (o.cond ? ' <small>' + esc(glossAuto ? gsub(o.cond) : o.cond) + '</small>' : '') +
      '</span></div>'
    );
  }
  function bonusSource(id) {
    var e = db.byId[id];
    if (!e) return String(id || '');
    if (e.t === 'Level') return e.n + '레벨 기본 규칙';
    return /Rules$/.test(e.t) || /Rules$/.test(e.n) ? '기본 규칙' : koOr(e) + ' (' + typeKo(e.t) + ')';
  }
  /* 번역이 있으면 그 이름만 */
  function koOr(e) {
    return (tview(e) && TR(e) && TR(e).n) || nm(e);
  }
  /* 특성 이름 옆의 짧은 설명 한 줄: 번역 → 용어 자동 번역 → 원문 */
  function shortHint(e) {
    var orig = (e.sp || {})['Short Description'];
    if (!orig) return '';
    var ko = tview(e) && ((TR(e) || {}).f || {})['Short Description'];
    return ' <span class="hint">' + esc(ko || (glossAuto && tview(e) ? gsub(orig) : orig)) + '</span>';
  }
  /* 시트에서 수치를 눌렀을 때: 큰 합계 · 몫 막대 · 보정 줄. 0 인 줄은 뺀다 */
  function whyHtml(r, k) {
    var look = statLook(k),
      rows = (r.breakdown[k] || []).filter(function (x) {
        return x.v;
      }),
      counted = rows.filter(function (x) {
        return !x.off && !x.cond && x.v > 0;
      });
    return (
      '<button class="mini ghost wx" data-whyx="1">닫기</button><div class="wh tn-' +
      look[2] +
      '">' +
      lookIcon(look[1]) +
      '<b>' +
      esc(look[0]) +
      '</b><strong>' +
      (r.stats[k] || 0) +
      '</strong></div>' +
      (counted.length > 1
        ? '<div class="wbar tn-' +
          look[2] +
          '">' +
          counted
            .map(function (x) {
              return '<span style="flex:' + x.v + '" title="' + esc(bonusSource(x.src)) + '">' + x.v + '</span>';
            })
            .join('') +
          '</div>'
        : '') +
      rows
        .map(function (x) {
          return bonusLine({ v: x.v, label: bonusSource(x.src), type: x.type, cond: x.cond, off: x.off });
        })
        .join('') +
      (rows.some(function (x) {
        return x.off || x.cond;
      })
        ? '<p class="hint">줄 그어진 것은 겹치지 않아 빠졌거나 조건부 보너스예요.</p>'
        : '')
    );
  }
