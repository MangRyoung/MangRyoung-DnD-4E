/* 몬스터 파워 만들기 도우미: 자주 쓰는 파워 틀 · 명중 효과 칩 · 다른 몬스터의 파워 가져오기.
 * 12-08 망령 「몬스터의 파워도 제작하기 쉬웠으면」: 글을 손으로 적는 대신 눌러서 넣는다.
 * 새 틀 · 새 효과는 아래 표(PRESETS · HITS · DURS)에 한 줄을 더한다. 글 모양은 mon.js 의 pwJoin 이 만드는 것과 같아야 칸으로 열린다. */
(function () {
  'use strict';
  var esc = D4EUtil.esc;

  /* 레벨대(영웅 · 패러곤 · 에픽)에 따라 커지는 값: 지속 피해 · 오라 피해 · 재생 */
  function tier(lv) {
    return +lv > 20 ? 3 : +lv > 10 ? 2 : 1;
  }

  /* 숫자 뒤의 목적격 조사: 5를 · 10을 (받침 있는 끝자리 0 1 3 6 7 8) */
  function withObj(n) {
    return n + ([0, 1, 3, 6, 7, 8].indexOf(n % 10) >= 0 ? '을' : '를');
  }

  /* 틀이 쓰는 수치 한 벌. r = D4EMon.math 결과, dice = D4EMon.dice */
  function numbers(m, r, dice) {
    var minion = m.tier === 'Minion' || m.role === 'Minion';
    var roll = function (avg) {
      return dice(minion ? r.dmg : avg, minion);
    };
    return {
      ac: '+' + r.atkAC + ' vs. AC',
      fort: '+' + r.atkNAD + ' vs. Fort',
      ref: '+' + r.atkNAD + ' vs. Ref',
      will: '+' + r.atkNAD + ' vs. Will',
      hit: roll(r.dmg),
      weak: roll(r.dmg * 0.75),
      area: roll(r.dmgLim * 0.75),
      strong: roll(r.dmgLim),
      lv: +m.lv || 1,
      step: 5 * tier(m.lv),
      stepObj: withObj(5 * tier(m.lv)),
      extra: tier(m.lv) + 'd6'
    };
  }

  /* 자주 쓰는 파워 틀: [열쇠, 묶음, 단추 글, 풀이, 만드는 함수(n = numbers)] */
  var PRESETS = [
    [
      'push',
      '공격',
      '밀치는 일격',
      '명중하면 1칸 밀친다',
      function (n) {
        return { n: '밀치는 일격', k: 'm', act: '표준', use: '무제한', kw: '', t: n.ac + '; ' + n.hit + ' 피해, 대상을 1칸 밀친다.' };
      }
    ],
    [
      'trip',
      '공격',
      '넘어뜨리기',
      '명중하면 넘어진다',
      function (n) {
        return { n: '넘어뜨리기', k: 'M', act: '표준', use: '무제한', kw: '', t: n.fort + '; ' + n.hit + ' 피해, 대상은 넘어진다.' };
      }
    ],
    [
      'grab',
      '공격',
      '붙잡기',
      '약한 피해 + 붙잡힘',
      function (n) {
        return { n: '움켜쥐기', k: 'M', act: '표준', use: '무제한', kw: '', t: n.ref + '; ' + n.weak + ' 피해, 대상은 붙잡힌다 (탈출할 때까지).' };
      }
    ],
    [
      'poison',
      '공격',
      '독 이빨',
      '약한 피해 + 지속 독성 피해',
      function (n) {
        return {
          n: '독 이빨',
          k: 'M',
          act: '표준',
          use: '무제한',
          kw: '독성',
          t: n.ac + '; ' + n.weak + ' 피해, 대상은 지속 독성 피해 ' + n.stepObj + ' 받는다 (내성 종료).'
        };
      }
    ],
    [
      'slow',
      '공격',
      '둔화 사격',
      '원거리 + 둔화',
      function (n) {
        return {
          n: '발 묶는 사격',
          k: 'r',
          act: '표준',
          use: '무제한',
          kw: '',
          t: '원거리 10; ' + n.ac + '; ' + n.hit + ' 피해, 대상은 둔화 상태가 된다 (내성 종료).'
        };
      }
    ],
    [
      'daze',
      '공격',
      '멍하게 하는 일격',
      '조우 · 강한 피해 + 멍해짐',
      function (n) {
        return {
          n: '머리를 울리는 일격',
          k: 'M',
          act: '표준',
          use: '조우',
          kw: '',
          t: n.ac + '; ' + n.strong + ' 피해, 대상은 멍해짐 상태가 된다 (내성 종료).'
        };
      }
    ],
    [
      'double',
      '공격',
      '두 번 공격',
      '기본 공격을 두 번',
      function () {
        return { n: '연속 공격', k: 'M', act: '표준', use: '무제한', kw: '', t: '이 몬스터는 기본 공격을 두 번 한다.' };
      }
    ],
    [
      'breath',
      '범위',
      '브레스',
      '근거리 분사 5 · 재충전 5 6 · 빗나가면 절반',
      function (n) {
        return {
          n: '브레스',
          k: 'C',
          act: '표준',
          use: '재충전 5 6',
          kw: '화염',
          t: '근거리 분사 5; ' + n.ref + '; ' + n.area + ' 화염 피해.\n빗나감: 절반 피해.'
        };
      }
    ],
    [
      'burst',
      '범위',
      '폭발',
      '범위 폭발 1 · 조우 · 빗나가면 절반',
      function (n) {
        return {
          n: '폭발',
          k: 'A',
          act: '표준',
          use: '조우',
          kw: '',
          t: '범위 폭발 1 (10칸 안); ' + n.ref + '; ' + n.area + ' 피해.\n빗나감: 절반 피해.'
        };
      }
    ],
    [
      'sweep',
      '범위',
      '휩쓸기',
      '근거리 폭발 1 · 주변의 적 모두',
      function (n) {
        return {
          n: '휩쓸기',
          k: 'C',
          act: '표준',
          use: '조우',
          kw: '',
          t: '근거리 폭발 1; 대상: 범위 내 모든 적; ' + n.ac + '; ' + n.hit + ' 피해.'
        };
      }
    ],
    /* 12-30 망령 「명중굴림을 안하는 … 확정명중류들 · 광역으로 영역전개 하는 파워」 */
    [
      'sure',
      '범위',
      '피할 수 없는 폭발',
      '범위 폭발 2 · 명중 굴림 없이 모두 맞음',
      function (n) {
        return {
          n: '피할 수 없는 폭발',
          k: 'A',
          act: '표준',
          use: '재충전 6',
          kw: '화염',
          t: '범위 폭발 2 (10칸 안); 확정 명중; ' + n.weak + ' 화염 피해.'
        };
      }
    ],
    [
      'zone',
      '범위',
      '영역 전개',
      '범위 폭발 2 · 맵에 영역이 남아 안에 든 적에게 피해',
      function (n) {
        return {
          n: '영역 전개',
          k: 'A',
          act: '표준',
          use: '조우',
          kw: '영역',
          t:
            '범위 폭발 2 (10칸 안); 확정 명중; ' +
            n.weak +
            ' 피해.\n효과: 폭발이 조우가 끝날 때까지 지속되는 영역을 만든다. 영역에 들어오거나 안에서 턴을 시작하는 적은 피해 ' +
            n.stepObj +
            ' 받는다.'
        };
      }
    ],
    /* 12-30 망령 「특정 지역이나 영역을 생성하던가, 오브젝트를 배치하던가, 미니언 같은 적을 전투에 부르기」 — 구문(fx)까지 같이 넣는다 */
    [
      'omen',
      '기믹',
      '예고된 낙석',
      '대상 발밑에 표시 → 다음 턴 시작에 터짐',
      function (n) {
        return {
          n: '예고된 낙석',
          k: 'C',
          act: '간략',
          use: '재충전 5 6',
          kw: '영역',
          t:
            '원거리 10; 대상: 세 개체까지; 대상의 발밑에 낙석 자리가 표시된다. 이 몬스터의 다음 턴 시작에 떨어져 그 안에 있는 모두가 ' +
            n.weak +
            ' 피해를 받는다.',
          fx: '영역 낙석 내다음턴시작 | 폭발 1 | 적 | 대상 발밑 | 걷힐 때: 피해 ' + String(n.weak).replace(/\s+/g, '')
        };
      }
    ],
    [
      'call',
      '기믹',
      '졸개 부르기',
      '미니언 셋이 바로 다음 차례로 들어옴',
      function (n) {
        return {
          n: '졸개 부르기',
          k: '',
          act: '간략',
          use: '조우',
          kw: '소환',
          t: '이 몬스터의 5칸 안 빈칸에 졸개 셋이 나타난다. 졸개는 미니언이고 이 몬스터 바로 다음 차례에 움직인다.',
          fx:
            '소환 졸개 3 | 미니언 | HP 1 | 방어 AC ' +
            (n.lv + 14) +
            ',인내 ' +
            (n.lv + 12) +
            ',반사 ' +
            (n.lv + 12) +
            ',의지 ' +
            (n.lv + 12) +
            ' | 이동력 6 | 거리 5 | 공격 할퀴기 +' +
            (n.lv + 5) +
            ' vs AC 피해 ' +
            (4 + Math.floor(n.lv / 2)) +
            ' (근접 1)'
        };
      }
    ],
    [
      'pillar',
      '기믹',
      '힘의 기둥',
      '남아 있는 동안 저항, 부서지면 폭발',
      function (n) {
        return {
          n: '힘의 기둥',
          k: '',
          act: '일반',
          use: '조우',
          kw: '소환',
          t: '이 몬스터의 5칸 안 빈칸에 기둥 둘이 솟는다. 기둥이 하나라도 남아 있는 동안 이 몬스터는 모든 피해에 저항 5를 얻는다. 기둥은 부서지면 2칸 안의 모두에게 피해를 준다.',
          fx:
            '오브젝트 힘의 기둥 2 | HP ' +
            (10 + n.lv * 2) +
            ' | 방어 AC 5,인내 10,반사 5 | 거리 5 | 있는 동안: 저항 5 | 부서지면 2칸: 피해 ' +
            (5 + Math.floor(n.lv / 2))
        };
      }
    ],
    [
      'punish',
      '반응',
      '응징',
      '즉각 반응 · 옆의 적이 다른 대상을 칠 때',
      function (n) {
        return {
          n: '응징',
          k: 'M',
          act: '즉각 반응',
          use: '무제한',
          kw: '',
          t: '유발 조건: 인접한 적이 이 몬스터가 아닌 대상을 공격한다.\n' + n.ac + '; ' + n.hit + ' 피해.'
        };
      }
    ],
    [
      'shift',
      '이동',
      '재빠른 발놀림',
      '이동 행동으로 2칸 시프트',
      function () {
        return { n: '재빠른 발놀림', k: '', act: '이동', use: '무제한', kw: '', t: '이 몬스터는 2칸 시프트한다.' };
      }
    ],
    [
      'ca',
      '특성',
      '전투 우위',
      '전투 우위일 때 추가 피해',
      function (n) {
        return { n: '전투 우위', k: '', act: '', use: '', kw: '', t: '이 몬스터는 전투 우위를 가진 대상에게 ' + n.extra + '의 추가 피해를 준다.' };
      }
    ],
    [
      'regen',
      '특성',
      '재생',
      '턴을 시작할 때 HP 회복',
      function (n) {
        return {
          n: '재생',
          k: '',
          act: '',
          use: '',
          kw: '치유',
          t: '이 몬스터는 자신의 턴을 시작할 때 HP가 1 이상이면 HP ' + n.stepObj + ' 회복한다.'
        };
      }
    ],
    [
      'reach',
      '특성',
      '위협 간격',
      '도달 2칸 안에 기회 공격',
      function () {
        return { n: '위협 간격', k: '', act: '', use: '', kw: '', t: '이 몬스터는 2칸 안의 적에게 기회 공격을 할 수 있다.' };
      }
    ],
    [
      'aura',
      '특성',
      '피해 오라',
      '오라 안에서 턴을 시작하면 피해',
      function (n) {
        return {
          n: '타오르는 기운',
          k: 'aura',
          act: '',
          use: '오라 1',
          kw: '화염',
          t: '오라 안에서 턴을 시작하는 적은 ' + n.step + ' 화염 피해를 받는다.'
        };
      }
    ]
  ];

  /* 효과가 이어지는 기간 */
  var DURS = ['내성 종료', '이 몬스터의 다음 턴 끝까지', '이 몬스터의 다음 턴 시작까지', '조우가 끝날 때까지'];

  /* 명중 효과 칩: [열쇠, 단추 글, 문장(%d = 기간, %n = 레벨대 수치)]. %d 가 없으면 기간을 붙이지 않는다 */
  var HITS = [
    ['slowed', '둔화', '대상은 둔화 상태가 된다 (%d)'],
    ['dazed', '멍해짐', '대상은 멍해짐 상태가 된다 (%d)'],
    ['immob', '이동 불가', '대상은 이동 불가 상태가 된다 (%d)'],
    ['restr', '속박', '대상은 속박 상태가 된다 (%d)'],
    ['weak', '약화', '대상은 약화 상태가 된다 (%d)'],
    ['stun', '기절', '대상은 기절 상태가 된다 (%d)'],
    ['blind', '실명', '대상은 실명 상태가 된다 (%d)'],
    ['mark', '표식', '대상은 표식된다 (%d)'],
    ['ca', '전투 우위 내줌', '대상은 전투 우위를 내준다 (%d)'],
    ['ongo', '지속 피해', '대상은 지속 피해 %n 받는다 (%d)'],
    ['prone', '넘어짐', '대상은 넘어진다'],
    ['grab', '붙잡힘', '대상은 붙잡힌다 (탈출할 때까지)'],
    ['push', '밀치기 1', '대상을 1칸 밀친다'],
    ['pull', '끌어당기기 1', '대상을 1칸 끌어당긴다'],
    ['slide', '옮기기 1', '대상을 1칸 옮긴다']
  ];

  function find(table, key) {
    return table.filter(function (row) {
      return row[0] === key;
    })[0];
  }

  /* 틀 하나를 그 몬스터의 레벨 · 역할 수치로 채운 파워로 */
  function make(key, m, r, dice) {
    var row = find(PRESETS, key);
    return row ? row[4](numbers(m, r, dice)) : null;
  }

  function presetBar() {
    var groups = [];
    PRESETS.forEach(function (row) {
      if (groups.indexOf(row[1]) < 0) groups.push(row[1]);
    });
    return (
      '<div class="pw-pre"><b>자주 쓰는 파워</b><span class="hint">누르면 이 몬스터의 레벨 · 역할 수치로 채워져 들어가요. 넣은 뒤 이름과 글을 고치면 돼요.</span>' +
      groups
        .map(function (g) {
          var chips = PRESETS.filter(function (row) {
            return row[1] === g;
          }).map(function (row) {
            return '<button class="chipb" data-mpre="' + row[0] + '" title="' + esc(row[3]) + '">' + esc(row[2]) + '</button>';
          });
          return '<div class="pw-preg"><i>' + esc(g) + '</i>' + chips.join('') + '</div>';
        })
        .join('') +
      '</div>'
    );
  }

  /* 12-29 망령 「파워 첨부도 있어야 되고」: 사냥 칸(부위 · 반응 카드 · 분노)의 「새 파워 만들어 붙이기」 고르는 칸 — 특성은 붙여도 쓸 단추가 없어 뺀다 */
  function presetOpts() {
    var groups = {};
    PRESETS.forEach(function (row) {
      if (row[1] !== '특성')
        (groups[row[1]] = groups[row[1]] || []).push('<option value="' + row[0] + '">' + esc(row[2]) + ' — ' + esc(row[3]) + '</option>');
    });
    return Object.keys(groups)
      .map(function (g) {
        return '<optgroup label="' + esc(g) + '">' + groups[g].join('') + '</optgroup>';
      })
      .join('');
  }

  /* 파워 카드 안의 효과 칩 줄. i = 파워 번호, dur = 지금 고른 기간 */
  function chipBar(i, dur) {
    var cur = DURS.indexOf(dur) >= 0 ? dur : DURS[0];
    var opts = DURS.map(function (d) {
      return '<option' + (d === cur ? ' selected' : '') + '>' + esc(d) + '</option>';
    });
    var chips = HITS.map(function (row) {
      return (
        '<button class="chipb" data-mchip="' +
        i +
        ':' +
        row[0] +
        '" title="' +
        esc(row[2].replace('%d', cur).replace('%n', 'N을')) +
        '">' +
        esc(row[1]) +
        '</button>'
      );
    });
    return (
      '<div class="pw-chips"><select data-mf="px._dur" title="눌러 넣는 효과가 이어지는 기간">' +
      opts.join('') +
      '</select>' +
      chips.join('') +
      '</div>'
    );
  }

  /* 명중 효과 글 뒤에 칩의 문장을 잇는다 */
  function addHit(hit, key, dur, lv) {
    var row = find(HITS, key);
    if (!row) return hit;
    var text = row[2].replace('%d', DURS.indexOf(dur) >= 0 ? dur : DURS[0]).replace('%n', withObj(5 * tier(lv)));
    var before = String(hit || '')
      .trim()
      .replace(/[.]\s*$/, '');
    return before ? before + ', ' + text : text;
  }

  /* 주사위 식의 평균 · 평균을 옮긴 새 식 (다른 레벨 몬스터의 파워를 가져올 때) */
  function avgOf(expr) {
    var m = /^\s*(\d+)d(\d+)\s*(?:([+\-])\s*(\d+))?\s*$/.exec(String(expr || ''));
    if (!m) return /^\s*\d+\s*$/.test(String(expr || '')) ? +expr : null;
    return (+m[1] * (+m[2] + 1)) / 2 + (m[3] === '-' ? -1 : 1) * (+m[4] || 0);
  }

  /* 파워 글 안의 명중 보정과 첫 피해 주사위를 레벨 차이만큼 옮긴다(4판 표준: 레벨마다 명중 +1 · 평균 피해 +1) */
  function rescale(text, delta, dice) {
    if (!delta) return text;
    var out = String(text || '').replace(/([+\-]\d+)(\s*vs\.?\s*(?:AC|Fort|Ref|Will))/i, function (all, bonus, rest) {
      var v = +bonus + delta;
      return (v >= 0 ? '+' : '') + v + rest;
    });
    return out.replace(/(\d+d\d+(?:\s*[+\-]\s*\d+)?)(\s+(?:[^\s,.;(]+\s*,\s*)*(?:[^\s,.;(]+\s)?피해)/, function (all, expr, rest) {
      var avg = avgOf(expr);
      return (avg == null ? expr : dice(Math.max(1, avg + delta), false)) + rest;
    });
  }

  /* 다른 몬스터의 파워 찾기: 몬스터 이름(key)이나 파워 이름에 q 가 들어간 것. list = [{ key: 찾을 이름(소문자), raw: 몬스터 }] */
  function search(list, q, max) {
    var out = [];
    var needle = String(q || '')
      .trim()
      .toLowerCase();
    if (!needle) return out;
    for (var i = 0; i < list.length && out.length < max; i++) {
      var monHit = list[i].key.indexOf(needle) >= 0;
      var pws = list[i].raw.pw || [];
      for (var j = 0; j < pws.length && out.length < max; j++) {
        if (
          monHit ||
          String(pws[j].n || '')
            .toLowerCase()
            .indexOf(needle) >= 0
        )
          out.push({ raw: list[i].raw, pi: j });
      }
    }
    return out;
  }

  function borrowRows(found) {
    if (!found.length) return '<p class="hint">맞는 파워가 없어요. 몬스터 이름이나 파워 이름을 적어 보세요.</p>';
    return found
      .map(function (f, i) {
        var body = String(f.p.t || '').replace(/\s+/g, ' ');
        return (
          '<div class="pw-brow" data-mborrow="' +
          i +
          '" title="눌러서 이 몬스터에 넣기"><b>' +
          esc(f.p.n || '이름 없음') +
          '</b><em>' +
          esc(f.mon.n) +
          ' · ' +
          esc(f.mon.lv || 1) +
          '레벨</em>' +
          '<span>' +
          esc(body.length > 110 ? body.slice(0, 110) + '…' : body) +
          '</span></div>'
        );
      })
      .join('');
  }

  window.D4EMonPw = {
    make: make,
    presetBar: presetBar,
    presetOpts: presetOpts,
    chipBar: chipBar,
    addHit: addHit,
    rescale: rescale,
    search: search,
    borrowRows: borrowRows
  };
})();
