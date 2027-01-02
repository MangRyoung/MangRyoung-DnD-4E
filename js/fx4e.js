/* 4판 자동화 구문 (2026-11-24 1단계: 파워의 명중 · 빗나감 · 효과 줄)
 * 한 줄 = 효과 하나.  [때:] 동작 인자 [대상] [지속]
 *   상시: 보정 명중+1 전투우위  — 패시브 칸에 적으면 늘 켜져 있다가 조건(근접 원거리 전투우위 대상혈흔 대상만피 대상넘어짐 …)이 맞을 때만 굴림에 더해진다
 *   때   : 명중 | 빗나감 | 효과 | 치명타   (안 적으면 공격 파워는 명중, 아니면 효과). 시트의 패시브 칸에 명중 · 빗나감 · 치명타를 적으면 모든 무기 공격에 얹힌다
 *   동작 : 상태 멍함,감속 | 지속피해 5 화염 | 반감 | 임시HP 식 | 회복 식 · 회복 서지+식(원기 1 소모) · 회복 서지값+식(소모 없이 서지 값만)
 *          기타 글 (걸어 두고 지속이 끝나면 풀리는 글 효과: 저항 · 보정 등)
 *          보정 명중+2,피해+4 (굴림에 실제로 더해짐. AC 인내 반사 의지 모든방어 · 내명중 내피해 = 이 대상에게 내가 칠 때)
 *          내성굴림 [+N] [감속,고정] (바로 내성 굴림을 한 번 굴려, 성공하면 내성으로 끝나는 효과 하나를 푼다. 상태를 적으면 그것만. 기본 자신)
 *          피해전환 (원기 1 소모 · 반죽음이 될 만큼 피해를 받고, 그 피해 + 서지값만큼 임시 HP)
 *          아군사용 간략 5칸 (이 파워를 아군에게도 쓸 수 있다 — 누르면 나 · 아군을 묻고, 아군이면 이 행동 · 거리로)
 *          밀기 N | 당기기 N | 미끄러뜨리기 N | 순간이동 N | 시프트 N | 넘어뜨리기 | 메모 글
 *          이동 2배 | 이동 이동력+2 (맵툴이 그 토큰의 이동력 · 감속 · 고정을 보고 몇 칸인지 셈한다)
 *          막기 AC+4,반사+4 (방금 나를 맞힌 공격 하나를 다시 견줘, 빗나감이 되면 피해 · 효과를 되돌린다)
 *          전투우위 나에게 | 아군에게 | 모두에게 (대상이 누구에게 전투 우위를 주는지) · 얻기 [아군모두] (내 공격이 전투 우위) · 이공격 — 뒤에 한번 을 적으면 공격 한 번에 풀린다
 *          횟수 2 (조우 · 일일 파워를 몇 번 쓰면 다 쓴 것으로 치는지)
 *   반죽음 조건(01-02) : 상태 멍함 내성 대상혈흔(맞은 대상이 반죽음이면) · 상시: 재생 5 자신혈흔 · 보정 피해+1d6 이공격 대상혈흔(이 공격만) · 대상안혈흔 · 자신안혈흔 = 반죽음이 아니면
 *     적반죽음: 임시HP 5 자신 — 내 공격으로 적이 반죽음이 될 때마다(반죽음: 은 내가 처음 반죽음이 될 때)
 *   상시: 보정 모든방어+1 상대혈흔  — 방어 보정의 조건은 나를 치는 쪽을 본다(반죽음인 상대가 나를 칠 때). 상대혈흔 = 대상혈흔, 기회공격 · 근접 · 원거리 … 도 같다
 *   늘 켜진 능력(상시: 는 안 적어도 된다) : 험지무시 [물·늪] | 밀림감소 2 | 내성보너스 +5 [지속피해 | 감속,고정] | 저항 2 [화염] [무기공격] [중첩] | 취약 5 [화염] | 재생 5 | 이동력 +2 | 면역 넘어짐,감속
 *   강화 고를것 | 바꿀 것 | 바꿀 것 …  — 이미 있는 파워를 세게 하거나 바꾼다. 상시: 를 붙이면 늘, 안 붙이면 다음에 쓰는 그런 파워 하나만
 *     고를 것 : 모든 | 근접 원거리 근거리 범위 상시 조우 일일 간략 … (+ 로 묶음) | 분류:비약 | 파워 이름
 *     바꿀 것 : 명중+1,피해+3 | 주사위+1 | 행동 자유 | 거리 근접 2 | 횟수+1 | 속성 화염 | 아군모두 2칸 | 덧붙일 구문 한 줄(명중: 밀기 2)
 *   피해 5+지혜 화염  — 굴림 없이 바로 피해(속성 저항 · 취약은 맵툴이 셈한다)
 *   영역 이름 [지속] | 폭발 2 | 적 | 험지 물 | 유지 간략 | 따라감 | 색 빨강 | 진입·시작: 피해 5 화염 | 끝: 상태 감속 | 안: 보정 AC+2
 *     맵에 판이 남는 파워. 크기를 안 적으면 파워의 거리(근거리 폭발 N · 범위 폭발 N · 분사 N · 벽 N)를 쓴다. 적 · 아군 · 나빼고 를 안 적으면 모두에게
 *     진입 · 시작 · 끝 = 들어올 때 · 안에서 턴을 시작할 때 · 마칠 때(· 로 묶으면 한 턴에 한 번), 안 = 안에 있는 동안만 드는 상태 · 보정 · 저항 …
 *     따라감 = 쓴 사람이 움직이면 판도 같이 · 대상 발밑 = 대상마다 그 자리에(크기를 꼭 적는다) · 걷힐 때: 피해 15 = 예고해 두었다가 사라지는 순간 안에 있는 토큰에게
 *   소환 이름 3 | 미니언 | HP 1 | 방어 AC 18,인내 16 | 크기 2 | 이동력 6 | 공격 할퀴기 +12 vs AC 피해 7 화염 | 거리 3 | 대상 곁 | 있는 동안: 저항 5 | 쓰러지면 2칸: 피해 10
 *   오브젝트 이름 2 | HP 20 | 방어 AC 5 | 부서지면 2칸: 피해 10 화염 | 있는 동안: 저항 5
 *     맵에 토큰을 불러낸다. 같은 이름의 토큰(「소환 보관 · 이름」)이 어느 맵에든 있으면 그것을 베끼고, 없으면 적은 수치로 만든다
 *     공격의 명중을 +12 대신 능력(지혜)으로 적으면 부른 사람의 시트로 센다: 공격 물기 지혜 vs 반사 피해 1d8+지혜 (근접 3) → 당기기 2 → 상태 감속
 *     명령 이름: 글 = 굴림 없는 명령 단추 · 몸: 저항 5 화염 = 불러낸 것 자신의 늘 켜진 능력
 *     안 적은 자리는 쓴 사람 곁. 소환수 = PC 가 부리는 것(HP 는 내 반죽음 수치 · 방어는 나와 같고 방어 AC+2 처럼 더함 · 쓰러지면 원기 1), 명령 없으면: 글 = 명령을 못 받은 턴에 하는 일
 *   대상 : 대상(기본) | 자신
 *   지속 : 내성 | 내다음턴끝 | 내다음턴시작 | 대상다음턴끝 | 대상다음턴시작 | 내턴끝 | 조우
 *   식   : 숫자 · 주사위 · 능력 이름(근력 건강 민첩 지능 지혜 매력) · 레벨 · 반레벨 을 + - 로 이은 것
 * 글을 읽는 곳은 여기 한 곳. 내보낼 때 compile() 이 맵툴이 실행할 JSON 으로 풀어 준다. */
(function (root) {
  'use strict';
  var WHEN = { '명중': 'h', '빗나감': 'm', '효과': 'e', '치명타': 'c', '상시': 'p', '반죽음': 'b', '적반죽음': 'k', '우선권': 'i' },
    WHEN_KO = { h: '명중', m: '빗나감', e: '효과', c: '치명타', p: '상시', b: '반죽음', k: '적반죽음', i: '우선권' },
    /* 걸어 두면 그때 맵툴이 돌리는 줄의 때 → 토큰 속성 tr4e 의 tr(Lib:4E hp_apply · tr_kill · 우선권) */
    TRIGGER_KEY = { b: 'bl', k: 'kb', i: 'init' };
  function cko(c) {
    return /^has:/.test(c)
      ? '걸림:' + c.slice(4)
      : String(c)
          .split('+')
          .map(function (x) {
            return CND_KO[x];
          })
          .join('+');
  }
  function cl(c) {
    return /^has:/.test(c)
      ? '「' + c.slice(4) + '」 중'
      : String(c)
          .split('+')
          .map(function (x) {
            return CND_L[x];
          })
          .join(' + ');
  }
  /* 조건 낱말 하나 또는 + 로 묶은 것(모두 맞아야) → 'sb+tb+kl' */
  function cndOf(t) {
    var ps = String(t).split('+');
    if (
      !ps.every(function (x) {
        return CND[CND_ALIAS[x] || x];
      })
    )
      return '';
    return ps
      .map(function (x) {
        return CND[CND_ALIAS[x] || x];
      })
      .join('+');
  }
  /* 시트 수치 (홈브류 선택지 · 패시브): 수치 AC+1,반사+1 방패 */
  var STATK = {
      'AC': ['AC'],
      '인내': ['Fortitude Defense'],
      '반사': ['Reflex Defense'],
      '의지': ['Will Defense'],
      '모든방어': ['AC', 'Fortitude Defense', 'Reflex Defense', 'Will Defense'],
      '이동': ['Speed'],
      '이동력': ['Speed'],
      '속도': ['Speed'],
      '우선권': ['Initiative']
    },
    STATT = { '방패': 'Shield', '아이템': 'Item', '강화': 'Enhancement', '숙련': 'Proficiency', '종족': 'Racial', '재주': 'Feat', '힘': 'Power' };
  function parseStat(tk) {
    var ty = '';
    if (tk.length > 1 && STATT[tk[tk.length - 1]]) ty = STATT[tk.pop()];
    var out = [],
      bad = '';
    tk.join('')
      .split(/[,，]/)
      .filter(Boolean)
      .forEach(function (p) {
        var m = /^(.+?)([+\-]\d+)$/.exec(p);
        if (!m || !STATK[m[1]]) {
          bad = bad || p;
          return;
        }
        STATK[m[1]].forEach(function (st) {
          out.push({ stat: st, value: parseInt(m[2], 10), type: ty });
        });
      });
    return { list: out, bad: bad };
  }
  var CND = {
      '근접': 'm',
      '원거리': 'r',
      '전투우위': 'ca',
      '대상혈흔': 'tb',
      '대상넘어짐': 'tp',
      '돌격': 'chg',
      '기회공격': 'oa',
      '행동점수': 'apa',
      '자신혈흔': 'sb',
      '지난라운드처치': 'kl',
      '맹세대상': 'ot',
      '대상만피': 'tf',
      '대상안혈흔': 'ntb',
      '자신안혈흔': 'nsb'
    },
    CND_KO = {
      m: '근접',
      r: '원거리',
      ca: '전투우위',
      tb: '대상혈흔',
      tp: '대상넘어짐',
      chg: '돌격',
      oa: '기회공격',
      apa: '행동점수',
      sb: '자신혈흔',
      kl: '지난라운드처치',
      ot: '맹세대상',
      tf: '대상만피',
      ntb: '대상안혈흔',
      nsb: '자신안혈흔'
    },
    CND_L = {
      m: '근접',
      r: '원거리',
      ca: '전투 우위일 때',
      tb: '혈흔 대상에게',
      tp: '넘어진 대상에게',
      chg: '돌격일 때',
      oa: '기회 공격일 때',
      apa: '행동 점수로 얻은 행동일 때',
      sb: '내가 반죽음일 때',
      kl: '지난 라운드 처치',
      ot: '맹세 대상',
      tf: 'HP 가 가득 찬 대상에게',
      ntb: '반죽음이 아닌 대상에게',
      nsb: '내가 반죽음이 아닐 때'
    },
    /* 01-02 망령 「상대가 블러디드일 때 날 칠 때 … 모든 디펜스」: 늘 켜진 방어 보정의 조건은 나를 치는 쪽을 본다(맵툴 Lib:4E ps_vs) */
    CND_VS = {
      m: '근접 공격에 대해',
      r: '원거리 공격에 대해',
      tb: '반죽음 상태인 상대가 칠 때',
      tp: '넘어진 상대가 칠 때',
      chg: '돌격해 올 때',
      oa: '기회 공격에 대해',
      tf: 'HP 가 가득 찬 상대가 칠 때',
      ntb: '반죽음이 아닌 상대가 칠 때'
    },
    CND_ALIAS = {
      '상대혈흔': '대상혈흔',
      '상대반죽음': '대상혈흔',
      '대상반죽음': '대상혈흔',
      '자신반죽음': '자신혈흔',
      '상대넘어짐': '대상넘어짐',
      '상대만피': '대상만피',
      '상대안혈흔': '대상안혈흔',
      '대상안반죽음': '대상안혈흔',
      '자신안반죽음': '자신안혈흔'
    },
    /* 01-02 망령 「반죽음류(blooded) 들도 보고」: 보정이 아닌 줄(상태 · 재생 · 저항 …)에도 붙일 수 있는, HP 만 보면 아는 조건 */
    CND_HP = /^(?:tb|ntb|sb|nsb)$/;
  /* 맵툴 상태 이름 = Lib:4E fx_add 의 목록 */
  var ST = [
    ['실명', 'Blinded'],
    ['멍함', 'Dazed'],
    ['실청', 'Deafened'],
    ['지배됨', 'Dominated'],
    ['붙잡힘', 'Grabbed'],
    ['고정', 'Immobilized'],
    ['마크', 'Mark'],
    ['석화', 'PETRIFIED'],
    ['넘어짐', 'Prone'],
    ['구속', 'Restrained'],
    ['감속', 'Slowed'],
    ['기절', 'Stunned'],
    ['기습당함', 'Surprised'],
    ['무의식', 'Unconscious'],
    ['약화', 'Weakened'],
    ['전투불리', 'Disadvantage'],
    ['투명', 'Invisible']
  ];
  var ST_ALIAS = {
    '멍해짐': '멍함',
    '눈멈': '실명',
    '귀먹음': '실청',
    '지배': '지배됨',
    '잡힘': '붙잡힘',
    '이동불가': '고정',
    '표식': '마크',
    '엎어짐': '넘어짐',
    '속박': '구속',
    '둔화': '감속',
    '놀람': '기습당함',
    '기습': '기습당함',
    '전투 불리': '전투불리',
    '전투우위허용': '전투불리',
    '투명화': '투명'
  };
  var ST_KEY = {};
  ST.forEach(function (x) {
    ST_KEY[x[0]] = x[1];
  });
  var DUR = {
    '내성': ['save', '', 0],
    '내다음턴끝': ['eot', 'me', 0],
    '내다음턴시작': ['sot', 'me', 0],
    '대상다음턴끝': ['eot', 't', 0],
    '대상다음턴시작': ['sot', 't', 0],
    '내턴끝': ['eot', 'me', 1],
    '조우': ['enc', '', 0]
  };
  var DUR_ALIAS = { '내성끝': '내성', '조우끝': '조우', '다음턴끝': '내다음턴끝', '다음턴시작': '내다음턴시작' };
  var MOVE = { '밀기': 1, '당기기': 1, '미끄러뜨리기': 1, '순간이동': 1, '시프트': 1 };
  var AB = { '근력': 'str', '힘': 'str', '건강': 'con', '체질': 'con', '민첩': 'dex', '지능': 'int', '지혜': 'wis', '매력': 'cha' };
  var TO = { '대상': 't', '자신': 's', '나': 's' };
  /* 이름 붙은 상태 — `부여 이름` 이 기본 지속 · 칸 · 꼬리표를 여기서 읽는다 (2026-11-29).
   * PDEF = 지금 다루는 캐릭터의 「개인 상태」(시트에 붙어 있고 주인이 고친다 — 생명선 · 강타 · 모드 같은 것). usePersonal 로 갈아 끼운다.
   * SDEF = 룰 쪽에서 덧붙인 상태(데이터 탭 상태변화 DB 에서 GM 이 추가한 것). 개인 상태가 같은 이름이면 그쪽이 이긴다.
   * slot = 한 번에 하나 칸 · d = 기본 지속 · fl = 맵툴 엔진이 아는 동작(life 생명선 · smash 강타 · hammer 망치질 · sure 필중 · oath 맹세 표적 · quarry 사냥감 · curse 저주). 표식류의 기본값은 js/marks.js */
  var SDEF = {},
    PDEF = {};
  function sdef(n) {
    return PDEF[n] || SDEF[n] || {};
  }
  /* 보정: 맵툴 굴림에 실제로 더해지는 수치. 내명중 · 내피해 = 「이 대상에게 내가 칠 때」(대상에게 건다) */
  var MODK = {
    '명중': 'hit',
    '피해': 'dmg',
    'AC': 'AC',
    'ac': 'AC',
    '인내': 'Fort',
    '반사': 'Reflex',
    '의지': 'Will',
    '모든방어': 'all',
    '내명중': 'ahit',
    '내피해': 'admg'
  };
  var MODL = {
    hit: '명중',
    dmg: '피해',
    AC: 'AC',
    Fort: '인내',
    Reflex: '반사',
    Will: '의지',
    all: '모든 방어',
    ahit: '이 대상에게 내 명중',
    admg: '이 대상에게 내 피해'
  };
  /* 보정의 수. 피해는 주사위(피해+1d6)도, 능력 수정치(피해+매력)는 어디에나 — 내보낼 때 풀린다(modAdd) */
  function modValue(key, v) {
    if (/^[+\-]\d+$/.test(v)) return parseInt(v, 10);
    if (!isExpr(v) || (/\d+d\d+/.test(v) && (key !== 'dmg' || /^-|-\d+d/.test(v)))) return null;
    return v;
  }
  function parseMods(t) {
    var out = [],
      bad = '';
    String(t)
      .split(/[,，]/)
      .filter(Boolean)
      .forEach(function (x) {
        var m = /^([^+\-]+)([+\-].+)$/.exec(x),
          v = m && MODK[m[1]] ? modValue(MODK[m[1]], m[2]) : null;
        if (v == null) {
          bad = bad || x;
          return;
        }
        out.push([m[1] === 'ac' ? 'AC' : m[1], v]);
      });
    return bad ? { bad: bad } : { list: out };
  }

  function isExpr(s) {
    return /^[+\-]?(\d+d\d+|\d+|근력|힘|건강|체질|민첩|지능|지혜|매력|레벨|반레벨)([+\-](\d+d\d+|\d+|근력|힘|건강|체질|민첩|지능|지혜|매력|레벨|반레벨))*$/.test(
      s
    );
  }
  /* 식 → 맵툴이 굴릴 글(숫자 · 주사위만). ctx = { str,con,dex,int,wis,cha (수정치), lv } */
  function calc(expr, ctx) {
    ctx = ctx || {};
    var out = String(expr).replace(/근력|힘|건강|체질|민첩|지능|지혜|매력|반레벨|레벨/g, function (w) {
      var v = w === '레벨' ? ctx.lv || 1 : w === '반레벨' ? Math.floor((ctx.lv || 1) / 2) : ctx[AB[w]] || 0;
      return '(' + v + ')';
    });
    out = out
      .replace(/\+\(-(\d+)\)/g, '-$1')
      .replace(/-\(-(\d+)\)/g, '+$1')
      .replace(/\((\d+)\)/g, '$1')
      .replace(/^\(-(\d+)\)/, '-$1');
    if (!/d/i.test(out)) {
      try {
        var n = 0;
        out.replace(/[+\-]?\d+/g, function (t) {
          n += parseInt(t, 10);
          return t;
        });
        return String(n);
      } catch (e) {}
    }
    return out;
  }

  function stKey(n) {
    return ST_KEY[n];
  }
  /* 내성굴림 [+N] [상태,상태 | 지속피해] [지속피해+5] — 지속피해+5 는 지속 피해를 끝내려는 굴림에만 더하는 보너스 */
  function saveOp(op, tk, to) {
    op.k = 'sv';
    op.b = 0;
    op.to = to || 's';
    var ok = tk.every(function (x) {
      if (/^[+\-]\d+$/.test(x)) {
        op.b = parseInt(x, 10);
        return true;
      }
      var og = /^지속피해([+\-]\d+)?$/.exec(x);
      if (og) {
        if (og[1]) op.bo = parseInt(og[1], 10);
        else op.og = 1;
        return true;
      }
      op.s = x.split(',').map(function (n) {
        return ST_ALIAS[n] || n;
      });
      return op.s.every(stKey);
    });
    return ok ? op : null;
  }
  /* ---------- 12-29 망령 「험지 무시, 밀림 줄임, 지속 피해 내성 +5, 이동력 두 배는 글로만 있고 … 이런 패시브도 적용 있어야지」 ---------- */
  function nums(t) {
    return isExpr(t) && !/d/i.test(t) ? t : '';
  }
  function typeKo(t) {
    return TYPE_NAMES.indexOf(t) >= 0;
  }
  /* 01-01 망령 「공격시 피해 유형을 두 가지를 넣으면(화염, 광휘 피해 등) 피해 자동화가 안되는 오류」:
   * 속성을 여럿 적은 꼴(화염, 광휘 · 화염·광휘 · 화염/광휘 · 화염과 광휘 · 화염 및 광휘 · 화염 광휘)을 「화염,광휘」 하나로 모은다 */
  function joinTypes(t) {
    var one = '(?:' + TYPE_NAMES.join('|') + ')',
      gap = '(?:\\s*[,，·/]\\s*|\\s*(?:와|과|및)\\s*|\\s+)';
    return String(t).replace(new RegExp(one + '(?:' + gap + one + ')+(?![가-힣])', 'g'), function (list) {
      return list.match(new RegExp(one, 'g')).join(',');
    });
  }
  function typesKo(t) {
    return String(t).split(/[,，]/).every(typeKo);
  }
  function stateNames(t) {
    return String(t)
      .split(/[,，]/)
      .filter(Boolean)
      .map(function (n) {
        return ST_ALIAS[n] || n;
      });
  }
  /* 「저항 2 화염 무기공격 중첩」 → { v, ty, wp, stk } */
  function readResist(tk) {
    var out = { v: nums(tk.shift() || ''), ty: '', wp: 0, stk: 0 },
      ok = tk.every(function (x) {
        if (x === '무기공격') return (out.wp = 1);
        if (x === '중첩') return (out.stk = 1);
        out.ty = x;
        return typesKo(x);
      });
    return out.v && ok ? out : null;
  }
  function resistLabel(word) {
    return function (o) {
      return (o.ty ? o.ty.replace(/,/g, ' · ') + ' ' : '') + word + ' ' + o.v + (o.wp ? '(무기 공격)' : '') + (o.stk ? '(중첩)' : '');
    };
  }
  /* 「내성보너스 +5 지속피해」 → { v, og } · 「내성보너스 +2 감속,고정」 → { v, st } */
  function readSaveBonus(tk) {
    var out = { v: tk[0] && /^[+\-]\d+$/.test(tk[0]) ? tk[0] : '' };
    if (tk[1] === '지속피해') out.og = 1;
    else if (tk[1]) out.st = stateNames(tk[1]);
    return out.v && tk.length < 3 && (out.st || []).every(stKey) ? out : null;
  }
  function readNumber(tk) {
    var v = nums(tk.join('').replace(/칸$/, ''));
    return v ? { v: v } : null;
  }
  /* 늘 켜진 능력의 표: 구문 머리말 → 맵툴 열쇠(Lib:4E ps_* 와 짝) · 인자 읽기 · 보이는 글 · 틀렸을 때의 안내 */
  var PASSIVE = {
    '험지무시': {
      ps: 'terr',
      read: function (tk) {
        return { t: tk.join(' ') };
      },
      lab: function (o) {
        return '험지 무시' + (o.t ? '(' + o.t + ')' : '');
      }
    },
    '밀림감소': {
      ps: 'push',
      read: readNumber,
      lab: function (o) {
        return '밀림 · 당김 · 미끄러짐 −' + o.v + '칸';
      },
      bad: '밀림감소 뒤에는 줄일 칸 수가 와요 (밀림감소 2)'
    },
    '내성보너스': {
      ps: 'save',
      read: readSaveBonus,
      lab: function (o) {
        return (o.og ? '지속 피해 ' : o.st ? o.st.join(' · ') + ' ' : '') + '내성 굴림 ' + o.v;
      },
      bad: '내성보너스 뒤에는 +5 같은 수, 그다음 지속피해나 상태 이름이 와요'
    },
    '저항': { ps: 'res', read: readResist, lab: resistLabel('저항'), bad: '저항 뒤에는 수, 그다음 속성 · 무기공격 · 중첩이 와요 (저항 5 화염)' },
    '취약': { ps: 'vul', read: readResist, lab: resistLabel('취약'), bad: '취약 뒤에는 수, 그다음 속성이 와요 (취약 5 냉기)' },
    '재생': {
      ps: 'regen',
      read: readNumber,
      lab: function (o) {
        return '재생 ' + o.v;
      },
      bad: '재생 뒤에는 회복할 양이 와요 (재생 5)'
    },
    '이동력': {
      ps: 'mov',
      read: function (tk) {
        return /^[+\-]\d+$/.test(tk.join('')) ? { v: tk.join('') } : null;
      },
      lab: function (o) {
        return '이동력 ' + o.v;
      },
      bad: '이동력 뒤에는 +2 같은 수가 와요'
    },
    '면역': {
      ps: 'imm',
      read: function (tk) {
        var st = stateNames(tk.join(''));
        return st.length && st.every(stKey) ? { st: st } : null;
      },
      lab: function (o) {
        return o.st.join(' · ') + ' 면역';
      },
      bad: '면역 뒤에는 상태 이름이 와요 (면역 넘어짐,감속)'
    }
  };
  function passiveOp(head, tk, err) {
    var row = PASSIVE[head],
      c = cndOf(tk[tk.length - 1]),
      raw = (head + ' ' + tk.join(' ')).trim();
    if (/^n?sb$/.test(c)) tk = tk.slice(0, -1);
    else if (c) return err(head + ' 에 붙이는 조건은 자신혈흔 · 자신안혈흔 뿐이에요');
    var got = row.read(tk.slice());
    if (!got) return err(row.bad || head + ' 뒤를 못 읽었어요');
    return Object.assign({ w: 'p', k: 'ps', to: 's', head: head, raw: raw }, got, c ? { c: c } : {});
  }
  function passiveOut(o, ctx) {
    var row = PASSIVE[o.head],
      out = { w: 'p', k: 'ps', ps: row.ps, lab: row.lab(o.v && !/^[+\-]/.test(o.v) ? Object.assign({}, o, { v: calc(o.v, ctx) }) : o) };
    if (o.v) out.v = parseInt(calc(o.v, ctx), 10) || 0;
    if (o.ty) out.ty = o.ty;
    if (o.wp) out.wp = 1;
    if (o.stk) out.stk = 1;
    if (o.og) out.og = 1;
    if (o.t) out.t = o.t;
    if (o.st) out.o = o.st.map(stKey);
    /* 「반죽음인 동안 재생 5」: 줄의 c 는 굴림 보정의 조건이라 다른 열쇠(Lib:4E ps_all 이 주인의 HP 를 보고 걸러 낸다) */
    if (o.c) Object.assign(out, { cx: o.c, lab: cl(o.c) + ' ' + out.lab });
    return out;
  }

  /* ---------- 12-29 망령 「기존 파워의 강화나 변형도 있어야지」: 강화 고를것 | 바꿀 것 … ---------- */
  /* 고를 것: 낱말 → 맵툴 파워 줄(pw4e)에서 견줄 칸과 값(Lib:4E pw_mod 와 짝) */
  var SELECT = {
    '근접': { kd: 'm' },
    '원거리': { kd: 'r' },
    '근거리': { kd: 'c' },
    '범위': { kd: 'a' },
    '상시': { u: 0 },
    '조우': { u: 1 },
    '일일': { u: 2 },
    '일반': { act: '일반' },
    '이동': { act: '이동' },
    '간략': { act: '간략' },
    '공격': { atk: 1 }
  };
  function readSelect(t) {
    if (!t || /^모든(\s*(공격|파워))?$/.test(t)) return t && /파워/.test(t) ? {} : t ? { atk: 1 } : { me: 1 };
    var parts = t.split('+').map(function (x) {
        return x.trim();
      }),
      known = parts.every(function (x) {
        return SELECT[x] || /^분류[:：]./.test(x);
      });
    if (!known) return { n: t };
    return parts.reduce(function (sel, x) {
      return Object.assign(sel, SELECT[x] || { c: x.replace(/^분류[:：]\s*/, '') });
    }, {});
  }
  /* 바꿀 것의 표: [정규식, 맵툴 열쇠, 값 읽기(m)] */
  var CHANGE = [
    [
      /^주사위\s*([+\-]\d+)$/,
      'dice',
      function (m) {
        return parseInt(m[1], 10);
      }
    ],
    [
      /^횟수\s*\+\s*(\d+)$/,
      'use',
      function (m) {
        return +m[1];
      }
    ],
    [
      /^행동\s+(일반|이동|간략|자유|즉각 반응|즉각 개입|기회)(?:\s*행동)?$/,
      'act',
      function (m) {
        return m[1];
      }
    ],
    [
      /^거리\s+(.+)$/,
      'rng',
      function (m) {
        return m[1];
      }
    ],
    [
      /^아군모두\s*(\d+)\s*칸?$/,
      'all',
      function (m) {
        return +m[1];
      }
    ],
    [
      /^속성\s+(.+)$/,
      'ty',
      function (m) {
        var ty = joinTypes(m[1].trim());
        return typesKo(ty) ? ty : null;
      }
    ]
  ];
  function readChange(t, op) {
    var pm = parseMods(t.replace(/\s+/g, ''));
    if (
      !pm.bad &&
      pm.list.length &&
      pm.list.every(function (x) {
        return (x[0] === '명중' || x[0] === '피해') && typeof x[1] === 'number';
      })
    ) {
      pm.list.forEach(function (x) {
        op.ch[MODK[x[0]]] = x[1];
      });
      return '';
    }
    var row = CHANGE.filter(function (r) {
      return r[0].test(t);
    })[0];
    if (row) {
      var v = row[2](row[0].exec(t));
      if (v == null) return '모르는 속성: ' + t;
      op.ch[row[1]] = v;
      return '';
    }
    var line = parseLine(t, true);
    if (!line || line.err) return (line && line.err) || '빈 칸';
    if (line.w === 'p') return '강화 안에는 늘 켜진 능력을 못 넣어요: ' + t;
    op.add.push(line);
    return '';
  }
  function boostOp(text, w, err) {
    var parts = text.split('|').map(function (x) {
        return x.trim();
      }),
      op = {
        w: w === 'p' ? 'p' : 'e',
        k: 'pe',
        to: 's',
        sel: readSelect(parts[0]),
        selT: parts[0],
        ch: {},
        add: [],
        raw: '강화 ' + parts.join(' | ').trim()
      };
    if (parts.length < 2) return err('강화 뒤에 고를 파워 | 바꿀 것 을 적어요 (강화 근접 | 명중: 밀기 2)');
    for (var i = 1; i < parts.length; i++) {
      var bad = readChange(parts[i], op);
      if (bad) return err('강화 — ' + bad);
    }
    return op;
  }
  var CHANGE_KO = {
    hit: function (v) {
      return '명중 ' + sign(v);
    },
    dmg: function (v) {
      return '피해 ' + sign(v);
    },
    dice: function (v) {
      return '피해 주사위 ' + sign(v);
    },
    act: function (v) {
      return v + ' 행동으로';
    },
    rng: function (v) {
      return '거리 ' + v;
    },
    use: function (v) {
      return '횟수 +' + v;
    },
    ty: function (v) {
      return v + ' 피해';
    },
    all: function (v) {
      return '나와 ' + v + '칸 안 아군 모두에게';
    }
  };
  function sign(n) {
    return (n < 0 ? '' : '+') + n;
  }
  function boostLabel(o) {
    var ch = Object.keys(CHANGE_KO)
      .filter(function (k) {
        return o.ch[k] != null;
      })
      .map(function (k) {
        return CHANGE_KO[k](o.ch[k]);
      });
    return ch
      .concat(
        o.add.map(function (x) {
          return strOp(x, true);
        })
      )
      .join(' · ');
  }
  /* 맵툴 줄의 hit · dmg 는 늘 붙는 보정(pm_mods)이 읽으므로 강화의 명중 · 피해는 다른 열쇠로 */
  var BOOST_KEY = { hit: 'ph', dmg: 'pd' };
  function boostOut(o, ctx) {
    var out = { w: o.w, to: 's', k: o.w === 'p' ? 'ps' : 'pe', ps: 'pe', s: o.sel, lab: boostLabel(o) };
    Object.keys(o.ch).forEach(function (k) {
      out[BOOST_KEY[k] || k] = o.ch[k];
    });
    if (o.selT) out.sl = o.selT;
    if (o.add.length) out.fx = compile(o.add, ctx);
    return out;
  }

  /* ---------- 12-30 망령 「광역으로 영역전개 하는 파워라던가도」: 영역 이름 [지속] | 크기 | 누구 | 험지 | 유지 | 때: 구문 | 안: 능력 ---------- */
  var ZONE_SHAPE = { '폭발': 'burst', '분사': 'blast', '벽': 'wallh' },
    ZONE_SIDE = { '적': 1, '아군': 2, '모두': 3, '나빼고': 4 },
    ZONE_WHEN = { '진입': 'i', '시작': 's', '끝': 'e', '걷힐 때': 'x' },
    ZONE_COLOR = { '빨강': 'r', '파랑': 'b', '초록': 'g', '보라': 'p', '금색': 'y', '하늘': 'c', '회색': 'w' },
    ZONE_TINT = {
      '화염': 'r',
      '냉기': 'b',
      '번개': 'b',
      '천둥': 'b',
      '산성': 'g',
      '독': 'g',
      '사령': 'p',
      '정신': 'p',
      '광휘': 'y',
      '역장': 'c'
    };
  /* 바꿀 것의 표처럼: [정규식, 읽기(op, m) → 틀리면 까닭] */
  var ZONE_PART = [
    [
      /^(폭발|분사|벽)\s*(\d+)$/,
      function (op, m) {
        op.size = [m[1], +m[2]];
      }
    ],
    [
      /^(적|아군|모두|나빼고)$/,
      function (op, m) {
        op.who = m[1];
      }
    ],
    [
      /^험지(?:\s+(.+))?$/,
      function (op, m) {
        op.terr = m[1] || '험지';
      }
    ],
    [
      /^유지(?:\s+(간략|이동|일반|자유))?$/,
      function (op, m) {
        op.keep = m[1] || '간략';
      }
    ],
    [
      /^따라감$/,
      function (op) {
        op.fol = 1;
      }
    ],
    [
      /^색\s+(\S+)$/,
      function (op, m) {
        op.color = m[1];
        return ZONE_COLOR[m[1]] ? '' : '모르는 색: ' + m[1] + ' (' + Object.keys(ZONE_COLOR).join(' · ') + ')';
      }
    ],
    [/^안\s*[:：]\s*(.+)$/, zoneInside],
    /* 12-30 망령 「기믹으로 특정 지역이나 영역을 생성하던가」: 대상이 선 자리에 예고해 두었다가 걷힐 때 터지는 바닥 */
    [
      /^대상\s*발밑$/,
      function (op) {
        op.to = 't';
      }
    ],
    [/^((?:진입|시작|끝)(?:\s*[·,]\s*(?:진입|시작|끝))*|걷힐 때)\s*[:：]\s*(.+)$/, zoneEvent]
  ];
  function zoneInside(op, m) {
    var line = parseLine('상시: ' + m[1], false);
    if (line.err) return line.err;
    if (!/^(ps|mod|st)$/.test(line.k)) return '「안:」 에는 상태 · 보정 · 저항 · 취약 · 재생만 와요. 피해는 「진입·시작:」 에 적어요';
    op.inside.push(line);
  }
  /* 때마다의 줄은 모두 그때 영역 안에 있는 토큰에게 든다 */
  function zoneEvent(op, m) {
    var line = parseLine(m[2], false);
    if (line.err) return line.err;
    if (line.w !== 'e' || /^(zone|sum|pe|uses|ally|half)$/.test(line.k)) return '영역 안에서는 못 쓰는 줄이에요: ' + m[2];
    line.to = 't';
    op.ev.push({ on: m[1].split(/\s*[·,]\s*/), op: line });
  }
  function zoneOp(text, w, err) {
    var parts = text.split('|').map(function (x) {
        return x.trim();
      }),
      head = parts[0].split(/\s+/).filter(Boolean),
      last = head[head.length - 1],
      op = { w: w, k: 'zone', to: 's', d: '내다음턴끝', who: '모두', inside: [], ev: [], raw: ('영역 ' + parts.join(' | ')).trim() };
    if (DUR[DUR_ALIAS[last] || last]) op.d = DUR_ALIAS[head.pop()] || last;
    op.n = head.join(' ');
    if (!op.n) return err('영역 뒤에 이름을 적어요 (영역 불바다 | 진입·시작: 피해 5 화염)');
    if (/^(내성|대상)/.test(op.d)) return err('영역의 지속은 내다음턴끝 · 내다음턴시작 · 내턴끝 · 조우 가운데 하나예요');
    for (var i = 1; i < parts.length; i++) {
      var bad = readPart(ZONE_PART, op, parts[i]);
      if (bad) return err('영역 — ' + bad);
    }
    if (op.to === 't' && !(op.size && op.size[0] === '폭발')) return err('영역 — 「대상 발밑」 에는 크기를 같이 적어요 (폭발 1)');
    return op;
  }
  /* 「 | 」 로 나눈 칸 하나를 표에서 찾아 읽는다. 틀리면 까닭 */
  function readPart(table, op, t) {
    var row = table.filter(function (r) {
      return r[0].test(t);
    })[0];
    return row ? row[1](op, row[0].exec(t)) : t ? '모르는 칸: ' + t : '빈 칸';
  }
  /* ---------- 12-30 망령 「오브젝트를 배치하던가, 미니언 같은 적을 전투에 부르기 · 미니언 소환은 그 외에도 쓸 곳이 많을듯 · 드루이드 같은 소환물」:
   * 소환 이름 [수] | 무엇 | 수치 | 자리 | 있는 동안: … | 쓰러지면 N칸: …  — 맵툴 짝은 Lib:4E 의 sum_put · sum_make · sum_stat · sum_die · sum_sync ---------- */
  var DEF_KEY = { 'AC': 'AC', '인내': 'Fort', '반사': 'Reflex', '의지': 'Will' },
    VS_KEY = { 'AC': 'AC', '인내': 'Fort', '반사': 'Ref', '의지': 'Will' };
  function setter(k, i) {
    return function (op, m) {
      op[k] = i ? m[i] : 1;
    };
  }
  /* 방어 AC 18,인내+2 — 띄고 적은 수는 그 값, +N 은 부른 사람의 방어에 더하기 */
  function summonDefense(op, m) {
    var bad = '';
    m[1].split(/[,，]/).forEach(function (x) {
      var d = /^\s*(AC|인내|반사|의지|모든방어)\s*([+\-])?\s*(\d+)\s*$/.exec(x);
      if (!d) {
        bad = bad || x;
        return;
      }
      (d[1] === '모든방어' ? Object.keys(DEF_KEY) : [d[1]]).forEach(function (k) {
        (d[2] ? op.dm : op.df)[DEF_KEY[k]] = d[2] ? +(d[2] + d[3]) : +d[3];
      });
    });
    return bad ? '방어를 못 읽었어요: ' + bad + ' (방어 AC 18,인내 16 또는 방어 AC+2)' : '';
  }
  function summonAttack(op, m) {
    var a = { n: m[1] || '공격', b: m[2], vs: m[3], v: '', ty: '', rng: '근접 1', fx: [] },
      bits = (m[4] || '').split(/\s*→\s*/),
      rng = /\(([^()]+)\)\s*$/.exec(bits[0]),
      dmg = /^피해\s+(\S+)(?:\s+(\S+))?$/.exec(joinTypes(bits[0].replace(/\([^()]+\)\s*$/, '')).trim());
    if (rng) a.rng = rng[1].trim();
    if (dmg) {
      a.v = dmg[1];
      a.ty = dmg[2] || '';
    } else if (bits[0].replace(/\([^()]+\)\s*$/, '').trim())
      return '공격을 못 읽었어요: ' + bits[0] + ' (공격 물기 +12 vs AC 피해 1d8+4 화염 (근접 1))';
    if (a.v && !isExpr(a.v)) return '공격의 피해를 못 읽었어요: ' + a.v;
    if (a.ty && !typesKo(a.ty)) return '모르는 속성: ' + a.ty;
    for (var i = 1; i < bits.length; i++) {
      var line = parseLine(bits[i], true);
      if (line.err) return line.err;
      if (!/^[hmce]$/.test(line.w) || /^(zone|sum|ps|pe|uses|ally)$/.test(line.k)) return '공격에 붙일 수 없는 줄이에요: ' + bits[i];
      a.fx.push(line);
    }
    op.atk.push(a);
  }
  /* 「있는 동안: 저항 5」(부른 쪽이 받는 것 · on) · 「몸: 저항 5 화염」(불러낸 것 자신 · own) */
  function summonAlways(key) {
    return function (op, m) {
      var line = parseLine('상시: ' + m[1], false);
      if (line.err) return line.err;
      if (!/^(ps|mod)$/.test(line.k)) return '여기에는 보정 · 저항 · 재생 · 밀림감소 같은 늘 켜진 능력만 와요: ' + m[1];
      op[key].push(line);
    };
  }
  function summonDeath(op, m) {
    var line = parseLine(m[3], false);
    if (line.err) return line.err;
    if (line.w !== 'e' || /^(zone|sum|ps|pe|uses|ally|half)$/.test(line.k)) return '「쓰러지면:」 에는 못 쓰는 줄이에요: ' + m[3];
    if (m[1]) op.dr = +m[1];
    if (m[2]) op.dw = m[2];
    op.die.push(line);
  }
  var SUMMON_PART = [
    [/^(미니언|소환수)$/, setter('kind', 1)],
    [
      /^HP\s*(\S+)$/i,
      function (op, m) {
        op.hp = m[1];
        return isExpr(m[1]) ? '' : 'HP 를 못 읽었어요: ' + m[1];
      }
    ],
    [/^방어\s*(.+)$/, summonDefense],
    [/^크기\s*([1-6])$/, setter('sz', 1)],
    [/^이동력?\s*(\d+)$/, setter('mv', 1)],
    [/^거리\s*(\d+)$/, setter('far', 1)],
    [/^대상\s*곁$/, setter('by')],
    [/^원기\s*그대로$/, setter('free')],
    [/^공격\s+(?:(.+?)\s+)?([+\-]\d+|근력|건강|민첩|지능|지혜|매력)\s*vs\s*(AC|인내|반사|의지)(?:\s+(.*))?$/i, summonAttack],
    [
      /^명령\s+(?!없으면)([^\s:：][^:：]*?)\s*[:：]\s*(.+)$/,
      function (op, m) {
        op.cmd.push({ n: m[1], t: m[2] });
      }
    ],
    [/^몸\s*[:：]\s*(.+)$/, summonAlways('own')],
    [/^있는\s*동안\s*[:：]\s*(.+)$/, summonAlways('on')],
    [/^(?:쓰러지면|부서지면)(?:\s*(\d+)칸)?(?:\s*(적|아군|모두))?\s*[:：]\s*(.+)$/, summonDeath],
    [/^명령\s*없으면\s*[:：]\s*(.+)$/, setter('ins', 1)]
  ];
  function summonOp(word, text, w, err) {
    var parts = text.split('|').map(function (x) {
        return x.trim();
      }),
      head = /^(.*?)(?:\s+(\d+)(?:마리|개)?)?$/.exec(parts[0]),
      op = { w: w, k: 'sum', to: 's', n: head[1], q: +(head[2] || 1), kind: '', df: {}, dm: {}, atk: [], cmd: [], on: [], own: [], die: [] };
    op.raw = (word + ' ' + parts.join(' | ')).trim();
    if (word === '오브젝트') op.kind = '오브젝트';
    if (!op.n) return err(word + ' 뒤에 이름을 적어요 (소환 사막 전갈 3 | 미니언)');
    if (op.q > 12) return err('한 번에 열둘까지 부를 수 있어요');
    for (var i = 1; i < parts.length; i++) {
      var bad = readPart(SUMMON_PART, op, parts[i]);
      if (bad) return err(word + ' — ' + bad);
    }
    if (op.by) op.to = 't';
    return op;
  }
  /* 명중을 능력으로 적은 공격: 시트가 셈해 주면(ctx.hit — js/app/06_mtdata.js) 그것, 아니면 수정치 + 반레벨 */
  function summonHit(a, ctx) {
    if (/^[+\-]/.test(a.b)) return { am: +a.b, v: a.v && calc(a.v, ctx) };
    return (ctx.hit && ctx.hit(a)) || { am: (ctx[AB[a.b]] || 0) + Math.floor((ctx.lv || 1) / 2), v: a.v && calc(a.v, ctx) };
  }
  function summonAct(n) {
    return /기회/.test(n) ? '기회 행동' : /개입/.test(n) ? '즉각 개입' : /반응/.test(n) ? '즉각 반응' : /간략/.test(n) ? '간략 행동' : '일반 행동';
  }
  function summonRow(n) {
    var row = { n: n, k: '', kw: '', u: 0, act: summonAct(n), rng: '', trg: '', tgt: '', eff: '', spc: '', hit: '', miss: '' };
    return Object.assign(row, { vs: '', dm: 0, half: 0, dty: '', mob: 1 });
  }
  function summonTarget(rng) {
    if (!/폭발|분사|범위|벽/.test(rng)) return '한 개체';
    return /적/.test(rng) ? '범위 안의 모든 적' : '범위 안의 모든 개체';
  }
  /* 적은 공격 · 명령 → 맵툴 파워 자료 한 칸(js/mon_mt.js 가 몬스터 파워로 내보내는 꼴) */
  function summonPower(a, ctx) {
    var h = summonHit(a, ctx),
      d = /^(\d+)(d.*)$/i.exec(h.v || ''),
      row = Object.assign(summonRow(a.n), {
        rng: a.rng,
        tgt: summonTarget(a.rng),
        vs: VS_KEY[a.vs.toUpperCase()] || VS_KEY[a.vs],
        dty: a.ty,
        am: h.am,
        ah: 'mhit',
        dt: d ? +d[1] : +(h.v || 0),
        dd: d ? d[2] : h.v ? 'd1' : ''
      });
    if (a.fx.length) row.fx = compile(a.fx, ctx);
    if (
      a.fx.some(function (x) {
        return x.k === 'half';
      })
    )
      row.half = 1;
    return row;
  }
  function summonCommand(c) {
    return Object.assign(summonRow(c.n), { eff: c.t });
  }
  function summonLabel(o, ctx) {
    return [
      o.hp && 'HP ' + calc(o.hp, ctx),
      o.atk
        .map(function (a) {
          return a.n + ' ' + sign(summonHit(a, ctx).am) + ' vs ' + a.vs;
        })
        .join(', '),
      o.on.length &&
        '있는 동안 ' +
          o.on
            .map(function (x) {
              return strOp(x, false).replace(/^상시: (보정 )?/, '');
            })
            .join(', '),
      o.die.length &&
        (o.kind === '오브젝트' ? '부서지면 ' : '쓰러지면 ') +
          o.die
            .map(function (x) {
              return zoneLine(x, ctx);
            })
            .join(', ')
    ]
      .filter(Boolean)
      .join(' · ');
  }
  var SUMMON_KIND = { '미니언': 'm', '소환수': 's', '오브젝트': 'o' };
  function summonOut(o, b, ctx) {
    var hp = o.hp ? +calc(o.hp, ctx) : o.kind === '미니언' ? 1 : 0,
      out = Object.assign(b, { k: 'sum', n: o.n, q: o.q, kd: SUMMON_KIND[o.kind] || '', lab: summonLabel(o, ctx) });
    if (hp) out.hp = hp;
    if (Object.keys(o.df).length) out.df = o.df;
    if (Object.keys(o.dm).length) out.dm = o.dm;
    if (o.sz) out.sz = +o.sz;
    if (o.mv) out.mv = +o.mv;
    if (o.far) out.r = +o.far;
    if (o.ins) out.ins = o.ins;
    if (o.free) out.fre = 1;
    if (o.atk.length + o.cmd.length)
      out.pw = o.atk
        .map(function (a) {
          return summonPower(a, ctx);
        })
        .concat(o.cmd.map(summonCommand));
    ['on', 'own'].forEach(function (k) {
      if (!o[k].length) return;
      out[k] = compile(o[k], ctx).map(function (q) {
        return alwaysRow(q, o.n);
      });
    });
    if (o.die.length) out.die = { r: o.dr || 1, sd: ZONE_SIDE[o.dw] || 3, fx: compile(o.die, ctx) };
    return out;
  }

  /* 색을 안 골랐으면 안의 피해 속성으로, 아군만 받는 영역이면 초록 */
  function zoneColor(o) {
    var ty = o.ev
      .map(function (e) {
        return ZONE_TINT[String(e.op.ty || '').split(/[,，]/)[0]];
      })
      .filter(Boolean)[0];
    return ZONE_COLOR[o.color] || ty || (o.who === '아군' ? 'g' : 'c');
  }
  /* 영역 안 줄을 보이는 글로 — 식은 숫자로 풀고, 받는 쪽은 늘 안에 있는 토큰이라 「대상」 을 뺀다 */
  function zoneLine(op, ctx) {
    return strOp(op.v && ctx ? Object.assign({}, op, { v: calc(op.v, ctx) }) : op, false).replace(/ 대상(?= |$)/, '');
  }
  function zoneLabel(o, ctx) {
    return [
      { '적': '적만', '아군': '아군만', '나빼고': '쓴 사람은 빼고' }[o.who],
      o.terr && (o.terr === '험지' ? '험지' : '험지(' + o.terr + ')'),
      o.ev
        .map(function (e) {
          return e.on.join('·') + ' ' + zoneLine(e.op, ctx);
        })
        .join(' · '),
      o.inside
        .map(function (x) {
          return '안에서 ' + (x.k === 'st' ? x.s.join(' · ') : strOp(x, false).replace(/^상시: (보정 )?/, ''));
        })
        .join(' · '),
      o.to === 't' && '대상 발밑',
      o.fol && '같이 움직임',
      o.keep && o.keep + ' 행동으로 유지'
    ]
      .filter(Boolean)
      .join(' · ');
  }
  function insideState(n) {
    return { s: stKey(n), l: n };
  }
  function zoneOut(o, b, ctx) {
    var d = DUR[o.d],
      out = Object.assign(b, { k: 'zone', n: o.n, lab: zoneLabel(o, ctx), end: d[0], es: 'me', sd: ZONE_SIDE[o.who], c: zoneColor(o) });
    if (d[2]) out.ns = 1;
    if (o.size) Object.assign(out, { sh: ZONE_SHAPE[o.size[0]], sn: o.size[1] });
    if (o.terr) out.te = o.terr;
    if (o.keep) out.sus = o.keep;
    if (o.fol) out.fol = 1;
    out.ev = o.ev.map(function (e) {
      return {
        on: e.on
          .map(function (x) {
            return ZONE_WHEN[x];
          })
          .join(''),
        fx: compile([e.op], ctx)
      };
    });
    out.ins = compile(
      o.inside.filter(function (x) {
        return x.k !== 'st';
      }),
      ctx
    ).map(function (q) {
      return alwaysRow(q, o.n);
    });
    out.st = [].concat.apply(
      [],
      o.inside.map(function (x) {
        return x.k === 'st' ? x.s.map(insideState) : [];
      })
    );
    return out;
  }
  /* 피해 5+지혜 화염 — 굴림 없이 바로 */
  function damageOp(op, tk, to) {
    var v = tk.shift() || '',
      ty = tk.join('');
    return isExpr(v) &&
      ty.split(/[,，]/).every(function (x) {
        return !x || typeKo(x);
      })
      ? Object.assign(op, { k: 'dmg', to: to || 't', v: v, ty: ty })
      : null;
  }

  /* 막기 AC+4,반사+4 */
  function blockOp(op, tk) {
    var pm = parseMods(tk.join('')),
      ok =
        !pm.bad &&
        pm.list.length &&
        pm.list.every(function (x) {
          return /^(AC|인내|반사|의지|모든방어)$/.test(x[0]);
        });
    return ok ? Object.assign(op, { k: 'block', to: 's', m: pm.list }) : null;
  }
  /* 이동 2배 · 이동 이동력+2 */
  function walkOp(op, tk, to) {
    var m = /^(?:(\d+)배|이동력([+\-]\d+)?)$/.exec(tk.join(''));
    return m ? Object.assign(op, { k: 'walk', to: to || 's', x: +(m[1] || 1), p: parseInt(m[2], 10) || 0 }) : null;
  }
  /* 01-01 망령 「CA 자동화도 좀 할 수 있었으면 · 아군 모두에게 전투 우위도 있어」: 전투우위 나에게 | 아군에게 | 모두에게 [한번] · 얻기 [아군모두] [한번] · 이공격 · 상시: 전투우위 [조건].
   * 걸린 줄의 fl(caMe · caAl · caGet)과 늘 켜진 줄의 cag 를 맵툴 Lib:4E ca_why 가 읽는다 */
  var ADV_HOW = { '나에게': 'me', '아군에게': 'al', '모두에게': 'any', '얻기': 'get', '이공격': 'now' },
    ADV_LAB = { me: '건 사람에게 전투 우위를 줌', al: '건 쪽 모두에게 전투 우위를 줌', get: '전투 우위 얻음' },
    ADV_FLAG = { me: 'caMe', al: 'caAl', get: 'caGet' };
  function advantageOp(op, tk, to, dur, cnd) {
    if (op.w === 'p') return tk.length ? null : Object.assign(op, { k: 'ca', to: 's', c: cnd || '' });
    var how = ADV_HOW[tk[0] || '나에게'],
      rest = tk.slice(1),
      bad = rest.some(function (x) {
        return x !== '한번' && !(x === '아군모두' && how === 'get');
      });
    if (!how || bad) return null;
    op.d = dur || '내다음턴끝';
    op.to = to || (how === 'get' ? 's' : 't');
    if (how === 'any') return Object.assign(op, { k: 'st', s: ['전투불리'] });
    if (how === 'now') Object.assign(op, { w: 'e', to: 's' });
    return Object.assign(op, { k: 'ca', how: how, one: rest.indexOf('한번') >= 0, all: rest.indexOf('아군모두') >= 0 });
  }
  function advantageText(o) {
    if (o.w === 'p') return '전투우위' + (o.c ? ' ' + cko(o.c) : '');
    var how = Object.keys(ADV_HOW).filter(function (k) {
      return ADV_HOW[k] === o.how;
    })[0];
    if (o.how === 'now') return '전투우위 이공격';
    return (
      '전투우위 ' +
      how +
      (o.all ? ' 아군모두' : '') +
      (o.one ? ' 한번' : '') +
      (o.to === (o.how === 'get' ? 's' : 't') ? '' : o.to === 's' ? ' 자신' : ' 대상') +
      (o.d !== '내다음턴끝' ? ' ' + o.d : '')
    );
  }
  function advantageOut(o, b) {
    if (o.w === 'p') return { w: 'p', k: 'pm', hit: 0, dmg: 0, c: o.c, cag: 1, lab: (o.c ? cl(o.c) + ' ' : '') + '전투 우위' };
    if (o.how === 'now') return Object.assign(b, { k: 'caa' });
    var d = DUR[o.d],
      out = Object.assign(b, {
        k: 'fx',
        lab: ADV_LAB[o.how] + (o.one ? ' (한 번)' : ''),
        st: '',
        og: 0,
        ogt: '',
        fl: ADV_FLAG[o.how],
        x: o.one ? '1' : ''
      });
    Object.assign(out, { end: d[0], es: d[1] });
    if (d[2]) out.ns = 1;
    if (o.all) out.al = 1;
    return out;
  }
  /* 한국어 효과 글 한 문장 → 전투우위 구문(지속은 부른 쪽이 붙인다). 「전투 우위를 얻고 있으면」 같은 조건 글은 거는 것이 아니다 */
  function advantageKo(s) {
    if (
      /전투\s*우위(?:를|도)?\s*(?:얻고 있|얻은|얻었|얻는 |얻지|내주는|내준 |내주고 있|내주지|내어주지|허용하지|허용하는|주지|주는|주고 있)|전투\s*우위(?:이|가|일|인)/.test(
        s
      )
    )
      return '';
    var gives = /전투\s*우위(?:를|도)?\s*(?:내준|내줍|내주며|내주고|내어|허용|준다|줍니다)/.test(s),
      gains = /전투\s*우위(?:를|도)?\s*(?:얻|받)/.test(s),
      allies = /아군/.test(s);
    if (!gives && !gains) return '';
    if (/이(?:번)?\s*공격(?:에|은|에서|에 대해)/.test(s)) return '전투우위 이공격';
    if (gives && /^\s*(?:효과[:：]\s*)?(?:나는|자신은)/.test(s)) return '상태 전투불리 자신';
    var once = /(?:다음|첫)\s*(?:번째\s*)?공격/.test(s) ? ' 한번' : '',
      mine = /(?:나|내|자신)(?:에)?게[^.]*전투\s*우위/.test(s);
    if (gives)
      return allies && /아군[^.,]*에게[^.]*전투\s*우위/.test(s) ? '전투우위 아군에게' + once : mine ? '전투우위 나에게' + once : '상태 전투불리';
    if (/(?:대상|적|공격자|크리처)[^.,]*에게[^.]*전투\s*우위/.test(s)) return '전투우위 ' + (allies ? '아군에게' : '나에게') + once;
    return '전투우위 얻기' + (allies ? ' 아군모두' : '') + once;
  }
  function walkText(o) {
    return '이동력' + (o.x > 1 ? '의 ' + o.x + '배' : '') + (o.p ? sign(o.p) : '') + '만큼 이동';
  }
  /* 표에 없는 세 동작: 머리말 → [읽기, 틀렸을 때의 안내] */
  var ACT_MORE = {
    '막기': [blockOp, '막기 뒤에는 AC+4,반사+4 처럼 방어와 수가 와요'],
    '이동': [walkOp, '이동 뒤에는 2배 · 이동력+2 가 와요'],
    '전투우위': [advantageOp, '전투우위 뒤에는 나에게 · 아군에게 · 모두에게 · 얻기(아군모두) · 이공격, 그다음 한번 · 지속이 와요. 상시: 에는 조건만'],
    '피해': [damageOp, '피해 뒤에는 양(식), 그다음 속성이 와요 (피해 5+지혜 화염)'],
    '횟수': [
      function (op, tk) {
        return /^[2-9]$/.test(tk.join('')) ? Object.assign(op, { w: 'e', k: 'uses', to: 's', n: +tk.join('') }) : null;
      },
      '횟수 뒤에는 2~9 가 와요'
    ]
  };

  /* 12-22 망령 「페퍼민트 연무제 파생 효과」: 아군사용 행동 거리 — 비약의 「간략 / ①의 파워를 5칸 내의 한 아군에게 사용」 */
  var ALLY_ACT = { '간략': '간략 행동', '보조': '간략 행동', '이동': '이동 행동', '자유': '자유 행동', '표준': '표준 행동' };
  function allyOp(op, tk) {
    if (!ALLY_ACT[tk[0]]) return null;
    op.w = 'e';
    op.k = 'ally';
    op.to = 's';
    op.a = tk[0];
    op.r = tk.slice(1).join(' ') || '인접';
    return op;
  }

  function parseLine(raw, isAtk) {
    var line = String(raw).trim();
    if (!line || line.charAt(0) === '#') return null;
    var w = isAtk === false ? 'e' : 'h',
      m = /^(명중|빗나감|효과|치명타|상시|반죽음|적반죽음|우선권)\s*[:：]\s*/.exec(line);
    if (m) {
      w = WHEN[m[1]];
      line = line.slice(m[0].length);
    }
    if (/^강화(\s|\||$)/.test(line))
      return boostOp(line.slice(2).trim(), w, function (t) {
        return { err: t, raw: raw };
      });
    var call = /^(소환|오브젝트)(?=\s|\||$)/.exec(line);
    if (call)
      return summonOp(call[1], line.slice(call[1].length).trim(), m ? w : 'e', function (t) {
        return { err: t, raw: raw };
      });
    if (/^영역(\s|\||$)/.test(line))
      return zoneOp(line.slice(2).trim(), m ? w : 'e', function (t) {
        return { err: t, raw: raw };
      });
    /* 걸림:이름 — 내게 그 이름의 상태가 걸려 있을 때만 (이름에 띄어쓰기가 있어도 됨) */
    var hasC = '',
      hm = /\s걸림\s*[:：]\s*(.+)$/.exec(line);
    if (hm) {
      var ht = hm[1].split(/\s+/),
        back = [];
      while (ht.length > 1) {
        var hl = ht[ht.length - 1];
        if (DUR[DUR_ALIAS[hl] || hl] || TO[hl]) back.unshift(ht.pop());
        else break;
      }
      hasC = 'has:' + ht.join(' ');
      line = line.slice(0, hm.index) + (back.length ? ' ' + back.join(' ') : '');
    }
    if (/^(피해|지속피해|저항|취약)\s/.test(line)) line = joinTypes(line);
    var tk = line.split(/\s+/),
      head = tk.shift(),
      op = { w: w, k: '', to: 't' },
      err = function (t) {
        return { err: t, raw: raw };
      };
    if (head === '메모') {
      op.k = 'note';
      op.t = tk.join(' ');
      return op.t ? op : err('메모 뒤에 글이 없어요');
    }
    /* 시트에만 쓰는 줄 (맵툴로 안 감): 수치 = 시트 수치 더하기, 얻기 = 파워 · 숙련 같은 요소를 얻음, 무기 = 고를 때 주 무기를 바꿀지 물음 */
    if (head === '수치') {
      var ps2 = parseStat(tk.slice());
      if (ps2.bad || !ps2.list.length)
        return err(
          '수치를 못 읽었어요' +
            (ps2.bad ? ': ' + ps2.bad : '') +
            ' (AC 인내 반사 의지 모든방어 이동 우선권 뒤에 +1, 맨 뒤에 종류: 방패 · 아이템 · 강화 …)'
        );
      op.w = 'p';
      op.k = 'stat';
      op.a = ps2.list;
      op.raw = '수치 ' + tk.join(' ');
      return op;
    }
    if (head === '얻기') {
      if (!tk.length) return err('얻기 뒤에 요소 이름이나 id 가 없어요');
      op.w = 'p';
      op.k = 'grant';
      op.id = tk.join(' ');
      op.raw = '얻기 ' + op.id;
      return op;
    }
    /* 변형무기 (2026-12-05 골리아스 플라마지우스): 파이터 공격 파워 · 재주에서 주 무기를 쌍수를 뺀 가장 유리한 형태(모든 무기 그룹 · 한손/두손)로 본다 */
    if (head === '변형무기') {
      op.w = 'p';
      op.k = 'morph';
      op.cls = tk.join(' ') || 'Fighter';
      op.raw = '변형무기' + (tk.length ? ' ' + tk.join(' ') : '');
      return op;
    }
    if (head === '무기') {
      if (!tk.length) return err('무기 뒤에 무기 이름(영어 원문)이나 id 가 없어요');
      op.w = 'p';
      op.k = 'gear';
      op.id = tk[0].replace(/_/g, ' ');
      op.n = tk.slice(1).join(' ');
      op.raw = '무기 ' + tk.join(' ');
      return op;
    }
    if (PASSIVE[head]) return passiveOp(head, tk, err);
    if (head === '아군사용') return allyOp(op, tk) || err('아군사용 뒤에 행동이 와요 — 간략 · 이동 · 자유 · 표준, 그다음 거리(5칸 · 인접)');
    /* 뒤에서부터 대상 · 지속 낱말을 떼어 낸다 */
    if (hasC && (head !== '보정' || w !== 'p')) return err('걸림: 조건은 「상시: 보정 …」 줄에만 써요');
    var dur = null,
      to = null,
      cnd = hasC;
    for (var guard = 0; guard < 4 && tk.length; guard++) {
      var last = tk[tk.length - 1],
        d = DUR_ALIAS[last] || last;
      if (DUR[d] && !dur) {
        dur = d;
        tk.pop();
      } else if (TO[last] && !to) {
        to = TO[last];
        tk.pop();
      } else if (head === '보정' && last === '이공격' && !dur) {
        dur = last;
        tk.pop();
      } else if ((head === '보정' || (head === '전투우위' && w === 'p')) && cndOf(last) && !cnd) {
        cnd = cndOf(last);
        tk.pop();
      } else if (CND_HP.test(cndOf(last)) && head !== '메모' && !op.if) {
        op.if = cndOf(last);
        tk.pop();
      } else break;
    }
    if (op.if && w === 'p') return err(head + ' 에는 늘 켜진 조건을 못 붙여요 — 재생 · 저항 · 이동력 · 보정 에 붙여요');
    if (head === '부여') {
      var slot = '';
      tk = tk.filter(function (x) {
        var sm = /^칸[:：](.+)$/.exec(x);
        if (sm) {
          slot = sm[1];
          return false;
        }
        return true;
      });
      if (!tk.length) return err('부여 뒤에 상태 이름이 없어요');
      op.k = 'give';
      op.n = tk.join(' ');
      op.slot = slot;
      op.to = to || (TRIGGER_KEY[w] ? 's' : 't');
      op.d = dur || sdef(op.n).d || '내다음턴끝';
      return op;
    }
    if (head === '기타') {
      if (!tk.length) return err('기타 뒤에 글이 없어요');
      op.k = 'etc';
      op.t = tk.join(' ');
      op.to = to || 't';
      op.d = dur || '내다음턴끝';
      return op;
    }
    if (head === '내성굴림') {
      return saveOp(op, tk, to) || err('내성굴림 뒤에는 +2 같은 보정, 지속피해+5, 감속,고정 같은 상태 이름만 와요');
    }
    if (ACT_MORE[head]) return ACT_MORE[head][0](op, tk, to, dur, cnd) || err(ACT_MORE[head][1]);
    if (head === '피해전환') {
      op.k = 'trade';
      op.to = to || 's';
      return tk.length ? err('피해전환 뒤에는 대상만 와요') : op;
    }
    if (head === '보정') {
      var pm = parseMods(tk.join(''));
      if (pm.bad || !pm.list.length)
        return err('보정을 못 읽었어요' + (pm.bad ? ': ' + pm.bad : '') + ' (명중 피해 AC 인내 반사 의지 모든방어 내명중 내피해 뒤에 +2 같은 수)');
      op.k = 'mod';
      op.m = pm.list;
      if (cnd) op.c = cnd;
      if (dur === '이공격') return thisAttack(op) || err('「이공격」 에는 명중 · 피해만 더할 수 있어요 (보정 피해+1d6 이공격 대상혈흔)');
      op.to = to || 't';
      op.d = dur || '내다음턴끝';
      return op;
    }
    if (head === '반감') {
      if (tk.length) return err('반감 뒤에는 아무것도 안 붙어요');
      op.w = 'm';
      op.k = 'half';
      return op;
    }
    if (head === '넘어뜨리기') {
      head = '상태';
      tk = ['넘어짐'];
      dur = dur || '_man';
    }
    if (head === '상태') {
      if (!tk.length) return err('상태 이름이 없어요');
      var names = tk.join('').split(/[,，]/).filter(Boolean),
        bad = [];
      names = names.map(function (n) {
        n = ST_ALIAS[n] || n;
        if (!ST_KEY[n]) bad.push(n);
        return n;
      });
      if (bad.length) return err('모르는 상태: ' + bad.join(', '));
      op.k = 'st';
      op.s = names;
      op.to = to || 't';
      op.d = dur || '내다음턴끝';
      return op;
    }
    if (head === '지속피해') {
      if (!/^\d+$/.test(tk[0] || '')) return err('지속피해 뒤에 숫자가 있어야 해요');
      op.k = 'og';
      op.n = +tk[0];
      op.ty = tk.slice(1).join(' ');
      op.to = to || 't';
      op.d = dur || '내성';
      return op;
    }
    if (head === '임시HP' || head === '임시hp') {
      if (!isExpr(tk.join(''))) return err('임시HP 뒤 식을 못 읽었어요');
      op.k = 'thp';
      op.v = tk.join('');
      op.to = to || 's';
      return op;
    }
    /* 12-19 맵툴 시험: 「원기를 소모하고」인데 원기가 줄지 않았다 → 회복 서지 = 원기 1 소모, 「원기를 쓴 것처럼」은 회복 서지값(소모 없음) */
    if (head === '회복') {
      var v = tk.join(''),
        sg = /^서지/.test(v) ? 1 : 0,
        ns = /^서지값/.test(v) ? 1 : 0;
      if (sg) v = v.slice(ns ? 3 : 2).replace(/^\+/, '');
      if (v && !isExpr(v)) return err('회복 뒤 식을 못 읽었어요');
      if (!v && !sg) return err('회복 뒤에 양이 없어요');
      op.k = 'heal';
      op.v = v;
      if (sg) op.sg = 1;
      if (ns) op.ns = 1;
      op.to = to || 's';
      return op;
    }
    if (MOVE[head]) {
      var n = tk.join('');
      if (n && !isExpr(n)) return err(head + ' 뒤 칸 수를 못 읽었어요');
      op.k = 'mv';
      op.m = head;
      op.v = n;
      op.to = to || 't';
      return op;
    }
    return err('모르는 동작: ' + head);
  }
  function parse(text, isAtk) {
    var ops = [],
      errs = [];
    String(text || '')
      .split(/\n/)
      .forEach(function (l, i) {
        var o = parseLine(l, isAtk);
        if (!o) return;
        if (o.err) errs.push({ line: i + 1, msg: o.err, raw: l });
        else ops.push(o);
      });
    return { ops: ops, errs: errs };
  }
  function modText(list) {
    return list
      .map(function (x) {
        return x[0] + (typeof x[1] === 'number' ? sign(x[1]) : x[1]);
      })
      .join(',');
  }
  function strOp(o, isAtk) {
    return strBase(o, isAtk) + (o.if ? ' ' + cko(o.if) : '');
  }
  function strBase(o, isAtk) {
    if (o.raw && (o.k === 'stat' || o.k === 'grant' || o.k === 'gear' || o.k === 'morph')) return o.raw;
    if (o.k === 'ps' || o.k === 'pe') return (o.w === 'p' ? '상시: ' : '') + o.raw;
    if (o.k === 'zone' || o.k === 'sum') return (o.w === 'e' ? '' : WHEN_KO[o.w] + ': ') + o.raw;
    if (o.k === 'uses') return '횟수 ' + o.n;
    var def = isAtk === false ? 'e' : 'h',
      pre = o.k === 'half' ? '빗나감: ' : o.w === def || o.d === '이공격' ? '' : WHEN_KO[o.w] + ': ',
      t = '';
    if (o.k === 'note') return pre + '메모 ' + o.t;
    if (o.k === 'half') return pre + '반감';
    if (o.k === 'ally') return '아군사용 ' + o.a + ' ' + o.r;
    if (o.k === 'st') {
      if (o.d === '_man' && o.s.length === 1 && o.s[0] === '넘어짐') return pre + '넘어뜨리기' + (o.to === 's' ? ' 자신' : '');
      t = '상태 ' + o.s.join(',') + (o.to === 's' ? ' 자신' : '') + (o.d !== '내다음턴끝' ? ' ' + o.d : '');
    } else if (o.k === 'give')
      t = '부여 ' + o.n + (o.slot ? ' 칸:' + o.slot : '') + (o.to === 's' ? ' 자신' : '') + (o.d !== (sdef(o.n).d || '내다음턴끝') ? ' ' + o.d : '');
    else if (o.k === 'etc') t = '기타 ' + o.t + (o.to === 's' ? ' 자신' : '') + (o.d !== '내다음턴끝' ? ' ' + o.d : '');
    else if (o.k === 'sv')
      t =
        '내성굴림' +
        (o.b ? ' ' + sign(o.b) : '') +
        (o.bo ? ' 지속피해' + sign(o.bo) : '') +
        (o.og ? ' 지속피해' : '') +
        (o.s ? ' ' + o.s.join(',') : '') +
        (o.to === 't' ? ' 대상' : '');
    else if (o.k === 'block') t = '막기 ' + modText(o.m);
    else if (o.k === 'dmg') t = '피해 ' + o.v + (o.ty ? ' ' + o.ty : '') + (o.to === 's' ? ' 자신' : '');
    else if (o.k === 'ca') t = advantageText(o);
    else if (o.k === 'walk') t = '이동 ' + (o.x > 1 ? o.x + '배' : '이동력' + (o.p ? sign(o.p) : '')) + (o.to === 't' ? ' 대상' : '');
    else if (o.k === 'trade') t = '피해전환' + (o.to === 't' ? ' 대상' : '');
    else if (o.k === 'mod')
      t =
        '보정 ' +
        modText(o.m) +
        (o.c ? ' ' + cko(o.c) : '') +
        (o.to === 's' && o.d !== '이공격' ? ' 자신' : '') +
        (o.d !== '내다음턴끝' ? ' ' + o.d : '');
    else if (o.k === 'og') t = '지속피해 ' + o.n + (o.ty ? ' ' + o.ty : '') + (o.to === 's' ? ' 자신' : '') + (o.d !== '내성' ? ' ' + o.d : '');
    else if (o.k === 'thp') t = '임시HP ' + o.v + (o.to === 't' ? ' 대상' : '');
    else if (o.k === 'heal') t = '회복 ' + (o.sg ? (o.ns ? '서지값' : '서지') + (o.v ? '+' + o.v : '') : o.v) + (o.to === 't' ? ' 대상' : '');
    else if (o.k === 'mv') t = o.m + (o.v ? ' ' + o.v : '') + (o.to === 's' ? ' 자신' : '');
    return pre + t;
  }
  function str(ops, isAtk) {
    return ops
      .map(function (o) {
        return strOp(o, isAtk);
      })
      .join('\n');
  }

  /* 12-21 전체 검토: 기타 글의 「근력 수정치」 같은 말은 내보낼 때 숫자로 — 맵툴의 저항 · 취약 자동 계산(dmg_rv)이 숫자만 읽는다 */
  function etcText(text, ctx) {
    if (!ctx) return text;
    return String(text).replace(/(근력|힘|건강|체질|민첩|지능|지혜|매력)\s*수정치/g, function (all, w) {
      var v = ctx[AB[w]];
      return typeof v === 'number' ? String(v) : all;
    });
  }

  /* 방어만 바꾸는 상시 보정의 조건 이름: 나를 치는 쪽에서 본 말로 */
  function defenseWhen(c) {
    return /^has:/.test(c)
      ? cl(c)
      : c
          .split('+')
          .map(function (x) {
            return CND_VS[x] || CND_L[x];
          })
          .join(' + ');
  }
  function modShown(v, ctx) {
    if (typeof v === 'number') return sign(v);
    v = calc(v.replace(/^\+/, ''), ctx);
    return /^-/.test(v) ? v : '+' + v;
  }
  /* 「이 공격은 반죽음인 대상에게 피해 +1d6」: 걸어 두지 않고 이 공격을 굴릴 때만 더한다(Lib:4E pm_mods 가 파워의 줄에서 읽음) */
  function thisAttack(op) {
    var ok = op.m.every(function (x) {
      return x[0] === '명중' || x[0] === '피해';
    });
    return ok ? Object.assign(op, { w: 'e', to: 's', d: '이공격' }) : null;
  }
  function thisAttackOut(md, c, lab) {
    return Object.assign(
      { w: 'e', to: 's', k: 'pma', hit: md.hit, dmg: md.dmg, c: c || '', lab: modWhen(md, c) + lab.join(' · ') },
      md.dd ? { dd: md.dd } : {}
    );
  }
  /* 보정의 값 하나를 더한다. 주사위는 굴릴 글(dd)로 모은다 */
  function modAdd(md, k, v, ctx) {
    if (typeof v !== 'number') {
      v = calc(v.replace(/^\+/, ''), ctx);
      if (/d/.test(v)) {
        md.dd = (md.dd ? md.dd + '+' : '') + v;
        return;
      }
      v = parseInt(v, 10) || 0;
    }
    md[k] += v;
  }
  /* 상시 보정. 방어는 있을 때만 싣는다(맵툴 fx_mods 가 읽음 — 몬스터 부위의 「성한 동안 AC +2」 같은 것) */
  function modWhen(md, c) {
    if (!c) return '';
    return (md.hit || md.dmg || md.dd || md.ahit || md.admg ? cl(c) : defenseWhen(c)) + ' ';
  }
  function alwaysMod(md, c, lab) {
    var x = { w: 'p', k: 'pm', hit: md.hit, dmg: md.dmg, c: c || '', lab: modWhen(md, c) + lab.join(' · ') };
    ['AC', 'Fort', 'Reflex', 'Will'].forEach(function (k) {
      if (md[k]) x[k] = md[k];
    });
    if (md.dd) x.dd = md.dd;
    return x;
  }
  /* 밀기 · 당기기 …: 맵툴이 대상의 「밀림감소」를 빼려면 종류(mv)와 칸 수(n)가 따로 있어야 한다 */
  function moveOut(kind, n) {
    var x = { k: 'note', t: kind + (n ? ' ' + n + '칸' : '') };
    if (/^\d+$/.test(n)) Object.assign(x, { mv: kind, n: +n });
    return x;
  }
  /* 막기 줄이 더해 줄 방어 { AC, Fort, Reflex, Will } */
  function defenseSum(list) {
    var md = { AC: 0, Fort: 0, Reflex: 0, Will: 0 };
    list.forEach(function (x) {
      (MODK[x[0]] === 'all' ? Object.keys(md) : [MODK[x[0]]]).forEach(function (k) {
        md[k] += x[1];
      });
    });
    return md;
  }
  /* 12-29 에 늘어난 동작을 맵툴 꼴로: { 동작 열쇠: 만들기(o, 바탕, ctx) } */
  var OUT_MORE = {
    ps: function (o, b, ctx) {
      return passiveOut(o, ctx);
    },
    pe: function (o, b, ctx) {
      return boostOut(o, ctx);
    },
    zone: zoneOut,
    sum: summonOut,
    dmg: function (o, b, ctx) {
      return Object.assign(b, { k: 'dmg', v: calc(o.v, ctx), ty: o.ty });
    },
    block: function (o, b) {
      return Object.assign(b, { k: 'block', t: modText(o.m).replace(/,/g, ' · ') }, defenseSum(o.m));
    },
    ca: advantageOut,
    walk: function (o, b) {
      return Object.assign(b, { k: 'note', t: walkText(o), wx: o.x, wp: o.p });
    },
    uses: function (o, b) {
      return Object.assign(b, { k: 'uses', n: o.n });
    }
  };
  /* 맵툴이 실행할 꼴로. 상태는 하나씩 나눈다. */
  function compile(ops, ctx) {
    var out = [];
    ops.forEach(function (o) {
      var b = Object.assign({ w: o.w, to: o.to === 's' ? 's' : 't' }, o.if ? { if: o.if } : {}),
        dd = DUR[o.d] || null,
        D = function (x) {
          if (o.d === '_man') {
            x.end = 'man';
            x.endl = '일어날 때까지';
          } else if (dd) {
            x.end = dd[0];
            x.es = dd[1];
            if (dd[2]) x.ns = 1;
          }
          return x;
        };
      if (OUT_MORE[o.k]) out.push(OUT_MORE[o.k](o, b, ctx));
      else if (o.k === 'half') out.push({ w: 'm', to: 't', k: 'half' });
      else if (o.k === 'note') out.push(Object.assign(b, { k: 'note', t: o.t }));
      else if (o.k === 'st')
        o.s.forEach(function (n) {
          out.push(D(Object.assign({}, b, { k: 'fx', lab: n === '전투불리' ? '전투 불리' : n, st: ST_KEY[n], og: 0, ogt: '' })));
        });
      else if (o.k === 'etc') out.push(D(Object.assign(b, { k: 'fx', lab: etcText(o.t, ctx), st: '', og: 0, ogt: '' })));
      else if (o.k === 'give')
        out.push(
          D(
            Object.assign(b, {
              k: 'fx',
              lab: o.n,
              st: '',
              og: 0,
              ogt: '',
              slot: o.slot || sdef(o.n).slot || '',
              fl: sdef(o.n).fl || '',
              x: sdef(o.n).x || ''
            })
          )
        );
      else if (o.k === 'sv')
        out.push(Object.assign(b, { k: 'sv', b: o.b || 0 }, o.bo ? { bo: o.bo } : {}, o.og ? { og: 1 } : {}, o.s ? { o: o.s.map(stKey) } : {}));
      else if (o.k === 'trade') out.push(Object.assign(b, { k: 'trade' }));
      else if (o.k === 'ally') out.push({ w: 'e', to: 's', k: 'ally', act: ALLY_ACT[o.a], rng: o.r });
      else if (o.k === 'mod') {
        var md = { hit: 0, dmg: 0, AC: 0, Fort: 0, Reflex: 0, Will: 0, ahit: 0, admg: 0 },
          lab = [];
        o.m.forEach(function (x) {
          var k = MODK[x[0]];
          if (k === 'all')
            ['AC', 'Fort', 'Reflex', 'Will'].forEach(function (q) {
              modAdd(md, q, x[1], ctx);
            });
          else modAdd(md, k, x[1], ctx);
          lab.push(MODL[k] + ' ' + modShown(x[1], ctx));
        });
        if (o.c) md.c = o.c;
        if (o.w === 'p') {
          out.push(alwaysMod(md, o.c, lab));
          return;
        }
        if (o.d === '이공격') {
          out.push(thisAttackOut(md, o.c, lab));
          return;
        }
        out.push(D(Object.assign(b, { k: 'fx', lab: modWhen(md, o.c) + lab.join(' · '), st: '', og: 0, ogt: '', mod: md })));
      } else if (o.k === 'og') out.push(D(Object.assign(b, { k: 'fx', lab: '', st: '', og: o.n, ogt: o.ty || '' })));
      else if (o.k === 'thp') out.push(Object.assign(b, { k: 'thp', v: calc(o.v, ctx) }));
      else if (o.k === 'heal') out.push(Object.assign(b, { k: 'heal', v: o.v ? calc(o.v, ctx) : '0', sg: o.sg ? 1 : 0, ns: o.ns ? 1 : 0 }));
      else if (o.k === 'mv') out.push(Object.assign(b, moveOut(o.m, o.v ? calc(o.v, ctx) : '')));
    });
    return out;
  }

  /* ---------- 추천기: 영어 원문(Hit · Miss · Effect)을 읽어 구문 줄을 추천 ---------- */
  var EN_ST = [
    ['blinded', '실명'],
    ['dazed', '멍함'],
    ['deafened', '실청'],
    ['dominated', '지배됨'],
    ['grabbed', '붙잡힘'],
    ['immobilized', '고정'],
    ['marked', '마크'],
    ['petrified', '석화'],
    ['restrained', '구속'],
    ['slowed', '감속'],
    ['stunned', '기절'],
    ['surprised', '기습당함'],
    ['unconscious', '무의식'],
    ['weakened', '약화']
  ];
  var EN_AB = { strength: '근력', constitution: '건강', dexterity: '민첩', intelligence: '지능', wisdom: '지혜', charisma: '매력' };
  var SELF_VEIL = {
    insubstantial: '기타 비실체',
    invisible: '상태 투명',
    concealment: '기타 은폐',
    'total concealment': '기타 완전 은폐',
    cover: '기타 엄폐',
    'superior cover': '기타 완전 엄폐'
  };
  var EN_TY = {
    fire: '화염',
    cold: '냉기',
    acid: '산성',
    lightning: '번개',
    thunder: '천둥',
    poison: '독',
    necrotic: '사령',
    radiant: '광휘',
    psychic: '정신',
    force: '역장'
  };
  var TYPE_NAMES = Object.keys(EN_TY).map(function (k) {
    return EN_TY[k];
  });
  function enDur(s) {
    if (/save ends/.test(s)) return '내성';
    if (/until the end of your next turn/.test(s)) return '내다음턴끝';
    if (/until the start of your next turn/.test(s)) return '내다음턴시작';
    if (/until the end of (its|the target.s|his or her|their) next turn/.test(s)) return '대상다음턴끝';
    if (/until the start of (its|the target.s|his or her|their) next turn/.test(s)) return '대상다음턴시작';
    if (/until the end of the encounter/.test(s)) return '조우';
    if (/until the end of your (current )?turn/.test(s)) return '내턴끝';
    return '';
  }
  function enExpr(s) {
    /* "5", "your Wisdom modifier", "3 + your Constitution modifier", "one-half your level" */
    var t = String(s)
      .toLowerCase()
      .trim()
      .replace(/\btwice your (strength|constitution|dexterity|intelligence|wisdom|charisma) modifier\b/g, 'your $1 modifier + your $1 modifier')
      .replace(/\bone-half your level\b/g, '반레벨')
      .replace(/\byour level\b/g, '레벨')
      .replace(/\b(?:your )?(strength|constitution|dexterity|intelligence|wisdom|charisma) modifier\b/g, function (a, b) {
        return EN_AB[b];
      })
      .replace(/\s+/g, '');
    return isExpr(t) ? t : '';
  }
  /* 12-21: 주어는 you 지만 대상에게 하는 일 */
  var YOU_ON_TARGET = /\byou (push|pull|slide|knock|mark|grab|teleport (?:the|each) target)\b/;
  /* 12-21 망령 「구문 추천기 … 개선하고 추가」: 한 문장에서 더 읽는 것들 — 표 한 줄 = [정규식, 줄 만들기(m, 지속 꼬리, 문장)]. 지속 꼬리는 「 내성」 꼴(기본인 내 다음 턴 끝은 빈 글) */
  /* 서지에 얹는 회복: 「and regain 1d6 additional hit points」 · 「additional hit points equal to your Charisma modifier」 → 「+1d6」 · 「+매력」 */
  function surgePlus(num, sen) {
    var eq = /additional hit points equal to ([^.,;]+)/.exec(sen),
      e = num ? num.replace(/\s+/g, '') : eq ? enExpr(eq[1]) : '';
    return e ? '+' + e : '';
  }
  var EN_MORE = [
    [
      /\byou mark (?:the|each|that) target|\beither you or an ally[^.]*marks it/,
      function (m, d) {
        return '상태 마크' + d;
      }
    ],
    [
      /\byou grab the target/,
      function () {
        return '상태 붙잡힘 조우';
      }
    ],
    [
      /\byou teleport (?:the|each) target (?:up to )?(\d+) squares?/,
      function (m) {
        return '순간이동 ' + m[1];
      }
    ],
    [
      /\b(?:you (?:can |may |then )?|^)teleport (?:up to )?(\d+) squares?/,
      function (m) {
        return '순간이동 ' + m[1] + ' 자신';
      }
    ],
    [
      /\byou (?:can |may |then )?shift (?:up to )?(\d+|a number of squares equal to [^.,;]+?modifier)(?: squares?)?/,
      function (m, d, sen) {
        /* 「자세 동안 간략 행동으로 순보할 수 있다」처럼 능력을 얻는 글은 지금 움직이는 것이 아니다 */
        if (/as an? (?:minor|move|free|immediate) action|until the stance ends|while (?:you are )?in this/.test(sen)) return '';
        var n = /^\d+$/.test(m[1]) ? m[1] : enExpr(m[1].replace(/a number of squares equal to/, ''));
        return n ? '시프트 ' + n + ' 자신' : '';
      }
    ],
    [
      /\b(?:the|each|that) (?:target|ally) (?:can |may )?spends? a healing surge(?: and regains? (?:an )?(?:additional )?(\d+d\d+(?: \+ \d+)?|\d+) (?:additional |extra )?hit points)?/,
      function (m, d, sen) {
        return '회복 서지' + surgePlus(m[1], sen) + ' 대상';
      }
    ],
    [
      /\b(?:the|each) (?:target|ally) regains? hit points as if (?:he or she|it|they) had spent a healing surge/,
      function () {
        return '회복 서지값 대상';
      }
    ],
    [
      /\byou (?:can |may )?spend a healing surge(?: and regain (?:an )?(?:additional )?(\d+d\d+(?: \+ \d+)?|\d+) (?:additional |extra )?hit points)?/,
      function (m, d, sen) {
        return '회복 서지' + surgePlus(m[1], sen);
      }
    ],
    [
      /\byou regain hit points as if you had spent a healing surge/,
      function () {
        return '회복 서지값';
      }
    ],
    [
      /(?<!\bof )(?<!\bfrom )\b(you|the target|each target) regains? (?:(\d+d\d+(?: \+ [^.,;]+?modifier)?|\d+) hit points|hit points equal to ([^.,;]+))/,
      function (m, d, sen) {
        if (/additional|power points|as if|for each|per /.test(sen)) return '';
        var e = enExpr(m[2] || m[3]);
        return e ? '회복 ' + e + (m[1] === 'you' ? '' : ' 대상') : '';
      }
    ],
    [
      /\b(?:the|each) target gains? vulnerab(?:le|ility) (\d+)(?: to)?(?: (all|[a-z]+))?/,
      function (m, d) {
        var ty = EN_TY[m[2]] || '';
        return '기타 취약 ' + m[1] + (ty ? ' ' + ty : '') + ' 대상' + (d || ' 내다음턴끝');
      }
    ],
    [
      /\b(?:the|each) target (?:cannot|can't) shift\b/,
      function (m, d) {
        return '기타 순보 불가 대상' + (d || ' 내다음턴끝');
      }
    ],
    /* 01-02 망령 「은폐 -2, 투명 -5 명중 벌점을 자동으로 넣을까요?」 → 「자동으로 넣기」: concealment = 은폐(전에는 엄폐로 잘못 옮겼다) · cover = 엄폐. 맵툴 Lib:4E `cc_why` 가 이 이름을 읽어 벌점을 셈한다 */
    [
      /\byou (?:become|are|gain|have) (insubstantial|invisible|concealment|total concealment|cover|superior cover)\b(?! to)/,
      function (m, d) {
        return SELF_VEIL[m[1]] + ' 자신' + (d || ' 내다음턴끝');
      }
    ],
    [
      /\byou grant combat advantage\b/,
      function (m, d) {
        return '상태 전투불리 자신' + d;
      }
    ],
    [
      /\byou gain resistance to all damage equal to your (strength|constitution|dexterity|intelligence|wisdom|charisma) modifier/,
      function (m, d) {
        return '기타 저항 ' + EN_AB[m[1]] + ' 수정치 자신' + (d || ' 내다음턴끝');
      }
    ]
  ];
  /* 「if the target is bloodied, …」 는 js/fx_blood.js 가 따로 읽어 조건을 붙인다 */
  function suggestField(text, when, isAtk) {
    if (!root.D4EFxBlood || !/bloodied/i.test(text || '')) return readField(text, when, isAtk);
    var blood = root.D4EFxBlood.power(text, function (t) {
      return readField(t, when, isAtk);
    });
    return readField(blood.rest, when, isAtk).concat(blood.lines);
  }
  function readField(text, when, isAtk) {
    var out = [],
      pre = when === (isAtk ? 'h' : 'e') ? '' : WHEN_KO[when] + ': ',
      push = function (l) {
        l = pre + l;
        if (out.indexOf(l) < 0) out.push(l);
      };
    String(text || '')
      .replace(/\s+/g, ' ')
      .split(/(?<=[.;])\s+|\.\s*$/)
      .forEach(function (sen0) {
        var sen = sen0.toLowerCase().trim();
        if (!sen) return;
        if (/^(level \d+|aftereffect|first failed|second failed|each failed|sustain|augment)/.test(sen))
          return; /* 레벨별 피해 · 후속 효과 · 유지는 다음 단계 */
        if (/\b(if|when|whenever|unless|instead|one of the following|choose)\b/.test(sen) && !/\bif the attack hits\b/.test(sen))
          return; /* 조건이 붙은 문장은 추천하지 않는다 */
        var dur = enDur(sen),
          self = /^(?:(?:before|after) (?:the|each|making the) attack, )?(you|until[^,]*, you)\b/.test(sen) && !YOU_ON_TARGET.test(sen),
          tgt = /\b(the|each|that|primary|secondary) target\b|\bit (is|takes|falls)\b|\bthe target\b/.test(sen),
          who = self ? ' 자신' : '';
        var about = sen.replace(/\bagainst (?:any |attacks? (?:made )?by )?(?:bloodied|prone) (?:enem(?:y|ies)|creatures?)/, '');
        if (/\ba target hit (once|twice|three)|\b(ally|allies|each enemy|enemies|creature)\b/.test(about) && !tgt)
          return; /* 여러 번 맞은 대상 · 아군 · 다른 크리처 이야기는 손으로 */
        if (when !== 'e' && !self) tgt = true; /* 명중 · 빗나감 줄은 주어가 없으면 대상 */
        if (!self && !tgt && !YOU_ON_TARGET.test(sen)) return;
        /* 상태: 「주어 is 상태[, 상태 and 상태]」 꼴만. 주어가 you 면 자신, 아니면 대상. 주어 없이 and is … 로 이어지면 앞 주어를 따른다 */
        var ST_RE =
            '(?:' +
            EN_ST.map(function (x) {
              return x[0];
            }).join('|') +
            ')',
          lastSub = self ? 's' : tgt ? 't' : '',
          by = { t: [], s: [] };
        sen.replace(
          new RegExp(
            '(?:\\b(you|the target|each target|that target|the primary target|the secondary target|it|the enemy)\\s+(?:is|are|becomes?)|(?:\\band|,)\\s+(?:is|are))\\s+(?:also\\s+)?((?:' +
              ST_RE +
              '(?:,\\s*(?:and\\s+)?|\\s+and\\s+|\\s+or\\s+)?)+)',
            'g'
          ),
          function (all, sub, list) {
            if (sub) lastSub = sub === 'you' ? 's' : 't';
            if (!lastSub || /\bor\b/.test(list)) return all;
            EN_ST.forEach(function (x) {
              if (new RegExp('\\b' + x[0] + '\\b').test(list) && by[lastSub].indexOf(x[1]) < 0) by[lastSub].push(x[1]);
            });
            return all;
          }
        );
        if (/\b(?:(?:the|each|that) (?:target|enemy|creature)|it|and) (?:also )?grants? combat advantage/.test(sen)) {
          var toMe = /grants? combat advantage to (you(?: and your allies)?)/.exec(sen);
          if (toMe) push('전투우위 ' + (toMe[1] === 'you' ? '나에게' : '아군에게') + (dur && dur !== '내다음턴끝' ? ' ' + dur : ''));
          else by.t.push('전투불리');
        } else if (/\byou (?:gain|have) combat advantage against (?:the|each|that) (?:target|enemy)/.test(sen) && !/^(?:if|when|while)\b/.test(sen))
          push('전투우위 나에게' + (dur && dur !== '내다음턴끝' ? ' ' + dur : ''));
        ['t', 's'].forEach(function (k) {
          if (by[k].length) push('상태 ' + by[k].join(',') + (k === 's' ? ' 자신' : '') + (dur && dur !== '내다음턴끝' ? ' ' + dur : ''));
        });
        var og = /ongoing (\d+)( [a-z]+)?( and [a-z]+)? damage/.exec(sen);
        if (og) {
          var ty = [og[2], og[3]]
            .filter(Boolean)
            .map(function (x) {
              x = x.replace(/ and /, '').trim();
              return EN_TY[x] || '';
            })
            .filter(Boolean)
            .join(',');
          push('지속피해 ' + og[1] + (ty ? ' ' + ty : '') + who + (dur && dur !== '내성' ? ' ' + dur : ''));
        }
        if (/knock(s|ed)?( the target| it)? prone|falls? prone|is knocked prone|and (it is |is )?prone\b/.test(sen)) push('넘어뜨리기' + who);
        var mv =
          /\b(push|pull|slide)(?:es|s)? (?:the|each|that) target(?: up to)? (\d+|a number of squares equal to [^.,;]+?modifier)(?: squares?)?/.exec(
            sen
          );
        if (mv) {
          var n = /^\d+$/.test(mv[2]) ? mv[2] : enExpr(mv[2].replace(/a number of squares equal to/, ''));
          if (n) push({ push: '밀기', pull: '당기기', slide: '미끄러뜨리기' }[mv[1]] + ' ' + n);
        }
        /* 글 효과: 저항 · 보정 · 벌점. 「against … / when … / while …」 같은 꼬리가 붙으면 추천하지 않는다 */
        var rs = /\b(you|the target) gains? resist (\d+) to all damage\b/.exec(sen);
        if (rs) push('기타 저항 ' + rs[2] + (rs[1] === 'you' ? ' 자신' : '') + (dur && dur !== '내다음턴끝' ? ' ' + dur : ''));
        var bn =
          /\b(you gain|the target gains|the target takes|each target takes|it takes) an? ([+\-–]\d+) (?:power |racial |feat |item |untyped )?(bonus|penalty) to (melee |ranged |weapon )?(attack rolls|damage rolls|all defenses|ac|fortitude|reflex|will|speed|saving throws)(?: defense)?(.*)$/.exec(
            sen
          );
        /* 「… against bloodied enemies」 는 조건으로 읽는다(js/fx_cond.js). 못 읽는 꼬리는 전처럼 추천하지 않는다 */
        var bnCond = bn && root.D4EFxCond ? root.D4EFxCond.tail(bn[6], /defenses|ac|fortitude|reflex|will/.test(bn[5])) : '';
        if (bn && (bnCond || !/\b(against|when|whenever|while)\b/.test(bn[6])) && !/^\s*(with|of|for|on)\b/.test(bn[6])) {
          var what = {
              'attack rolls': '명중',
              'damage rolls': '피해',
              'all defenses': '모든 방어',
              ac: 'AC',
              fortitude: '인내',
              reflex: '반사',
              will: '의지',
              speed: '속도',
              'saving throws': '내성 굴림'
            }[bn[5]],
            mr = bn[4] === 'melee ' ? ' 근접' : bn[4] === 'ranged ' ? ' 원거리' : '';
          var mk = { '명중': '명중', '피해': '피해', 'AC': 'AC', '인내': '인내', '반사': '반사', '의지': '의지', '모든 방어': '모든방어' }[what],
            tail = (/^you/.test(bn[1]) ? ' 자신' : '') + (dur && dur !== '내다음턴끝' ? ' ' + dur : '');
          var also = /^ and (ac|fortitude|reflex|will)\b/.exec(bn[6]),
            second = also && mk ? ',' + { ac: 'AC', fortitude: '인내', reflex: '반사', will: '의지' }[also[1]] + bn[2].replace('–', '-') : '';
          push(
            mk
              ? '보정 ' + mk + bn[2].replace('–', '-') + second + (mr && bnCond ? mr + '+' + bnCond.trim() : mr + bnCond) + tail
              : '기타 ' + what + ' ' + bn[2].replace('–', '-') + tail
          );
        }
        var th = /\b(you|the target) gains? (\d+|temporary hit points equal to [^.,;]+?(?:modifier|level))( temporary hit points)?/.exec(sen);
        if (th && /temporary hit points/.test(sen)) {
          var e = /^\d+$/.test(th[2]) ? th[2] : enExpr(th[2].replace(/temporary hit points equal to/, ''));
          if (e) push('임시HP ' + e + (th[1] === 'you' ? '' : ' 대상'));
        }
        var sv =
          /\b(you|the target|each target|that ally|the ally)(?: can| may)? makes? a saving throw(?: with a ([+\-–]\d+) (?:power |racial |feat )?bonus)?/.exec(
            sen
          );
        if (sv) push('내성굴림' + (sv[2] ? ' ' + sv[2].replace('–', '-') : '') + (sv[1] === 'you' ? '' : ' 대상'));
        var dtail = dur && dur !== '내다음턴끝' ? ' ' + dur : '';
        EN_MORE.forEach(function (row) {
          var mm = row[0].exec(sen),
            line = mm ? row[1](mm, dtail, sen) : '';
          if (line) push(line);
        });
      });
    return out;
  }
  function suggest(sp, isAtk) {
    sp = sp || {};
    var out = [];
    if (isAtk == null) isAtk = !!(sp['Attack'] || sp['Primary Attack']);
    if (isAtk) {
      if (root.D4EFxBlood) out = root.D4EFxBlood.attack(sp['Attack']);
      out = out.concat(suggestField(sp['Hit'], 'h', true));
      if (/half damage/i.test(String(sp['Miss'] || ''))) out.push('빗나감: 반감');
      out = out.concat(suggestField(String(sp['Miss'] || '').replace(/half damage( per attack)?(, and)?/i, ''), 'm', true));
    }
    out = out.concat(suggestField(sp['Effect'], 'e', isAtk));
    if (sp['Power'] && !sp['Power Usage'])
      out = out.concat(
        suggestField(String(sp['Power']).replace(/^[^.]*\.\s*(?:(?:Minor|Standard|Move|Free|No|Immediate \w+) Action\.\s*)?/i, ''), 'e', false)
      );
    return out;
  }

  /* 홈브류 글 여러 줄에서 시트에 쓰는 것만 뽑음 → {adds:[{stat,value,type}], grants:[id], gear:[{id,n}]} */
  function extras(texts) {
    var r = { adds: [], grants: [], gear: [], morph: null };
    (texts || []).forEach(function (t) {
      if (!t) return;
      parse(t, false).ops.forEach(function (o) {
        if (o.k === 'stat') r.adds = r.adds.concat(o.a);
        else if (o.k === 'grant') r.grants.push(o.id);
        else if (o.k === 'gear') r.gear.push({ id: o.id, n: o.n });
        else if (o.k === 'morph') r.morph = { cls: o.cls };
      });
    });
    return r;
  }
  /* 늘 켜진 줄(w 'p') 하나를 토큰 속성 pm4e 의 한 칸으로. 능력(k 'ps')의 c 'ps' 는 어느 조건에도 안 맞는 말 — 굴림 보정을 세는 옛 pm_mods 가 지나치게 한다 */
  function alwaysRow(q, name) {
    var x = Object.assign({ n: name, hit: 0, dmg: 0, c: q.k === 'ps' ? 'ps' : '' }, q);
    delete x.w;
    delete x.to;
    if (q.k === 'pm') delete x.k;
    return x;
  }
  /* 때를 기다리는 줄(반죽음: · 우선권:)을 토큰 속성 tr4e 의 한 칸으로. 상태 · 보정(k 'fx')이 아니면 kk 에 종류를 싣는다(Lib:4E tr_run) */
  var TRIGGER_LAB = { dmg: '피해 ', thp: '임시 HP ', heal: '회복 ', sv: '내성 굴림' };
  function triggerRow(q, name) {
    var fx = JSON.parse(JSON.stringify(q)),
      kind = q.k;
    /* 적반죽음: 은 대상이 둘(나 · 방금 반죽음이 된 적) */
    if (q.w === 'k' && q.to === 't') fx.on = 't';
    delete fx.w;
    delete fx.to;
    delete fx.k;
    if (kind !== 'fx') Object.assign(fx, { kk: kind, lab: fx.lab || (TRIGGER_LAB[kind] || '') + (fx.v == null ? '' : fx.v) || fx.t || '효과' });
    return { tr: TRIGGER_KEY[q.w], n: name, fx: fx };
  }
  root.D4EFx = {
    advantageKo: advantageKo,
    defenseWhen: defenseWhen,
    alwaysRow: alwaysRow,
    triggerRow: triggerRow,
    isTrigger: function (w) {
      return !!TRIGGER_KEY[w];
    },
    condLabel: function (c) {
      return String(c || '')
        .split('+')
        .map(function (x) {
          return /^has:/.test(x) ? '「' + x.slice(4) + '」 걸림' : CND_L[x] || x;
        })
        .join(' + ');
    },
    extras: extras,
    defs: function () {
      return SDEF;
    },
    setDefs: function (o) {
      SDEF = {};
      Object.keys(o || {}).forEach(function (k) {
        SDEF[k] = o[k];
      });
    },
    usePersonal: function (list) {
      PDEF = {};
      (list || []).forEach(function (x) {
        if (x && x.n) PDEF[x.n] = { slot: x.slot || '', d: x.d || '내다음턴끝', fl: x.fl || '', x: x.x || '' };
      });
    },
    stateList: function () {
      return ST.map(function (x) {
        return { n: x[0], key: x[1] };
      });
    },
    parse: parse,
    str: str,
    compile: compile,
    suggest: suggest,
    calc: calc,
    types: EN_TY,
    typesKo: typesKo,
    joinTypes: joinTypes,
    states: ST.map(function (x) {
      return x[0];
    }),
    durs: Object.keys(DUR),
    conds: Object.keys(CND),
    enExpr: enExpr,
    condNames: [
      ['대상혈흔', '상대가 반죽음(혈흔)'],
      ['대상넘어짐', '상대가 넘어짐'],
      ['대상만피', '상대 HP 가 가득'],
      ['자신혈흔', '내가 반죽음(혈흔)'],
      ['전투우위', '전투 우위일 때'],
      ['근접', '근접 공격'],
      ['원거리', '원거리 공격'],
      ['돌격', '돌격'],
      ['기회공격', '기회 공격'],
      ['행동점수', '행동점으로 얻은 행동'],
      ['지난라운드처치', '지난 라운드에 처치함'],
      ['맹세대상', '맹세 대상'],
      ['대상안혈흔', '상대가 반죽음이 아님'],
      ['자신안혈흔', '내가 반죽음이 아님']
    ],
    modKeys: Object.keys(MODK).filter(function (k) {
      return k !== 'ac';
    }),
    moves: Object.keys(MOVE),
    zoneColors: Object.keys(ZONE_COLOR),
    passives: Object.keys(PASSIVE),
    selects: ['모든'].concat(Object.keys(SELECT)),
    statKeys: Object.keys(STATK).filter(function (k) {
      return k !== '이동력' && k !== '속도';
    }),
    statTypes: Object.keys(STATT)
  };
  if (typeof module !== 'undefined') module.exports = root.D4EFx;
})(typeof window !== 'undefined' ? window : globalThis);
