/* 반죽음(bloodied)이 걸린 글 → 구문 줄 (01-02 망령 「반죽음류(blooded) 들도 보고 ㅇㅇ」)
 *   대상이 반죽음이면 1d10 추가 피해        → 보정 피해+1d10 이공격 대상혈흔
 *   대상이 반죽음이면 멍해진다(내성 종료)   → 상태 멍함 내성 대상혈흔
 *   반죽음인 동안 재생 5를 얻는다           → 상시: 재생 5 자신혈흔
 *   +5 vs Reflex (+6 while bloodied)        → 보정 명중+1 이공격 자신혈흔
 * 보정 한 줄에 붙는 조건은 js/fx_cond.js, 「처음 반죽음이 되면 · 적을 반죽음으로 만들면」 은 js/fx_ko.js timeOf 가 읽는다.
 * 부르는 곳: js/fx4e.js suggestField(영어) · js/fx_ko.js lines · passive(한국어) · js/mon_fx.js(몬스터) */
(function (root) {
  'use strict';
  /* 조건 마디: [정규식, 조건 낱말]. 이 마디 뒤부터 문장 끝까지가 조건이 붙는 말이다. 「아닌」 쪽을 먼저 본다 */
  var CLAUSES = [
    [/(?:대상|그 적|그 크리처)[이가] 반죽음(?: 상태)?[이가] 아니(?:면|라면),?\s*/, '대상안혈흔'],
    [/(?:대상|그 적|그 크리처)[이가] 반죽음(?: 상태)?(?:이면|이라면|라면|일 때|인 경우),?\s*/, '대상혈흔'],
    [/(?:^|[\s,])(?:내가 |자신이 )?반죽음(?: 상태)?[이가] 아니(?:면|라면),?\s*/, '자신안혈흔'],
    [/(?:^|[\s,])(?:내가 |자신이 )?반죽음(?: 상태)?(?:이면|이라면|라면),?\s*/, '자신혈흔'],
    [/\bif (?:the target|it) (?:is not|isn't|is no longer) bloodied,?\s*/i, '대상안혈흔'],
    [/\b(?:if|while|when) the target (?:is|was) bloodied,?\s*/i, '대상혈흔'],
    [/\bif you (?:are not|aren't) bloodied,?\s*/i, '자신안혈흔'],
    [/\b(?:if|while|when) you (?:are|were) bloodied,?\s*/i, '자신혈흔']
  ];
  /* 주어가 나도 대상도 아니면(「아군이 반죽음이면」) 읽지 않는다 */
  var OTHER_SUBJECT = /(?:아군|동료|소환물|크리처|적|사람)(?:이|가|은|는)\s*$/;
  var ABILITY = '근력|건강|민첩|지능|지혜|매력',
    AMOUNT = '(\\d+d\\d+(?:\\s?\\+\\s?\\d+)?|\\d+|(?:' + ABILITY + ') 수정치)';
  var EXTRA = [
      new RegExp('추가 피해(?:를)?\\s*' + AMOUNT),
      new RegExp('추가 (?:[가-힣]+ )?피해를 ' + AMOUNT),
      new RegExp(AMOUNT + '(?:만큼|만큼의|의|점의)?\\s*(?:추가(?:로)?|추가 [가-힣]+)\\s*피해'),
      new RegExp(AMOUNT + '(?:만큼|만큼의|의|점의)?\\s*피해를 (?:추가로|더)'),
      /\b(\d+d\d+|\d+) (?:extra|additional) (?:\w+ )?damage/i,
      /\b(?:extra|additional) (\d+d\d+|\d+) (?:\w+ )?damage/i
    ],
    EXTRA_EN = /\bextra (?:\w+ )?damage equal to ([^.,;]+? modifier)/i;
  function amount(text) {
    var got = EXTRA.map(function (r) {
        return r.exec(text);
      }).filter(Boolean)[0],
      en = EXTRA_EN.exec(text),
      v = got ? got[1].replace(/\s|수정치/g, '') : '';
    if (!v && en && root.D4EFx.enExpr) v = root.D4EFx.enExpr(en[1]);
    return v && root.D4EFx.calc ? '보정 피해+' + v : '';
  }
  /* 읽은 줄에 조건을 단다. 보정은 조건이 나중의 굴림을 보므로 내 상태일 때만, 기록뿐인 줄은 그대로 */
  var NO_COND = /^(?:[가-힣]+: )?(?:반감|영역|소환|오브젝트|강화|막기|이동|횟수|아군사용|전투우위|기타 메모)/,
    HAS_COND = /(?:대상|자신)(?:안)?혈흔|대상넘어짐|대상만피|기회공격/;
  function attach(line, cond) {
    if (HAS_COND.test(line) || /^(?:[가-힣]+: )?메모/.test(line)) return line;
    if (NO_COND.test(line)) return '';
    if (/^(?:[가-힣]+: )?보정/.test(line)) return /^자신/.test(cond) && / 자신/.test(line) ? line + ' ' + cond : line;
    return line + ' ' + cond;
  }
  function sentences(text) {
    return String(text || '').split(/(?<=[.;])\s+|\n+/);
  }
  function clauseOf(s) {
    for (var i = 0; i < CLAUSES.length; i++) {
      var m = CLAUSES[i][0].exec(s);
      if (m) return OTHER_SUBJECT.test(s.slice(0, m.index + (/^[\s,]/.test(m[0]) ? 1 : 0))) ? null : { m: m, c: CLAUSES[i][1] };
    }
    return null;
  }
  /* 「폭발 안의 반죽음인 모든 아군은 HP를 5 회복한다」 */
  var ALLY = /반죽음(?: 상태)?인 (?=(?:모든 )?아군)|\bbloodied (?=all(?:y|ies)\b)/i;
  /* 파워 글 하나를 반죽음 조건이 붙은 문장과 나머지로 가른다. read(글) = 부른 추천기 → { rest, lines } */
  function power(text, read) {
    var rest = [],
      out = [];
    sentences(text).forEach(function (s) {
      var got = clauseOf(s);
      if (!got) {
        if (ALLY.test(s)) {
          out = out.concat(
            read(s.replace(ALLY, '')).map(function (l) {
              return /(?:회복|임시HP|내성굴림).* 대상/.test(l) ? attach(l, '대상혈흔') : l;
            })
          );
          return;
        }
        rest.push(s);
        return;
      }
      var before = s.slice(0, got.m.index).replace(/[,\s]*(?:그리고|and|그러나|but)?[,\s]*$/, ''),
        after = s.slice(got.m.index + got.m[0].length),
        /* 「조우가 끝날 때까지, 대상이 반죽음이면 …」 은 이 공격의 피해가 아니다 */
        add = /까지|\buntil\b/i.test(before) ? '' : amount(after);
      if (before) rest.push(before + '.');
      if (add) out.push(add + ' 이공격 ' + got.c);
      out = out.concat(
        read(after).map(function (l) {
          return attach(l, got.c);
        })
      );
    });
    return {
      rest: rest.join(' '),
      lines: out.filter(Boolean)
    };
  }
  /* ---------- 반죽음인 동안 늘 켜지는 능력 ---------- */
  var WHILE = [
      [
        /반죽음(?: 상태)?[이가] 아닌 동안|\bwhile (?:it is |you are )?(?:not |un|non)bloodied|\buntil (?:it is |you are )?(?:first )?bloodied/i,
        '자신안혈흔'
      ],
      [/반죽음(?: 상태)?(?:인 동안|일 때|에서는)|\b(?:while|when) (?:it is |you are |the [\w' -]+ is )?bloodied/i, '자신혈흔']
    ],
    NOT_MINE =
      /까지|아군|동료|소환|오라|탈것|기수|\bally\b|\ballies\b|\baura\b|\brider\b|\bmount\b|\buntil the\b|\b(?:adjacent|enem(?:y|ies))\b|(?:적|크리처|대상)[이가] 반죽음/i,
    TYPES = '화염|냉기|산성|번개|전기|천둥|독성|독|사령|광휘|정신|염동|역장';
  var ABILITIES = [
    [
      /재생\s*(\d+)|\bregeneration (\d+)/i,
      function (m) {
        return '재생 ' + (m[1] || m[2]);
      }
    ],
    [
      new RegExp(
        '모든 피해에 (?:대한 |대해 )?저항\\s*(\\d+)|(' + TYPES + ')(?: 피해에(?: 대한)?)? 저항\\s*(\\d+)|\\bresist (\\d+) (?:to )?all\\b',
        'i'
      ),
      function (m) {
        return '저항 ' + (m[1] || m[3] || m[4]) + (m[2] ? ' ' + { '전기': '번개', '염동': '정신', '독성': '독' }[m[2]] || m[2] : '');
      }
    ],
    [
      /이동(?: 속도|력)에\s*\+(\d+)|\+(\d+) (?:\w+ )?bonus to (?:its |your )?speed/i,
      function (m) {
        return '이동력 +' + (m[1] || m[2]);
      }
    ],
    [
      /내성 굴림에\s*\+(\d+)|\+(\d+) (?:\w+ )?bonus to saving throws/i,
      function (m, s) {
        return '내성보너스 +' + (m[1] || m[2]) + (/지속(?:적인)? 피해|ongoing damage/i.test(s) ? ' 지속피해' : '');
      }
    ]
  ];
  /* 글 → 「상시: 재생 5 자신혈흔」 줄들. given = 쓸 때 칸에 적힌 조건(몬스터의 「While Bloodied」) */
  function always(text, given) {
    var out = [];
    sentences(text).forEach(function (s) {
      var w = WHILE.filter(function (r) {
          return r[0].test(s);
        })[0],
        cond = w ? w[1] : given;
      if (!cond || NOT_MINE.test(s)) return;
      ABILITIES.forEach(function (r) {
        var m = r[0].exec(s);
        if (m) out.push('상시: ' + r[1](m, s) + ' ' + cond);
      });
    });
    return out;
  }
  /* ---------- 몬스터 공격 줄에 괄호로 적힌 반죽음 수치 ---------- */
  var MINE = "(?:while|when|if) (?:(?!the target|an? |any )[\\w' -]{1,40} is )?bloodied",
    THEIRS = '(?:(?:against|to|vs\\.?) (?:a |an |any )?bloodied|if the target is bloodied)',
    CRIT = /\(crit[^)]*\)/gi,
    HIT_ALT = [
      [new RegExp('\\+ ?(\\d+) (?:(?:vs\\.? )?[A-Za-z]+ )?' + MINE, 'i'), '자신혈흔'],
      [new RegExp('\\+ ?(\\d+) (?:(?:vs\\.? )?[A-Za-z]+ )?' + THEIRS, 'i'), '대상혈흔']
    ],
    HIT_PLUS = new RegExp('\\+ ?(\\d+) (?:bonus )?to hit ' + MINE, 'i'),
    DICE = '(?:(\\d+)d(\\d+))?(?: ?\\+ ?)?(\\d+)? ?(?:[a-z]+ (?:and [a-z]+ )?)?',
    DMG = new RegExp(DICE + 'damage', 'i'),
    DMG_ALT = [
      [new RegExp('\\b' + DICE + '(?:damage )?' + MINE, 'gi'), '자신혈흔'],
      [new RegExp('\\b' + DICE + '(?:damage )?' + THEIRS, 'gi'), '대상혈흔']
    ];
  function damageGap(a, b) {
    var n = (+b[1] || 0) - (+a[1] || 0),
      flat = (+b[3] || 0) - (+a[3] || 0);
    if (n && a[2] && a[2] !== b[2]) return '';
    if (n < 0 || flat < 0) return '';
    return (n ? '+' + n + 'd' + b[2] : '') + (flat ? '+' + flat : '');
  }
  function inline(text) {
    var out = [],
      all = String(text || ''),
      base = /\+ ?(\d+) vs/i.exec(all),
      plus = HIT_PLUS.exec(all),
      tail = all.replace(CRIT, '').replace(/ {2,}/g, ' '),
      after = tail.replace(/^[\s\S]*?\bvs\.? \w+/i, ''),
      dmg = DMG.exec(after.replace(/ ?\([^)]*bloodied[^)]*\)/gi, ''));
    if (plus) out.push('보정 명중+' + plus[1] + ' 이공격 자신혈흔');
    else
      HIT_ALT.forEach(function (r) {
        var m = r[0].exec(all),
          n = m && base ? m[1] - base[1] : 0;
        if (n > 0 && n < 11) out.push('보정 명중+' + n + ' 이공격 ' + r[1]);
      });
    DMG_ALT.forEach(function (r) {
      var found = [...after.matchAll(r[0])].filter(function (m) {
          return (m[1] || m[3]) && !/\+ ?$/.test(after.slice(0, m.index));
        })[0],
        gap = found && dmg ? damageGap(dmg, found) : '';
      if (gap) out.push('보정 피해' + gap + ' 이공격 ' + r[1]);
    });
    return out;
  }
  /* 「지혜 vs. 반사. 반죽음 상태인 대상에 대한 공격 굴림에 +2」 — 명중 칸에 적힌 것 */
  function attack(text) {
    return sentences(text)
      .map(function (s) {
        var m = /\+(\d+)/.exec(s),
          cond =
            /대상이 반죽음(?: 상태)?(?:이면|이라면|라면)|반죽음(?: 상태)?인 대상|bloodied (?:target|creature|enem)|if the target is bloodied/i.test(
              s
            );
        return m && cond && /공격 굴림|attack roll/i.test(s) ? '보정 명중+' + m[1] + ' 이공격 대상혈흔' : '';
      })
      .filter(Boolean);
  }
  root.D4EFxBlood = { attack: attack, power: power, always: always, inline: inline };
})(typeof window !== 'undefined' ? window : globalThis);
