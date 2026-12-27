/* 한글 효과 글 → 자동화 구문 추천 (12-21 망령 「구문 추천기나 생성도 한번 더 검토하고 개선하고 추가 — 자동화에 있어서 중요한 요소」)
 * 아르마 고치기 창(js/arma.js) · 패시브 고치기(js/app/17_passive.js) · 한글로 적은 홈브류 파워(js/app/09_fx_tab.js)가 이 한 벌을 쓴다.
 * 예전에는 아르마(AUTO_KO)와 패시브(PAS_KO_SUG)가 표를 따로 갖고 있었다.
 * 표 한 줄 = [무리, 정규식, 줄 만들기(m, 문장, who, opt)]. 한 문장에서 무리마다 처음 맞은 줄 하나만 — 위에 둔 것이 더 자세한 꼴.
 *   who = ' 자신' | ' 대상' (문장의 주어: 「인접한 아군 하나는 …」 · 「대상은 …」 이면 대상)
 *   opt.loose = 지속이 안 적혀 있어도 추천(패시브의 발동 단추 — 기본 지속은 내 다음 턴 끝)
 * 대상에게 거는 상태 · 지속 피해 · 밀기는 몬스터 추천기(D4EMonFx.suggestKo), 조건 붙은 상시 보정은 D4EMonFx.suggestTrait 를 같이 쓴다.
 * 자주 쓰는 줄 목록(TPL)도 여기 — 패시브 고치기와 아르마 고치기 창의 「+ 자주 쓰는 줄 넣기」 */
(function (root) {
  'use strict';
  var DUR = [
    [/내성\s*(?:종료|굴림으로 (?:끝|종료))|\(내성\)/, '내성'],
    [/(?:자신의|내|당신의) 다음 (?:차례|턴)\s*(?:시작)/, '내다음턴시작'],
    [/(?:자신의|내|당신의) 다음 (?:차례|턴)\s*(?:종료|끝)/, '내다음턴끝'],
    [/(?:대상|적|그)의 다음 (?:차례|턴)\s*(?:시작)/, '대상다음턴시작'],
    [/(?:대상|적|그)의 다음 (?:차례|턴)\s*(?:종료|끝)/, '대상다음턴끝'],
    [/이번 (?:차례|턴)\s*(?:종료|끝)/, '내턴끝'],
    [/조우\s*(?:종료|끝|가 끝날|가 끝나는|동안)/, '조우']
  ];
  function durOf(s) {
    for (var i = 0; i < DUR.length; i++) if (DUR[i][0].test(s)) return DUR[i][1];
    return '';
  }
  function tail(s) {
    var d = durOf(s);
    return d ? ' ' + d : '';
  }
  /* 「1d6+레벨」 · 「지혜 수정치」 · 「레벨의 절반」 → 구문 식. 못 읽으면 '' */
  var EXPR = /^(?:\d+d\d+|\d+|레벨|반레벨|근력|건강|민첩|지능|지혜|매력)(?:[+-](?:\d+d\d+|\d+|레벨|반레벨|근력|건강|민첩|지능|지혜|매력))*$/;
  function exprOf(t) {
    var x = String(t || '')
      .replace(/레벨의\s*(?:절반|반)|레벨\s*\/\s*2|1\/2\s*레벨/g, '반레벨')
      .replace(/(근력|건강|민첩|지능|지혜|매력)\s*(?:능력\s*)?수정치/g, '$1')
      .replace(/자신의|당신의|\s+/g, '')
      .replace(/D/g, 'd');
    return EXPR.test(x) ? x : '';
  }
  var DEFS = [
    [/AC/i, 'AC'],
    [/체질|인내|Fort/i, '인내'],
    [/반사|Ref/i, '반사'],
    [/의지|Will/i, '의지'],
    [/모든\s*방어/, '모든방어']
  ];
  var TYPES = '화염|냉기|산성|번개|천둥|독|사령|광휘|정신|역장';
  /* 문장의 주어 → 효과를 받는 쪽. 「자신과 … 아군」은 자신 + 메모 줄(both) */
  var WHO_BOTH = /자신(?:과|및|,)\s*[^.]*아군|자신을 포함/,
    WHO_TARGET = /(?:^|[\s,])(?:인접한\s*|근처의\s*)?아군(?:\s*(?:하나|한 명|1명))?(?:은|는|이|가|에게|의)|^(?:대상|목표)(?:은|는|이|가|에게)/;
  function whoOf(s) {
    if (WHO_BOTH.test(s)) return 'both';
    return WHO_TARGET.test(s.trim()) ? ' 대상' : ' 자신';
  }
  /* 지속이 있어야 하는 효과: 지속이 적혀 있거나(loose 면 없어도) */
  function lasting(s, opt) {
    return !!durOf(s) || !!opt.loose;
  }
  var TABLE = [
    /* 회복: 원기 + 더하기 → 원기만 → HP 만 */
    [
      'heal',
      /원기(?:를|를 1회|\s*1회)?\s*소모(?:하고|하여|해|한 뒤)[^.]*?HP를\s*([^.]+?)만큼\s*(?:추가로\s*|더\s*)?회복/,
      function (m, s, who) {
        var e = exprOf(m[1]);
        return e ? '회복 서지+' + e + who : '회복 서지' + who;
      }
    ],
    [
      'heal',
      /원기(?:를|를 1회|\s*1회)?\s*소모(?:하여|해|하고)?\s*(?:HP를\s*)?회복|원기를 (?:소모|사용)한 것처럼 회복/,
      function (m, s, who) {
        return (/것처럼/.test(m[0]) ? '회복 서지값' : '회복 서지') + who;
      }
    ],
    /* 원기를 쓰고 피해를 임시 HP 로(어둠 엉겅퀴 영약) — 앞 문장이 「원기를 소모합니다」 */
    [
      'heal',
      /반죽(?:음이 될|을) 만큼 피해를 받고[^.]*임시 HP/,
      function (m, s, who) {
        return '피해전환' + who;
      }
    ],
    /* 12-22 망령 「원기를 소모하고 + 내성 굴림」(페퍼민트 연무제): 회복 글이 없어도 원기를 쓰면 서지값만큼 회복한다 */
    [
      'heal',
      /원기(?:를|를 1회|\s*1회)?\s*소모(?:하고|하여|해|한 뒤)/,
      function (m, s, who) {
        return '회복 서지' + who;
      }
    ],
    [
      'heal',
      /HP를\s*([^.]+?)(?:만큼|을|를)?\s*회복/,
      function (m, s, who) {
        var e = exprOf(m[1]);
        return e ? '회복 ' + e + who : '';
      }
    ],
    /* 임시 HP */
    [
      'thp',
      /((?:자신의\s*)?(?:레벨의\s*(?:절반|반)|(?:근력|건강|민첩|지능|지혜|매력)\s*(?:능력\s*)?수정치|[^.\s]+?))만큼의 임시 HP|임시\s*(?:HP|체력)(?:를)?\s*([^.\s]+?)(?:만큼|을|를)?\s*(?:얻|받|\.|$)|([^.\s]+?)의 임시 HP/,
      function (m, s, who) {
        var e = exprOf(m[1] || m[2] || m[3]);
        return e ? '임시HP ' + e + who : '';
      }
    ],
    /* 내성 굴림(+보너스) */
    [
      'save',
      /내성 굴림(?:에|을)?\s*\+(\d+)[^.]*?(?:굴|합)|\+(\d+) 보너스를 받아 내성 굴림/,
      function (m, s, who) {
        return '내성굴림 +' + (m[1] || m[2]) + (who === ' 대상' ? who : '');
      }
    ],
    [
      'save',
      /내성 굴림을\s*(?:한 번\s*)?(?:굴립|합|굴린|한다|할 수)/,
      function (m, s, who) {
        return '내성굴림' + (who === ' 대상' ? who : '');
      }
    ],
    /* 이동 */
    [
      'move',
      /(\d+)\s*칸(?:까지)?\s*(?:을\s*)?순보|시프트\s*(\d+)\s*칸/,
      function (m, s, who) {
        return '시프트 ' + (m[1] || m[2]) + who;
      }
    ],
    [
      'move',
      /(\d+)\s*칸(?:까지)?\s*(?:을\s*)?순간\s*이동/,
      function (m, s, who) {
        return '순간이동 ' + m[1] + who;
      }
    ],
    /* 글 효과: 투명 · 은신 · 비실체 · 엄폐 — 지속은 적힌 대로 */
    [
      'self',
      /(투명화|투명|은신|비행|비실체|엄폐|완전 엄폐)\s*(?:상태가 됩니다|상태가 된다|상태로|합니다|해집니다|를 얻습니다|을 얻습니다)/,
      function (m, s, who) {
        return '기타 ' + (m[1] === '투명' ? '투명화' : m[1]) + who + tail(s);
      }
    ],
    [
      'res',
      /모든 피해에\s*(?:대해\s*|대한\s*)?저항\s*(\d+)|저항\s*(\d+)\s*\(모든 피해\)/,
      function (m, s, who, opt) {
        return lasting(s, opt) ? '기타 저항 ' + (m[1] || m[2]) + who + tail(s) : '';
      }
    ],
    [
      'res',
      /저항\s*(\d+)/,
      function (m, s, who, opt) {
        return opt.loose ? '기타 저항 ' + m[1] + who + tail(s) : '';
      }
    ],
    /* 방어 보정. 「공격 하나에 대하여 AC와 반사에 +4」처럼 그 공격에만 드는 것은 걸어 둘 수 없어 메모 줄로 */
    [
      'def',
      /((?:AC|체질|인내|반사|의지|Ref|Fort|Will|모든\s*방어)(?:(?:와|과|,|·|및|\s)+(?:AC|체질|인내|반사|의지|Ref|Fort|Will|모든\s*방어))*)\s*(?:방어)?(?:에)?\s*\+\s*(\d+)/i,
      function (m, s, who, opt) {
        if (/\bor\b|또는|중 하나/.test(m[1])) return '';
        var ks = DEFS.filter(function (d) {
          return d[0].test(m[1]);
        }).map(function (d) {
          return d[1] + '+' + m[2];
        });
        if (!ks.length) return '';
        if (/공격 하나에 (?:대하여|대해)|(?:그|해당|이) 공격에/.test(s)) return '메모 이 공격에만 ' + ks.join(' · ');
        return lasting(s, opt) ? '보정 ' + ks.join(',') + who + tail(s) : '';
      }
    ],
    [
      'atk',
      /(명중|공격 굴림|피해 굴림|피해)에\s*\+(\d+)/,
      function (m, s, who) {
        if (!durOf(s) || /때|경우|동안|대상|적에게/.test(s.replace(/까지[^.]*$/, ''))) return '';
        return '보정 ' + (/명중|공격/.test(m[1]) ? '명중' : '피해') + '+' + m[2] + who + tail(s);
      }
    ],
    [
      'speed',
      /이동력(?:에)?\s*\+\s*(\d+)/,
      function (m, s, who) {
        return durOf(s) ? '기타 이동 +' + m[1] + who + tail(s) : '';
      }
    ],
    /* 대상에게: 취약 · 표식 */
    [
      'vuln',
      new RegExp('(모든 피해|' + TYPES + ')(?:\\s*피해)?에\\s*(?:대한\\s*|대해\\s*)?취약\\s*(\\d+)|취약\\s*(\\d+)\\s*\\(?(모든 피해|' + TYPES + ')?'),
      function (m, s) {
        var ty = m[1] || m[4] || '';
        return '기타 취약 ' + (m[2] || m[3]) + (ty && ty !== '모든 피해' ? ' ' + ty : '') + ' 대상' + tail(s);
      }
    ],
    [
      'mark',
      /(?:표식|마크)(?:을|를)?\s*(?:겁니다|건다|남깁니다|남긴다|합니다|한다)/,
      function (m, s) {
        var d = durOf(s);
        return '상태 마크' + (d && d !== '내다음턴끝' ? ' ' + d : '');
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
        var line = '상태 ' + st + ' 대상' + (tail(s) || ' 내다음턴끝');
        return m[2] && /정예|단독/.test(s) ? [line, '메모 정예 · 단독에게는 ' + st + ' 대신 ' + m[2]] : line;
      }
    ],
    /* 밀기 · 당기기 · 옮기기. 「2(1)칸」 = 근접(원거리) — 괄호 속은 메모 줄로 */
    [
      'push',
      /(\d+)(?:\((\d+)\))?\s*칸\s*(?:밀어냅니다|밀어낸다|밀칩니다|밀어내고|밀)|밀어\s*(\d+)\s*칸/,
      function (m, s) {
        var line = '밀기 ' + (m[1] || m[3]);
        return m[2] ? [line, '메모 괄호 속 경우(원거리 등)는 ' + m[2] + '칸'] : line;
      }
    ],
    [
      'pull',
      /(\d+)\s*칸\s*(?:끌어당|당기|당깁)|당겨\s*(\d+)\s*칸/,
      function (m) {
        return '당기기 ' + (m[1] || m[2]);
      }
    ],
    [
      'slide',
      /(?:옮기|미끄러뜨)[^.]*?(\d+)\s*칸|(\d+)\s*칸[^.]*?(?:옮기|옮깁|미끄러뜨)/,
      function (m) {
        return '미끄러뜨리기 ' + (m[1] || m[2]);
      }
    ],
    [
      'prone',
      /넘어뜨/,
      function () {
        return '넘어뜨리기';
      }
    ],
    [
      'ca',
      /(?:적|대상)(?:은|는|이|가)[^.]*전투\s*우위를\s*(?:내어|내준|허용)/,
      function (m, s) {
        return '상태 전투불리' + tail(s);
      }
    ]
  ];
  /* 비약의 「간략 / ①의 파워를 5칸 내의 한 아군에게 사용합니다」 → 아군사용 간략 5칸 */
  function allyLine(text) {
    var m = /(간략|보조|이동|자유|표준)\s*(?:행동)?\s*\/\s*①의 파워를\s*(?:(\d+)\s*칸|(인접))[^.]*아군[^.]*사용/.exec(String(text || ''));
    return m ? ['아군사용 ' + m[1] + ' ' + (m[2] ? m[2] + '칸' : '인접')] : [];
  }
  function uniq(list) {
    return list.filter(function (l, i) {
      return l && list.indexOf(l) === i;
    });
  }
  function sentences(text) {
    return String(text || '')
      .split(/(?<=[.])\s+/)
      .filter(function (s) {
        return s.trim();
      });
  }
  /* 표로 읽은 줄들 */
  function tableLines(text, opt) {
    var out = [];
    sentences(text).forEach(function (s) {
      var done = {},
        w = whoOf(s),
        who = w === 'both' ? ' 자신' : w,
        got = 0;
      TABLE.forEach(function (r) {
        if (done[r[0]]) return;
        var m = r[1].exec(s),
          l = m ? r[2](m, s, who, opt) : '';
        if (!l) return;
        done[r[0]] = 1;
        got++;
        out = out.concat(l);
      });
      if (got && w === 'both') out.push('메모 아군에게도 같은 효과 — 대상을 골라 한 번 더 걸어 주세요');
    });
    return out;
  }
  /* 효과 글 → 구문 줄들(파워 단추 · 발동 단추). 문법에 안 맞는 줄은 버린다 */
  function lines(text, opt) {
    opt = opt || {};
    var M = root.D4EMonFx,
      out = uniq(tableLines(text, opt).concat(M ? M.suggestKo(String(text || ''), '') : []));
    /* 표가 「밀기 2」 + 메모를 냈는데 몬스터 추천기가 같은 밀기를 다른 칸 수로 또 내면 표 쪽만 */
    return out.filter(function (l, i) {
      var k = l.split(' ')[0];
      return (
        !root.D4EFx ||
        (!root.D4EFx.parse(l, false).errs.length &&
          !(
            /^(밀기|당기기|미끄러뜨리기|상태|지속피해)$/.test(k) &&
            out.slice(0, i).some(function (x) {
              return x.split(' ')[0] === k && (k !== '상태' || x.split(' ')[1] === l.split(' ')[1]);
            })
          ))
      );
    });
  }
  /* 「조우 / …」 · 「일일 / …」처럼 쓸 때가 붙은 문장은 상시 칸 추천에서 뺀다(단추로 쓰는 효과라 상시로 걸면 안 됨) */
  var USE_HEAD = /^\s*(?:조우|일일|무제한|At-Will|Encounter|Daily)\s*\//i;
  /* 늘 켜진 효과 글 → 패시브 칸 줄들: 발동 단추 줄 + 조건 붙은 상시 보정(「반죽은 적에게 피해 +4」). 조건 없는 상시 보정은 수치 칸이 맡는다 */
  function passive(text, opt) {
    var M = root.D4EMonFx,
      t = sentences(text)
        .filter(function (s) {
          return !USE_HEAD.test(s);
        })
        .join(' ');
    return uniq(
      lines(t, opt).concat(
        M
          ? M.suggestTrait({ t: t }).filter(function (l) {
              return /\+\d+\s+\S/.test(l);
            })
          : []
      )
    );
  }
  /* 한글로 적은 파워(홈브류): 명중 · 빗나감 · 효과 칸마다 읽어 때를 붙인다 */
  function power(sp, isAtk) {
    sp = sp || {};
    var pre = function (list, when, base) {
        return list.map(function (l) {
          return /^[^ ]+: /.test(l) || when === base ? l : when + ': ' + l;
        });
      },
      base = isAtk ? '명중' : '효과',
      out = [];
    if (isAtk) {
      out = out.concat(pre(lines(sp['Hit']), '명중', base));
      if (/절반|반감/.test(String(sp['Miss'] || ''))) out.push('빗나감: 반감');
      out = out.concat(pre(lines(String(sp['Miss'] || '').replace(/[^.,]*(?:절반|반감)[^.,]*[.,]?/, '')), '빗나감', base));
    }
    return uniq(out.concat(pre(lines(sp['Effect']), '효과', base)));
  }
  function hasKo(sp) {
    return /[가-힣]/.test([sp['Hit'], sp['Miss'], sp['Effect']].join(' '));
  }
  /* 자주 쓰는 줄: [묶음 이름, [[보이는 글, 구문 줄] …]] */
  var TPL = [
    [
      '발동 단추 — 누르면 나에게',
      [
        ['AC · 반사 +1 (다음 턴 끝)', '보정 AC+1,반사+1 자신'],
        ['모든 방어 +2 (다음 턴 끝)', '보정 모든방어+2 자신'],
        ['내 명중 +2 (조우 끝)', '보정 명중+2 자신 조우'],
        ['내 피해 +2 근접 (조우 끝)', '보정 피해+2 근접 자신 조우'],
        ['시프트 1칸', '시프트 1 자신'],
        ['순간이동 5칸', '순간이동 5 자신'],
        ['임시 HP 5', '임시HP 5 자신'],
        ['임시 HP 레벨만큼', '임시HP 레벨 자신'],
        ['원기 1 쓰고 회복', '회복 서지 자신'],
        ['원기 1 쓰고 회복 +1d6', '회복 서지+1d6 자신'],
        ['원기 안 쓰고 서지 값만 회복', '회복 서지값 자신'],
        ['내성 굴림 +2', '내성굴림 +2'],
        ['원기 1 쓰고 내성 굴림', '회복 서지 자신\n내성굴림'],
        ['아군에게도 쓸 수 있음 (간략 · 5칸)', '아군사용 간략 5칸'],
        ['저항 5 (다음 턴 끝)', '기타 저항 5 자신'],
        ['투명화 (다음 턴 끝)', '기타 투명화 자신 내다음턴끝'],
        ['메모만 남기기', '메모 효과 설명']
      ]
    ],
    [
      '발동 단추 — 누르면 대상에게',
      [
        ['멍함 (다음 턴 끝)', '상태 멍함'],
        ['감속 (다음 턴 끝)', '상태 감속'],
        ['고정 (내성)', '상태 고정 내성'],
        ['약화 (내성)', '상태 약화 내성'],
        ['마크 (다음 턴 끝)', '상태 마크'],
        ['넘어뜨리기', '넘어뜨리기'],
        ['밀기 1칸', '밀기 1'],
        ['당기기 2칸', '당기기 2'],
        ['지속 피해 5', '지속피해 5'],
        ['지속 화염 피해 5', '지속피해 5 화염'],
        ['취약 5 (다음 턴 끝)', '기타 취약 5 대상 내다음턴끝'],
        ['대상 명중 -2 (다음 턴 끝)', '보정 명중-2 대상'],
        ['아군 AC +2 (다음 턴 끝)', '보정 AC+2 대상 내다음턴끝'],
        ['아군이 원기 1 쓰고 회복', '회복 서지 대상'],
        ['아군에게 임시 HP 5', '임시HP 5 대상']
      ]
    ],
    [
      '늘 켜 두기 — 조건이 맞을 때 굴림에',
      [
        ['전투 우위면 명중 +1', '상시: 보정 명중+1 전투우위'],
        ['대상 반죽음이면 피해 +2', '상시: 보정 피해+2 대상혈흔'],
        ['대상 HP 가 가득이면 피해 +2', '상시: 보정 피해+2 대상만피'],
        ['대상 넘어짐이면 피해 +2', '상시: 보정 피해+2 대상넘어짐'],
        ['근접이면 피해 +1', '상시: 보정 피해+1 근접'],
        ['원거리면 명중 +1', '상시: 보정 명중+1 원거리'],
        ['돌격이면 명중 +1', '상시: 보정 명중+1 돌격'],
        ['기회 공격이면 명중 +2', '상시: 보정 명중+2 기회공격'],
        ['행동점으로 얻은 행동이면 명중 +1', '상시: 보정 명중+1 행동점수'],
        ['내가 반죽음이면 피해 +2', '상시: 보정 피해+2 자신혈흔'],
        ['맹세 대상이면 피해 +2', '상시: 보정 피해+2 맹세대상']
      ]
    ],
    [
      '저절로 걸기',
      [
        ['무기 공격이 명중하면 감속 (PC 시트만)', '명중: 상태 감속'],
        ['처음 반죽음이 될 때 상태 걸기', '반죽음: 부여 상태이름'],
        ['우선권 굴릴 때 상태 걸기', '우선권: 부여 상태이름']
      ]
    ],
    [
      '시트에만 (맵툴로 안 감)',
      [
        ['시트 수치: AC +1 (방패)', '수치 AC+1 방패'],
        ['시트 수치: 이동 +1', '수치 이동+1'],
        ['시트 수치: 우선권 +2', '수치 우선권+2'],
        ['요소 얻기 (파워 · 숙련 id)', '얻기 ID_'],
        ['변형 무기 (파이터 · 재주에서 가장 유리한 무기 형태)', '변형무기']
      ]
    ]
  ];
  /* 「+ 자주 쓰는 줄 넣기」 고르는 칸. attr = 그 칸에 다는 속성 글(data-… ="…"), groups = 보일 묶음 번호(없으면 전부) */
  function tplSelect(attr, groups) {
    var esc = root.D4EUtil.esc;
    return (
      '<select class="pase-tpl" ' +
      attr +
      '><option value="">+ 자주 쓰는 줄 넣기…</option>' +
      TPL.filter(function (g, i) {
        return !groups || groups.indexOf(i) >= 0;
      })
        .map(function (grp) {
          return (
            '<optgroup label="' +
            esc(grp[0]) +
            '">' +
            grp[1]
              .map(function (x) {
                return '<option value="' + esc(x[1]) + '">' + esc(x[0]) + '  —  ' + esc(x[1]) + '</option>';
              })
              .join('') +
            '</optgroup>'
          );
        })
        .join('') +
      '</select>'
    );
  }
  root.D4EFxKo = {
    lines: lines,
    allyLine: allyLine,
    passive: passive,
    power: power,
    hasKo: hasKo,
    dur: durOf,
    expr: exprOf,
    templates: TPL,
    tplSelect: tplSelect
  };
})(typeof window !== 'undefined' ? window : globalThis);
