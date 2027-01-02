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
    [/(?:자신의|내|당신의) 다음 (?:차례|턴)(?:이|가)?\s*(?:시작)/, '내다음턴시작'],
    [/(?:자신의|내|당신의) 다음 (?:차례|턴)(?:이|가)?\s*(?:종료|끝)/, '내다음턴끝'],
    [/(?:(?:대상|적|그)의|자기) 다음 (?:차례|턴)(?:이|가)?\s*(?:시작)/, '대상다음턴시작'],
    [/(?:(?:대상|적|그)의|자기) 다음 (?:차례|턴)(?:이|가)?\s*(?:종료|끝)/, '대상다음턴끝'],
    [/이번 (?:차례|턴)(?:이|가)?\s*(?:종료|끝)/, '내턴끝'],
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
  var TYPES = '화염|냉기|산성|번개|천둥|독|사령|광휘|정신|역장',
    /* 01-01: 「화염, 광휘」 · 「화염과 광휘」 처럼 여럿 적은 속성 */
    TYPE_LIST = '(?:' + TYPES + ')(?:\\s*(?:[,·/]|와|과|및)\\s*(?:' + TYPES + '))*';
  /* 12-29 망령 「험지 무시, 밀림 줄임, 지속 피해 내성 +5, 이동력 두 배는 글로만 있고 … 이런 패시브도 적용 있어야지 · 기존 파워의 강화나 변형도」
   * 늘 켜진 능력과 강화를 읽는 표. 표 한 줄 = [무리, 정규식, 줄 만들기(m, 문장)] — 패시브 칸 추천에만 쓴다(passive) */
  var ACT_KO = { '간략': '간략', '이동': '이동', '자유': '자유', '표준': '일반', '일반': '일반' };
  function resistLine(m, s, text) {
    var ty = new RegExp(TYPE_LIST).exec(m[0]);
    return [
      '저항 ' + m[1],
      ty && root.D4EFx.joinTypes(ty[0]),
      /무기\s*공격/.test(s) && '무기공격',
      /저항(?:과|에|은|이)[^.]*(?:중첩|겹(?:침|쳐|칩)|더해집)/.test(text) && !/중첩(?:되지|하지|\s*안)/.test(text) && '중첩'
    ]
      .filter(Boolean)
      .join(' ');
  }
  var ABILITIES = [
    [
      'terr',
      /([가-힣 ·,]*?)\s*험지(?:를|의\s*(?:영향|불이익)을)?\s*(?:모두\s*)?(?:무시|받지 않)/,
      function (m) {
        var t = (m[1].match(/순보|물|진흙|늪|덤불|얼음|눈|모래|수풀|돌무더기/g) || []).join('·');
        return '험지무시' + (t ? ' ' + t : '');
      }
    ],
    [
      'push',
      /(?:밀|당겨지|당기|끌|미끄러|옮겨지|강제\s*이동)[^.]*?(\d+)\s*칸\s*(?:만큼\s*)?(?:줄|덜|적게|감소)/,
      function (m) {
        return '밀림감소 ' + m[1];
      }
    ],
    [
      'bonus',
      /지속\s*피해[^.]*?내성(?:\s*굴림)?(?:에|은|이)?\s*\+\s*(\d+)/,
      function (m) {
        return '내성보너스 +' + m[1] + ' 지속피해';
      }
    ],
    [
      'bonus',
      /(?:모든\s*)?내성\s*굴림에\s*\+\s*(\d+)/,
      function (m, s) {
        return /굴립|굴린|굴려/.test(s) ? '' : '내성보너스 +' + m[1];
      }
    ],
    ['res', new RegExp('(?:' + TYPE_LIST + '(?:\\s*피해)?(?:에)?\\s*)?저항\\s*(\\d+)(?:\\s*\\([^)]*\\))?'), resistLine],
    [
      'regen',
      /재생\s*(\d+)/,
      function (m) {
        return '재생 ' + m[1];
      }
    ],
    [
      'imm',
      /(넘어짐|감속|고정|멍함|기절|실명|약화|구속)[^.]*?(?:면역|걸리지 않|되지 않)/,
      function (m) {
        return '면역 ' + m[1];
      }
    ],
    [
      'boost',
      /(근접|원거리|근거리|범위)?(?:\([^)]*\))?\s*(?:공격|파워)(?:이|가)?\s*(?:명중한|명중하면|맞힌|맞히면)[^.]*?[.]?\s*(?:대상을\s*)?(\d+)(?:\((\d+)\))?\s*칸\s*(?:밀|당기|당깁|끌)/,
      function (m) {
        var how = /당|끌/.test(m[0].slice(-2)) ? '당기기 ' : '밀기 ',
          far = { '근접': '원거리', '원거리': '근접' }[m[1]];
        return ['상시: 강화 ' + (m[1] || '모든') + ' | 명중: ' + how + m[2]].concat(
          m[3] && far ? ['상시: 강화 ' + far + ' | 명중: ' + how + m[3]] : []
        );
      }
    ],
    [
      'boost',
      /비약[^.]*?(간략|이동|표준)['’」]?\s*행동[^.]*?(자유|간략)['’」]?\s*행동/,
      function (m) {
        return '상시: 강화 분류:비약+' + ACT_KO[m[1]] + ' | 행동 ' + m[2];
      }
    ]
  ];
  /* 늘 켜진 능력 글 → 「상시: …」 줄들. 쓸 때가 있는 글(까지 · 때 · 동안)은 상시가 아니다 */
  function abilities(text) {
    var out = [],
      done = {};
    ABILITIES.forEach(function (r) {
      (r[0] === 'boost' ? [text] : sentences(text)).forEach(function (s) {
        var m = !done[r[0]] && r[1].exec(s);
        if (!m || /반죽음[^.]*아군/.test(s) || (r[0] !== 'boost' && /까지|동안|(?:할|될|일|을|를|한) 때/.test(s))) return;
        var l = [].concat(r[2](m, s, text)).filter(Boolean);
        if (!l.length) return;
        done[r[0]] = 1;
        out = out.concat(
          l.map(function (x) {
            return /^상시/.test(x) ? x : '상시: ' + x;
          })
        );
      });
    });
    return out;
  }
  /* 문장의 주어 → 효과를 받는 쪽. 「자신과 … 아군」은 자신 + 메모 줄(both) */
  var WHO_BOTH = /자신(?:과|및|,)\s*[^.]*아군|자신을 포함/,
    WHO_TARGET = /(?:^|[\s,])(?:인접한\s*|근처의\s*)?아군(?:\s*(?:하나|한 명|1명))?(?:은|는|이|가|에게|의)|^(?:대상|목표)(?:은|는|이|가|에게)/;
  function whoOf(s) {
    if (WHO_BOTH.test(s)) return 'both';
    return WHO_TARGET.test(s.trim()) ? ' 대상' : ' 자신';
  }
  /* 지속이 있어야 하는 효과: 지속이 적혀 있거나(loose 면 없어도) */
  /* 「반죽음인 상대에게 …」 같은 조건(js/fx_cond.js). 세션 노트가 그 파일 없이 부르면 전처럼 조건 없이 */
  function condOf(s, defense) {
    return root.D4EFxCond ? root.D4EFxCond.timed(s, defense) : '';
  }
  function lasting(s, opt) {
    return !!durOf(s) || !!opt.loose;
  }
  /* 「내 다음 차례가 끝날 때까지」 의 「때」 는 조건이 아니다 */
  var UNTIL = /(?:차례|턴|조우)(?:가|이)?\s*(?:끝날|시작될|시작할)\s*때까지/;
  /* 어떤 상대나 어떤 파워에만 드는 보정은 모든 굴림에 더하면 안 되니 추천하지 않는다 */
  var NARROW = new RegExp(
    '(?:적|크리처|대상|공격자)(?:에 대한|에게 하는|를 상대로)|파워의 (?:공격|피해)|파워와 |돌격|(?:무기|기본|비전|원시|신성|무예|' +
      TYPE_LIST +
      ') (?:피해|공격) 굴림'
  );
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
    /* 임시 HP — 「2 + 레벨의 절반만큼 임시 HP」 */
    [
      'thp',
      /((?:\d+d\d+|\d+|(?:내 |자신의 )?(?:레벨의 절반|레벨|(?:근력|건강|민첩|지능|지혜|매력) 수정치))(?:\s*\+\s*(?:\d+|(?:내 |자신의 )?(?:레벨의 절반|레벨|(?:근력|건강|민첩|지능|지혜|매력) 수정치)))*)만큼(?:의)? 임시 HP/,
      function (m, s, who) {
        var e = exprOf(m[1].replace(/내 |자신의 /g, ''));
        return e ? '임시HP ' + e + who : '';
      }
    ],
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
      /지속\s*피해(?:에 대한|에 대해|라면|면|를 끝내는)[^.]*?내성 굴림(?:에|은)?[^.]*?\+(\d+)|내성 굴림[^.]*?지속\s*피해[^.]*?\+(\d+)/,
      function (m) {
        return '내성굴림 지속피해+' + (m[1] || m[2]);
      }
    ],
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
      /이동력(?:의)?\s*(두|세|2|3)\s*배(?:만큼|로|까지)?/,
      function (m) {
        return '이동 ' + ({ '두': 2, '세': 3 }[m[1]] || m[1]) + '배';
      }
    ],
    [
      'move',
      /이동력\s*\+\s*(\d+)\s*(?:칸)?(?:만큼|까지)\s*(?:이동|움직)/,
      function (m) {
        return '이동 이동력+' + m[1];
      }
    ],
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
    /* 글 효과: 은신 · 비실체 · 은폐 · 엄폐 — 지속은 적힌 대로. 01-01 망령 「투명화 상태 아이콘 업어?」: 투명은 맵툴 상태라 「상태 투명」 으로 걸어 아이콘이 뜨게 */
    [
      'self',
      /(투명화|투명|은신|비행|비실체|(?:완전 )?[은엄]폐)\s*(?:상태가 됩니다|상태가 된다|상태로|합니다|해집니다|를 얻습니다|을 얻습니다)/,
      function (m, s, who) {
        return (/^투명/.test(m[1]) ? '상태 투명' : '기타 ' + m[1]) + who + tail(s);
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
    /* 방어 보정. 「공격 하나에 대하여 AC와 반사에 +4」처럼 그 공격에만 드는 것은 막기 줄(맵툴이 방금 맞은 공격을 다시 견준다) */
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
        if (/공격 하나에 (?:대하여|대해)|(?:그|해당|이) 공격에/.test(s)) return '막기 ' + ks.join(',');
        return lasting(s, opt) ? '보정 ' + ks.join(',') + condOf(s, true) + who + tail(s) : '';
      }
    ],
    [
      'atk',
      /(명중|공격 굴림|피해 굴림|피해)에\s*\+(\d+)/,
      function (m, s, who) {
        var cond = condOf(s),
          kind = (/(근접|원거리)(?: 무기)? (?:공격|피해)(?: 굴림)?에/.exec(s) || ['', ''])[1],
          all = [kind, cond.trim()].filter(Boolean).join('+');
        if (!durOf(s) || (!cond && (NARROW.test(s) || /때|경우|동안|대상|적에게/.test(s.replace(UNTIL, '').replace(/까지[^.]*$/, ''))))) return '';
        return '보정 ' + (/명중|공격/.test(m[1]) ? '명중' : '피해') + '+' + m[2] + (all && ' ' + all) + who + tail(s);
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
      new RegExp(
        '(모든 피해|' + TYPE_LIST + ')(?:\\s*피해)?에\\s*(?:대한\\s*|대해\\s*)?취약\\s*(\\d+)|취약\\s*(\\d+)\\s*\\(?(모든 피해|' + TYPE_LIST + ')?'
      ),
      function (m, s) {
        var ty = root.D4EFx.joinTypes(m[1] || m[4] || '');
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
      /전투\s*우위/,
      function (m, s) {
        var line = root.D4EFx ? root.D4EFx.advantageKo(s) : '';
        return line && line + (/이공격$/.test(line) ? '' : tail(s));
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
      if (got && w === 'both' && !/^전투우위 얻기 아군모두/.test(out[out.length - 1]))
        out.push('메모 아군에게도 같은 효과 — 대상을 골라 한 번 더 걸어 주세요');
    });
    return out;
  }
  /* 「내성 굴림을 굴립니다. 지속 피해를 끝내려는 굴림이면 +5」: 두 문장에 걸친 보너스를 내성 굴림 줄에 얹는다 */
  var SAVE_ONGOING = /지속\s*피해[^.]*굴림이면\s*\+(\d+)/;
  function saveOngoing(text) {
    return function (l) {
      return l === '내성굴림' ? '내성굴림 지속피해+' + SAVE_ONGOING.exec(text)[1] : l;
    };
  }
  /* 글 전체를 봐야 읽히는 것: 조우에 몇 번 쓰는지 · 다음 비약을 아군 모두에게 */
  function wholeLines(text) {
    var t = String(text || ''),
      twice = /조우\s*(?:중|동안|마다|당)?(?:에)?\s*(두|세|2|3)\s*번(?:까지)?/.exec(t),
      all = /비약[^.]*폭발\s*(\d+)[^.]*모든 아군/.exec(t);
    return [twice && '횟수 ' + ({ '두': 2, '세': 3 }[twice[1]] || twice[1]), all && '강화 분류:비약 | 아군모두 ' + all[1] + '칸'].filter(Boolean);
  }
  /* 효과 글 → 구문 줄들(파워 단추 · 발동 단추). 문법에 안 맞는 줄은 버린다 */
  function lines(full, opt) {
    opt = opt || {};
    if (root.D4EFxBlood && /반죽음/.test(full || '')) {
      var blood = root.D4EFxBlood.power(full, function (t) {
        return readLines(t, opt);
      });
      return uniq(readLines(blood.rest, opt).concat(blood.lines));
    }
    return readLines(full, opt);
  }
  function readLines(full, opt) {
    var M = root.D4EMonFx,
      Z = root.D4EFxZone,
      text = Z ? Z.strip(full) : full /* 세션 노트가 fx_zone.js 없이 이 파일만 부를 때 */,
      out = uniq(tableLines(text, opt).concat(M ? M.suggestKo(String(text || ''), '') : [], wholeLines(text), Z ? Z.read(full, opt.name) : ''));
    if (SAVE_ONGOING.test(text)) out = out.map(saveOngoing(text));
    /* 표가 「밀기 2」 + 메모를 냈는데 몬스터 추천기가 같은 밀기를 다른 칸 수로 또 내면 표 쪽만 */
    return out.filter(function (l, i) {
      var k = l.split(' ')[0];
      return (
        !root.D4EFx ||
        (!root.D4EFx.parse(l, false).errs.length &&
          !(
            /^(밀기|당기기|미끄러뜨리기|상태|지속피해|전투우위)$/.test(k) &&
            out.slice(0, i).some(function (x) {
              return x.split(' ')[0] === k && (!/^(상태|전투우위)$/.test(k) || x.split(' ')[1] === l.split(' ')[1]);
            })
          ))
      );
    });
  }
  /* 「조우 / …」 · 「일일 / …」처럼 쓸 때가 붙은 문장은 상시 칸 추천에서 뺀다(단추로 쓰는 효과라 상시로 걸면 안 됨) */
  var USE_HEAD = /^\s*(?:조우|일일|무제한|At-Will|Encounter|Daily)\s*\//i;
  /* 늘 켜진 효과 글 → 패시브 칸 줄들: 발동 단추 줄 + 조건 붙은 상시 보정(「반죽은 적에게 피해 +4」). 조건 없는 상시 보정은 수치 칸이 맡는다 */
  /* 「우선권을 굴릴 때 …」 · 「반죽음이 될 때 …」 는 맵툴이 그때 저절로 걸어 주는 줄로 */
  var ENEMY_BLOODIED =
    /(?:적|크리처|대상)을 반죽음(?: 상태)?(?:로|으로) 만들(?:면| 때)|공격으로 (?:적|크리처|대상)[이가] 반죽음(?: 상태)?[이가] (?:되면|될 때)/;
  function timeOf(s) {
    if (/우선권을?\s*(?:굴릴|굴렸을) 때/.test(s)) return '우선권';
    if (ENEMY_BLOODIED.test(s)) return /아군/.test(s) ? '' : '적반죽음';
    return /(?:반죽음(?:\s*상태)?[이가]\s*(?:될|되었을|된)|반죽었을)\s*때|처음(?:으로)?\s*반죽음(?:\s*상태)?[이가]\s*되면/.test(s) ? '반죽음' : '';
  }
  function timedLines(s, when, opt) {
    return lines(s, opt)
      .filter(function (l) {
        return (
          / 자신/.test(l) || (when === '적반죽음' && /그 (?:적|크리처|대상)/.test(s) && /^(?:상태|지속피해|넘어뜨리기|밀기|전투우위 나에게)/.test(l))
        );
      })
      .map(function (l) {
        return when + ': ' + l;
      });
  }
  function passive(text, opt) {
    var M = root.D4EMonFx,
      timed = [],
      t = sentences(text)
        .filter(function (s) {
          var when = timeOf(s);
          if (when) timed = timed.concat(timedLines(s, when, opt));
          return !when && !USE_HEAD.test(s);
        })
        .join(' '),
      always = abilities(t).concat(root.D4EFxBlood ? root.D4EFxBlood.always(t) : []),
      traits = (M ? M.suggestTrait({ t: t }) : []).filter(function (l) {
        return /\+\d+\s+\S/.test(l);
      });
    /* 강화 · 상시로 읽은 글은 같은 밀기 · 저항 · 내성 굴림을 단추 줄로 또 내지 않는다 */
    return uniq(
      lines(t, opt)
        .filter(function (l) {
          /* 「이 공격」 은 패시브 단추에는 없다 */
          if (/이공격/.test(l)) return false;
          if (traits.indexOf('상시: ' + l.replace(/ 자신$/, '')) >= 0) return false;
          return !always.length || !/^(밀기|당기기|넘어뜨리기|메모 괄호|기타 저항|내성굴림)/.test(l);
        })
        .concat(always, timed, traits)
    );
  }
  /* 12-29 망령 「구문 추천기 단추도 있어야 되고 … 위에 몬스터 기믹도」: 사냥 칸의 글 → 구문 줄들.
   * place = 'on' 성한 동안 · 'off' 깨진 뒤 · 'card' 반응 카드 · 'rage' 분노. 「꼬리 휩쓸기가 3칸 밀친다」 처럼 부위 글은 이어 둔 파워의 강화로 읽는다 */
  var HUNT_BOOST = [
    [
      /폭발\s*(\d+)/,
      function (m) {
        return '거리 근거리 폭발 ' + m[1];
      }
    ],
    [
      /분사\s*(\d+)/,
      function (m) {
        return '거리 근거리 분사 ' + m[1];
      }
    ],
    [
      /(\d+)\s*칸\s*(?:을\s*)?(?:밀|튕)/,
      function (m) {
        return '명중: 밀기 ' + m[1];
      }
    ],
    [
      /(\d+)\s*칸\s*(?:을\s*)?(?:당기|당긴|끌)/,
      function (m) {
        return '명중: 당기기 ' + m[1];
      }
    ],
    [
      /넘어뜨|넘어진다|넘어짐/,
      function () {
        return '명중: 넘어뜨리기';
      }
    ],
    [
      /지속\s*피해\s*(\d+)/,
      function (m, s) {
        var ty = new RegExp(TYPE_LIST).exec(s);
        return '명중: 지속피해 ' + m[1] + (ty ? ' ' + root.D4EFx.joinTypes(ty[0]) : '');
      }
    ]
  ];
  var HUNT_MODS = [
    [/모든\s*(?:방어|디펜스)(?:에|가)?\s*([+\-−])\s*(\d+)/, '모든방어'],
    [/\bAC(?:에|가)?\s*([+\-−])\s*(\d+)/, 'AC'],
    [/명중(?:\s*굴림)?(?:에|이)?\s*([+\-−])\s*(\d+)/, '명중'],
    [/(?:^|[^는를])\s*피해(?:\s*굴림)?(?:에|가)?\s*([+\-−])\s*(\d+)/, '피해']
  ];
  function hunt(text, place) {
    var t = String(text || ''),
      part = place === 'on' || place === 'off',
      not = /지\s*(?:못|않)|없(?:다|음)/.test(t),
      boost =
        part && !not
          ? HUNT_BOOST.map(function (r) {
              var m = r[0].exec(t);
              return m && r[1](m, t);
            }).filter(Boolean)
          : [],
      mods = HUNT_MODS.map(function (r) {
        var m = r[0].exec(t);
        return m && part && !/받는\s*피해/.test(t) ? r[1] + (m[1] === '+' ? '+' : '-') + m[2] : '';
      }).filter(Boolean),
      out = abilities(t).filter(function (l) {
        return !/^상시: 강화/.test(l);
      }),
      speed = /이동력?\s*([+\-−])\s*(\d+)/.exec(t);
    if (mods.length) out.push('상시: 보정 ' + mods.join(',') + condOf(t, /방어|AC/.test(mods[0])));
    if (boost.length) out.push('상시: 강화 | ' + boost.join(' | '));
    if (part && speed) out.push('상시: 이동력 ' + (speed[1] === '+' ? '+' : '-') + speed[2]);
    if (/전투\s*우위를\s*(?:내준|내주|허용)/.test(t) && place !== 'on') out.push('상태 전투불리 자신 조우');
    if (!part) out = out.concat(lines(t));
    return uniq(out);
  }
  /* 한글로 적은 파워(홈브류): 명중 · 빗나감 · 효과 칸마다 읽어 때를 붙인다 */
  function power(sp, isAtk, name) {
    sp = sp || {};
    var pre = function (list, when, base) {
        return list.map(function (l) {
          return /^([^ ]+: |영역 )/.test(l) || when === base ? l : when + ': ' + l;
        });
      },
      base = isAtk ? '명중' : '효과',
      out = [];
    if (isAtk) {
      out = root.D4EFxBlood ? root.D4EFxBlood.attack(sp['Attack']) : [];
      out = out.concat(pre(lines(sp['Hit'], { name: name }), '명중', base));
      if (/절반|반감/.test(String(sp['Miss'] || ''))) out.push('빗나감: 반감');
      out = out.concat(pre(lines(String(sp['Miss'] || '').replace(/[^.,]*(?:절반|반감)[^.,]*[.,]?/, '')), '빗나감', base));
    }
    return uniq(out.concat(pre(lines(sp['Effect'], { name: name }), '효과', base)));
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
        ['반죽음인 상대가 칠 때 모든 방어 +1 (다음 턴 끝)', '보정 모든방어+1 상대혈흔 자신'],
        ['반죽음인 상대에게 명중 +2 (다음 턴 끝)', '보정 명중+2 상대혈흔 자신'],
        ['기회 공격을 받을 때 AC +4 (다음 턴 끝)', '보정 AC+4 기회공격 자신'],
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
        ['조우에 두 번 쓰는 파워', '횟수 2'],
        ['이동력 두 배 이동', '이동 2배'],
        ['맞은 공격 하나에 AC · 반사 +4', '막기 AC+4,반사+4'],
        ['지속 피해 내성 굴림 +5', '내성굴림 지속피해+5'],
        ['저항 5 (다음 턴 끝)', '기타 저항 5 자신'],
        ['투명화 (다음 턴 끝)', '상태 투명 자신 내다음턴끝'],
        ['내 다음 공격 한 번 전투 우위', '전투우위 얻기 한번'],
        ['나와 아군 모두 전투 우위 얻기', '전투우위 얻기 아군모두'],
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
        ['나에게 전투 우위 (다음 턴 끝)', '전투우위 나에게'],
        ['아군 모두에게 전투 우위 (다음 턴 끝)', '전투우위 아군에게'],
        ['누구에게나 전투 우위 (다음 턴 끝)', '전투우위 모두에게'],
        ['넘어뜨리기', '넘어뜨리기'],
        ['밀기 1칸', '밀기 1'],
        ['당기기 2칸', '당기기 2'],
        ['지속 피해 5', '지속피해 5'],
        ['지속 화염 피해 5', '지속피해 5 화염'],
        ['대상이 반죽음이면 이 공격 피해 +1d6', '보정 피해+1d6 이공격 대상혈흔'],
        ['대상이 반죽음이면 멍함 (내성)', '상태 멍함 내성 대상혈흔'],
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
        ['대상 반죽음이면 전투 우위', '상시: 전투우위 대상혈흔'],
        ['대상 반죽음이면 피해 +2', '상시: 보정 피해+2 대상혈흔'],
        ['반죽음인 상대가 칠 때 모든 방어 +1', '상시: 보정 모든방어+1 상대혈흔'],
        ['반죽음인 상대에게 명중 +2', '상시: 보정 명중+2 상대혈흔'],
        ['기회 공격을 받을 때 AC +2', '상시: 보정 AC+2 기회공격'],
        ['대상 반죽음이면 피해 +1d6', '상시: 보정 피해+1d6 대상혈흔'],
        ['반죽음이 아닌 상대에게 명중 +1', '상시: 보정 명중+1 대상안혈흔'],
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
        ['처음 반죽음이 되면 피해 +5 (다음 턴 끝)', '반죽음: 보정 피해+5 자신'],
        ['내가 적을 반죽음으로 만들 때마다 임시 HP 5', '적반죽음: 임시HP 5'],
        ['내가 적을 반죽음으로 만들 때마다 명중 +2', '적반죽음: 보정 명중+2 자신'],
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
  /* 12-29: 늘 켜진 능력(5) · 기존 파워에 얹기(6) — 아르마 · 시트 패시브 · 몬스터의 사냥 칸이 같이 쓴다 */
  TPL.push(
    [
      '늘 켜진 능력',
      [
        ['험지 무시 (모두)', '상시: 험지무시'],
        ['험지 무시 (물 · 진흙 · 늪)', '상시: 험지무시 물·진흙·늪'],
        ['밀림 · 당김 2칸 줄임', '상시: 밀림감소 2'],
        ['지속 피해 내성 굴림 +5', '상시: 내성보너스 +5 지속피해'],
        ['모든 내성 굴림 +2', '상시: 내성보너스 +2'],
        ['저항 2 (무기 공격)', '상시: 저항 2 무기공격'],
        ['화염 저항 5', '상시: 저항 5 화염'],
        ['취약 5 냉기', '상시: 취약 5 냉기'],
        ['재생 5', '상시: 재생 5'],
        ['반죽음인 동안 재생 5', '상시: 재생 5 자신혈흔'],
        ['반죽음인 동안 저항 5', '상시: 저항 5 자신혈흔'],
        ['반죽음인 동안 이동력 +1', '상시: 이동력 +1 자신혈흔'],
        ['AC +2', '상시: 보정 AC+2'],
        ['이동력 +1', '상시: 이동력 +1'],
        ['넘어짐 면역', '상시: 면역 넘어짐']
      ]
    ],
    [
      '기존 파워에 얹기 (강화 · 변형)',
      [
        ['근접 공격이 명중하면 2칸 밀기', '상시: 강화 근접 | 명중: 밀기 2'],
        ['근접 공격 거리 2로', '상시: 강화 근접 | 거리 근접 2'],
        ['상시 파워 피해 +3', '상시: 강화 상시 | 피해+3'],
        ['상시 파워 피해 주사위 +1', '상시: 강화 상시 | 주사위+1'],
        ['조우 파워를 한 번 더', '상시: 강화 조우 | 횟수+1'],
        ['모든 공격을 화염 피해로', '상시: 강화 모든 | 속성 화염'],
        ['간략 비약을 자유 행동으로', '상시: 강화 분류:비약+간략 | 행동 자유'],
        ['다음 비약은 2칸 안 아군 모두에게도', '강화 분류:비약 | 아군모두 2칸'],
        ['다음 근접 공격 피해 +5 (한 번)', '강화 근접 | 피해+5']
      ]
    ],
    [
      '영역 전개 (맵에 판이 남음)',
      [
        ['들어오거나 안에서 턴을 시작하면 화염 피해 5', '영역 불바다 | 진입·시작: 피해 5 화염'],
        ['적만, 안에서 턴을 마치면 피해 (조우 끝까지)', '영역 가시밭 조우 | 적 | 험지 | 끝: 피해 5'],
        ['아군만, 안에 있으면 AC +2 (간략 행동으로 유지)', '영역 성역 | 아군 | 유지 간략 | 안: 보정 AC+2'],
        ['안에 있는 적은 명중 -2 (나를 따라 움직임)', '영역 위압 | 적 | 따라감 | 안: 보정 명중-2'],
        ['안에 있으면 실명 (쓴 사람은 빼고)', '영역 어둠 | 나빼고 | 안: 상태 실명'],
        ['험지만 남기기', '영역 진창 | 험지 진흙'],
        ['대상 발밑에 예고했다가 터짐', '영역 낙석 내다음턴시작 | 폭발 1 | 적 | 대상 발밑 | 걷힐 때: 피해 15']
      ]
    ],
    /* 12-30 망령 「오브젝트를 배치하던가, 미니언 같은 적을 전투에 부르기 · 미니언 소환은 그 외에도 쓸 곳이 많을듯」 */
    [
      '불러내기 (토큰이 나옴)',
      [
        ['미니언 셋', '소환 졸개 3 | 미니언 | 거리 5 | 공격 할퀴기 +10 vs AC 피해 6'],
        ['내가 부리는 소환수', '소환 늑대 | 소환수 | 이동력 6 | 거리 5 | 공격 물기 지혜 vs 반사 피해 1d8+지혜 → 상태 감속'],
        ['있는 동안 나를 지키는 기둥', '오브젝트 힘의 기둥 2 | HP 30 | 거리 5 | 있는 동안: 저항 5'],
        ['부서지면 터지는 물건', '오브젝트 화약통 | HP 5 | 거리 5 | 부서지면 2칸: 피해 10 화염']
      ]
    ]
  );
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
    hunt: hunt,
    power: power,
    hasKo: hasKo,
    dur: durOf,
    expr: exprOf,
    templates: TPL,
    tplSelect: tplSelect
  };
})(typeof window !== 'undefined' ? window : globalThis);
