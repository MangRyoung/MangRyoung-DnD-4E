/* 자동화 구문 조합기 (12-23 망령 「가능한 구문 확인해서 단추로 조합해서 입력할 수 있는 도우미 왜 없는데?」)
 * 때 · 동작 · 값 · 대상 · 지속을 단추와 고르는 칸으로 골라 구문 한 줄을 만든다. 만든 줄은 D4EFx.parse 로 바로 확인해 「넣기」 로 구문 칸 끝에 붙인다.
 * 고를 수 있는 낱말(상태 · 지속 · 보정 · 조건 · 속성 · 이동)은 전부 js/fx4e.js 에서 받아 온다 — 문법이 늘면 여기도 따라 는다.
 *   html(target, kind, names)  target = 줄을 넣을 칸의 id, names = 「이름으로 고르기」 에 띄울 파워 이름들
 *     kind = 'pw' 파워 단추 | 'pas' 패시브 | 사냥 칸(js/wild_ui.js) 'on' 성한 동안 · 'off' 깨진 뒤 · 'card' 반응 카드 · 'rage' 분노
 *   opener(target, kind, names)  칸이 많은 화면(시트의 패시브 고치기)용 — 누르면 그 자리에 조합기가 펴지는 단추
 * 12-29 망령 「이런 패시브도 적용 있어야지 · 구문 추천기 단추도 · 기존 파워의 강화나 변형도 · 위에 몬스터 기믹도」: 늘 켜진 능력 · 기존 파워 바꾸기 · 막기 · 이동 N배 · 횟수와 사냥 칸 넷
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
        ['반죽음', '내가 처음 반죽음이 될 때'],
        ['적반죽음', '내 공격으로 적이 반죽음이 될 때마다'],
        ['우선권', '우선권을 굴릴 때']
      ],
      on: [['상시', '이 부위가 성한 동안']],
      off: [
        ['', '깨지는 순간 한 번'],
        ['상시', '깨진 뒤로 계속']
      ],
      card: [['', '반응이 발동하면']],
      rage: [
        ['', '분노가 터질 때 한 번'],
        ['상시', '격노하는 동안']
      ]
    },
    /* 「누구에게」 — 사냥 칸에서는 대상 · 자신이 누구인지 바꿔 적는다 */
    WHO = {
      off: ['깬 사람에게', '몬스터에게'],
      card: ['조건을 채운 사람에게', '몬스터에게'],
      rage: ['어그로를 쥔 사람에게', '몬스터에게']
    },
    /* 12-27 PC 시트의 패시브 칸(p: · hx:)에서만: 무기 공격 파워에 얹혀 굴림 결과대로 저절로 걸린다(js/app/06_mtdata.js pasHitOps) */
    WHEN_HIT = [
      ['명중', '무기 공격이 명중하면'],
      ['빗나감', '무기 공격이 빗나가면'],
      ['치명타', '무기 공격이 치명타면']
    ],
    /* 묶음마다 [동작 키, 보이는 글, 구문 머리말, 대상 · 지속을 붙이는지, 이 종류에서만] */
    ACT_GROUPS = [
      [
        '걸기 · 회복 · 이동',
        [
          ['st', '상태 걸기', '상태', 1, 'pw pas off card rage'],
          ['og', '지속 피해', '지속피해', 1, 'pw pas off card rage'],
          ['dmg', '바로 피해(굴림 없이)', '피해', 1, 'pw pas off card rage'],
          ['mod', '보정(명중 · 피해 · 방어)', '보정', 1],
          ['ca', '전투 우위(CA)', '전투우위', 1],
          ['give', '이름 붙은 상태 부여', '부여', 1, 'pw pas off card rage'],
          ['thp', '임시 HP', '임시HP', 1, 'pw pas off card rage'],
          ['heal', '회복', '회복', 1, 'pw pas off card rage'],
          ['mv', '강제 이동 · 시프트', '', 1, 'pw pas off card rage'],
          ['walk', '이동력만큼 이동(2배 · +N)', '이동', 0, 'pw pas off card rage'],
          ['prone', '넘어뜨리기', '넘어뜨리기', 1, 'pw pas off card rage'],
          ['save', '내성 굴림 한 번', '내성굴림', 1, 'pw pas off card rage'],
          ['block', '막기(방금 맞은 공격을 다시 견줌)', '막기', 0, 'pw pas card'],
          ['half', '빗나가도 피해 절반', '반감', 0, 'pw pas'],
          ['etc', '글 효과(지속 끝나면 풀림)', '기타', 1, 'pw pas off card rage'],
          ['note', '메모(글만 찍기)', '메모', 0, 'pw pas off card rage']
        ]
      ],
      [
        '맵에 남기기',
        [
          ['zone', '영역 전개', '영역', 0, 'pw pas off card rage'],
          /* 12-30 망령 「오브젝트를 배치하던가, 미니언 같은 적을 전투에 부르기」: 이름 · 수 · HP 만 고르고, 넣은 뒤 스펙 칸(js/sum_ui.js)에서 마저 고친다 */
          ['sum', '불러내기(미니언 · 소환수 · 오브젝트)', '', 0, 'pw pas off card rage']
        ]
      ],
      [
        '늘 켜진 능력',
        [
          ['terr', '험지 무시', '험지무시', 0, 'pas on off rage'],
          ['push', '밀림 · 당김 줄이기', '밀림감소', 0, 'pas on off rage'],
          ['bonus', '내성 굴림 보너스', '내성보너스', 0, 'pas on off rage'],
          ['res', '저항', '저항', 0, 'pas on off rage'],
          ['vul', '취약', '취약', 0, 'pas on off rage'],
          ['regen', '재생', '재생', 0, 'pas on off rage'],
          ['speed', '이동력', '이동력', 0, 'pas on off rage'],
          ['imm', '상태 면역', '면역', 0, 'pas on off rage']
        ]
      ],
      [
        '기존 파워에 얹기',
        [
          ['boost', '파워 강화 · 변형', '강화', 0],
          ['uses', '이 파워를 조우에 여러 번', '횟수', 0, 'pw']
        ]
      ],
      [
        '파워 · 시트',
        [
          /* 12-23 망령 「구문 자동화 추천버튼 제대로 달고」: 조합기가 못 만들던 줄 다섯 — 아군사용 · 피해전환(맵툴로 감) · 얻기 · 무기 · 변형무기(시트에만 쓰는 줄) */
          ['ally', '이 파워를 아군에게도 쓰기', '아군사용', 0, 'pw pas'],
          ['trade', '피해 전환(원기 써서 임시 HP)', '피해전환', 0, 'pw pas'],
          ['stat', '시트 수치(방어 · 이동 · 우선권)', '수치', 0, 'pas'],
          ['grant', '요소 얻기(시트에만)', '얻기', 0, 'pw pas'],
          ['gear', '주 무기 바꾸기 묻기(시트에만)', '무기', 0, 'pw pas'],
          ['morph', '변형무기(시트에만)', '변형무기', 0, 'pw pas']
        ]
      ]
    ],
    ACTS = [].concat.apply(
      [],
      ACT_GROUPS.map(function (g) {
        return g[1];
      })
    ),
    /* 전투우위 구문의 누구에게 */
    ADVANTAGE = [
      ['나에게', '대상이 나에게 전투 우위를 줌'],
      ['아군에게', '대상이 나와 아군 모두에게 줌'],
      ['모두에게', '대상이 누구에게나 줌(전투 불리)'],
      ['얻기', '내 공격이 전투 우위를 얻음'],
      ['얻기 아군모두', '나와 아군 모두의 공격이 얻음'],
      ['이공격', '이 공격만 전투 우위']
    ],
    /* 늘 켜진 능력은 「상시:」 로만 뜻이 있다 */
    ALWAYS = 'terr push bonus res vul regen speed imm',
    /* 01-02 망령 「반죽음류(blooded) 들도 보고」: 보정이 아닌 줄에도 붙이는 반죽음 조건 */
    BLOODIED = [
      ['대상혈흔', '상대가 반죽음일 때만'],
      ['대상안혈흔', '상대가 반죽음이 아닐 때만'],
      ['자신혈흔', '내가 반죽음일 때만'],
      ['자신안혈흔', '내가 반죽음이 아닐 때만']
    ],
    BLOODIED_ACTS = 'st og dmg give thp heal mv prone save etc',
    DEFENSES = ['AC', '인내', '반사', '의지'],
    BOOST_ACTS = ['자유', '간략', '이동', '일반', '즉각 반응', '즉각 개입', '기회'],
    /* 강화에서 고를 파워를 비우면 무엇인지 — 파워 단추에는 없다 */
    SELF = { pas: '이 아르마의 파워', on: '이어 둔 파워', off: '이어 둔 파워', card: '이어 둔 파워', rage: '이어 둔 파워' },
    /* 강화에 덧붙일 구문의 보기 */
    BOOST_LINES = [
      '명중: 밀기 2',
      '명중: 당기기 2',
      '명중: 넘어뜨리기',
      '명중: 상태 감속',
      '명중: 지속피해 5',
      '치명타: 상태 멍함',
      '효과: 시프트 1 자신'
    ],
    ZONE_WHEN = [
      ['진입·시작', '들어오거나 안에서 턴을 시작하면'],
      ['시작', '안에서 턴을 시작하면'],
      ['끝', '안에서 턴을 마치면'],
      ['진입·끝', '들어오거나 안에서 턴을 마치면'],
      ['진입', '들어오면'],
      ['걷힐 때', '영역이 걷힐 때(예고했다가 터짐)']
    ],
    /* 영역이 하는 일의 보기 */
    ZONE_LINES = ['피해 5 화염', '피해 1d6+지혜 광휘', '상태 감속', '지속피해 5 독', '밀기 1', '임시HP 5', '회복 서지'],
    ZONE_INSIDE = ['상태 실명', '상태 전투불리', '보정 명중-2', '보정 AC+2,반사+2', '저항 5 화염', '취약 5 냉기', '재생 5'],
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
  function allowed(act, kind) {
    return !act[4] || act[4].split(' ').indexOf(kind) >= 0;
  }
  function actOpts(kind) {
    return ACT_GROUPS.map(function (g) {
      var list = g[1].filter(function (a) {
        return allowed(a, kind);
      });
      return list.length ? '<optgroup label="' + g[0] + '">' + opts(list) + '</optgroup>' : '';
    }).join('');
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
  function numIn(k, v, label, min) {
    return '<input type="number" data-fb="' + k + '" value="' + v + '"' + (min == null ? '' : ' min="' + min + '"') + ' aria-label="' + label + '">';
  }
  function checks(k, names) {
    return names
      .map(function (n) {
        return '<label><input type="checkbox" data-fb="' + k + '" value="' + n + '">' + n + '</label>';
      })
      .join('');
  }
  /* 12-29: 늘 켜진 능력 · 막기 · 이동 N배 · 횟수의 칸 */
  function abilityParts(F) {
    return (
      part('terr', '<input type="text" data-fb="terrT" placeholder="물·진흙 (비우면 모든 험지)" aria-label="어떤 험지">') +
      part('push', numIn('pushN', 2, '줄일 칸 수', 1) + '칸 덜 밀림') +
      part(
        'bonus',
        numIn('bonN', 5, '내성 굴림 보너스') + sel('bonK', [['지속피해', '지속 피해에만']].concat(F.states), '어느 내성 굴림', ['', '모든 내성 굴림'])
      ) +
      part('res vul', numIn('resN', 5, '저항 · 취약', 1) + sel('resTy', typeNames(), '피해 속성', ['', '모든 피해'])) +
      part(
        'res',
        '<label><input type="checkbox" data-fb="resW">무기 공격에만</label><label><input type="checkbox" data-fb="resS">다른 저항과 겹침</label>'
      ) +
      part('regen', numIn('regN', 5, '재생', 1) + '턴 시작마다 회복') +
      part('speed', numIn('spdN', 1, '이동력') + '칸') +
      part('imm', checks('imm', F.states)) +
      part('block', checks('blkD', DEFENSES) + numIn('blkN', 4, '더할 방어')) +
      part(
        'ca',
        sel('caK', ADVANTAGE, '누가 전투 우위를 얻는지') +
          '<label><input type="checkbox" data-fb="caOne">공격 한 번만</label>' +
          sel('caC', F.condNames, '상시일 때의 조건', ['', '상시면: 조건 없이'])
      ) +
      part(
        'walk',
        sel(
          'walkK',
          [
            ['2배', '이동력 두 배'],
            ['3배', '이동력 세 배'],
            ['이동력', '이동력만큼']
          ],
          '얼마나'
        ) +
          numIn('walkN', 0, '이동력에 더하기') +
          '칸 더'
      ) +
      part('uses', numIn('useN', 2, '몇 번', 2) + '번 쓰면 다 쓴 것으로')
    );
  }
  /* 강화 · 변형: 어느 파워를 고를지, 무엇을 바꿀지. 비워 둔 칸은 안 바꾼다 */
  function boostParts(F, target, kind, names) {
    var id = 'fxbn-' + target.replace(/[^\w-]/g, '_'),
      self = SELF[kind] && ['', SELF[kind]],
      which = names
        ? names.map(function (n) {
            return ['n:' + n, '「' + n + '」'];
          })
        : [];
    return part(
      'boost',
      '<i>어느 파워</i>' +
        sel(
          'bSel',
          [
            ['모든', '모든 공격'],
            ['모든 파워', '모든 파워']
          ].concat(
            which,
            F.selects
              .filter(function (x) {
                return x !== '모든' && x !== '공격';
              })
              .map(function (x) {
                return [x, x + (/근접|원거리|근거리|범위/.test(x) ? ' 공격' : /일반|이동|간략/.test(x) ? ' 행동 파워' : ' 파워')];
              }),
            [['name', '이름 · 분류로…']]
          ),
          '어느 파워',
          self
        ) +
        '<input type="text" data-fb="bName" list="' +
        id +
        '" placeholder="파워 이름, 또는 분류:비약" aria-label="파워 이름이나 분류"><datalist id="' +
        id +
        '">' +
        opts(names || []) +
        '</datalist><i class="fxb-br">무엇을</i>' +
        '<label>명중<input type="number" data-fb="bHit" placeholder="0"></label><label>피해<input type="number" data-fb="bDmg" placeholder="0"></label>' +
        '<label>피해 주사위<input type="number" data-fb="bDice" placeholder="0"></label><label>횟수<input type="number" data-fb="bUse" min="0" placeholder="0"></label>' +
        sel('bAct', BOOST_ACTS, '행동', ['', '행동: 그대로']) +
        sel('bTy', typeNames(), '피해 속성', ['', '속성: 그대로']) +
        '<input type="text" data-fb="bRng" placeholder="거리 바꾸기 (근거리 폭발 3)" aria-label="거리 바꾸기">' +
        '<label title="나에게 드는 효과를 N칸 안 아군 모두에게도">아군 모두<input type="number" data-fb="bAll" min="0" placeholder="0">칸</label>' +
        '<input type="text" data-fb="bFx" list="' +
        id +
        '-l" placeholder="덧붙일 효과 (명중: 밀기 2)" aria-label="덧붙일 효과"><datalist id="' +
        id +
        '-l">' +
        opts(BOOST_LINES) +
        '</datalist>'
    );
  }
  function hintInput(k, id, list, hint, label) {
    return (
      '<input type="text" data-fb="' +
      k +
      '" list="' +
      id +
      '" placeholder="' +
      hint +
      '" aria-label="' +
      label +
      '"><datalist id="' +
      id +
      '">' +
      opts(list) +
      '</datalist>'
    );
  }
  /* 12-30 망령 「광역으로 영역전개 하는 파워라던가도」: 영역 이름 · 크기 · 누구 · 지속 · 유지와, 안에서 무슨 일이 생기는지. 비워 둔 칸은 안 적는다 */
  function zoneParts(F, target) {
    var id = 'fxbz-' + target.replace(/[^\w-]/g, '_');
    return part(
      'zone',
      '<input type="text" data-fb="zName" placeholder="영역 이름 (불바다)" aria-label="영역 이름">' +
        sel('zShape', ['폭발', '분사', '벽'], '크기', ['', '크기: 파워의 범위대로']) +
        numIn('zSize', 2, '몇 칸', 1) +
        sel(
          'zWho',
          [
            ['적', '적에게만'],
            ['아군', '아군에게만'],
            ['나빼고', '쓴 사람만 빼고']
          ],
          '누구에게',
          ['', '모두에게']
        ) +
        sel('zDur', ['내다음턴시작', '내턴끝', '조우'], '지속', ['', '내 다음 턴 끝까지']) +
        sel(
          'zKeep',
          ['간략', '이동', '일반'].map(function (a) {
            return [a, a + ' 행동으로 유지'];
          }),
          '유지',
          ['', '유지 없음']
        ) +
        sel('zColor', F.zoneColors, '색', ['', '색: 알아서']) +
        '<label><input type="checkbox" data-fb="zAt">대상 발밑에</label><label><input type="checkbox" data-fb="zTerr">험지</label><label><input type="checkbox" data-fb="zFol">나를 따라 움직임</label>' +
        '<i class="fxb-br">안에서</i>' +
        sel('zOn', ZONE_WHEN, '언제') +
        hintInput('zFx', id, ZONE_LINES, '피해 5 화염', '그때 생기는 일') +
        hintInput('zIn', id + '-i', ZONE_INSIDE, '안에 있는 동안: 보정 명중-2', '안에 있는 동안')
    );
  }
  function summonParts() {
    return part(
      'sum',
      '<input type="text" data-fb="sName" placeholder="이름 (사막 전갈)" aria-label="불러낼 것의 이름">' +
        numIn('sN', 1, '몇', 1) +
        sel('sKind', ['미니언', ['', '적 · 알아서'], '소환수', '오브젝트'], '무엇') +
        '<label>HP<input type="number" data-fb="sHp" min="1" placeholder="1"></label>' +
        '<i class="fxb-br">방어 · 공격 · 그림은 ' +
        (window.D4ESumUi ? '넣은 뒤 펴지는 스펙 칸에서' : '불러낸 뒤 그 토큰의 「고치기」 에서') +
        '</i>'
    );
  }
  function html(target, kind, names) {
    var F = window.D4EFx,
      who = WHO[kind] || ['대상', '자신'];
    if (!F) return '';
    return (
      '<div class="fxb" data-fxb="' +
      target +
      '" data-kind="' +
      kind +
      '"><b>단추로 조합</b>' +
      sel('when', WHEN[kind].concat(/^(p|hx):/.test(target) ? WHEN_HIT : []), '언제') +
      '<select data-fb="act" aria-label="무엇을" title="무엇을">' +
      actOpts(kind) +
      '</select>' +
      part('st', checks('st', F.states)) +
      part(
        'og',
        '<input type="number" data-fb="ogN" value="5" min="1" aria-label="지속 피해 양">' + sel('ogTy', typeNames(), '피해 속성', ['', '속성 없음'])
      ) +
      part(
        'mod',
        sel('modK', F.modKeys, '무엇에') +
          '<input type="number" data-fb="modN" value="2" aria-label="보정 값">' +
          sel('modD', ['1d4', '1d6', '1d8', '1d10', '2d6', '근력', '건강', '민첩', '지능', '지혜', '매력'], '명중 · 피해에 더할 주사위나 능력', [
            '',
            '주사위 · 능력 없이'
          ]) +
          sel('cnd', F.condNames, '조건 — 방어 보정이면 상대가 나를 칠 때 봐요', ['', '조건 없이']) +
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
        'thp heal dmg',
        '<input type="text" data-fb="expr" placeholder="1d6+레벨" aria-label="양(식)">' +
          EXPR.map(function (t) {
            return '<button type="button" data-fxb-tok="' + t + '">' + t + '</button>';
          }).join('')
      ) +
      part('dmg', sel('dmgTy', typeNames(), '피해 속성', ['', '속성 없음'])) +
      part('mv', sel('mvK', F.moves, '이동 종류') + '<input type="number" data-fb="mvN" value="1" min="1" aria-label="칸 수">칸') +
      part(
        'save',
        numIn('saveN', 0, '내성 굴림 보정') + '보정' + sel('saveK', [['지속피해', '지속 피해에만 더하기']], '무엇에', ['', '모든 내성 굴림에'])
      ) +
      abilityParts(F) +
      boostParts(F, target, kind, names) +
      zoneParts(F, target) +
      summonParts() +
      part('etc note give grant gear morph', '<input type="text" data-fb="text" placeholder="글 · 상태 이름" aria-label="글">') +
      part(
        'ally',
        sel('allyA', ALLY_ACTS, '아군에게 쓸 때의 행동') +
          '<input type="text" data-fb="allyR" value="5칸" placeholder="5칸 · 인접" aria-label="거리">'
      ) +
      part('trade', sel('tradeTo', ['대상'], '누구의 피해를', ['', '내가 받는 피해'])) +
      '<span class="fxb-p fxb-tail">' +
      sel(
        'to',
        [
          ['대상', who[0]],
          ['자신', who[1]]
        ],
        '누구에게',
        ['', '누구에게: 기본']
      ) +
      sel('dur', F.durs.concat([['이공격', '이 공격에만(보정 · 명중 피해만)']]), '지속', ['', '지속: 기본']) +
      '</span>' +
      part(BLOODIED_ACTS, sel('hpc', BLOODIED, '반죽음 조건', ['', '조건 없이'])) +
      part(ALWAYS, sel('hpa', BLOODIED.slice(2), '반죽음 조건', ['', '늘'])) +
      '<code class="fxb-out"></code><button type="button" class="ar-add" data-fxb-add>이 줄 넣기</button></div>'
    );
  }
  function plus(n) {
    return (n >= 0 ? '+' : '') + n;
  }
  function ticked(root, k) {
    return [].map.call(root.querySelectorAll('[data-fb="' + k + '"]:checked'), function (c) {
      return c.value;
    });
  }
  /* 강화 줄: 고를 것 | 바꿀 것 | … */
  function boostBody(v, n) {
    var which = v('bSel') === 'name' ? v('bName') : v('bSel').replace(/^n:/, ''),
      mods = [n('bHit') && '명중' + plus(n('bHit')), n('bDmg') && '피해' + plus(n('bDmg'))].filter(Boolean).join(',');
    return [
      which,
      mods,
      n('bDice') && '주사위' + plus(n('bDice')),
      n('bUse') && '횟수+' + n('bUse'),
      v('bAct') && '행동 ' + v('bAct'),
      v('bTy') && '속성 ' + v('bTy'),
      v('bRng') && '거리 ' + v('bRng'),
      n('bAll') && '아군모두 ' + n('bAll') + '칸',
      v('bFx')
    ]
      .filter(function (x, i) {
        return !i || x;
      })
      .join(' | ');
  }
  /* 영역 줄: 이름 [지속] | 크기 | 누구 | … */
  function zoneBody(v, n, root) {
    return [
      (v('zName') + ' ' + v('zDur')).trim(),
      v('zShape') && v('zShape') + ' ' + n('zSize'),
      v('zWho'),
      ticked(root, 'zAt').length && '대상 발밑',
      ticked(root, 'zTerr').length && '험지',
      v('zKeep') && '유지 ' + v('zKeep'),
      ticked(root, 'zFol').length && '따라감',
      v('zColor') && '색 ' + v('zColor'),
      v('zFx') && v('zOn') + ': ' + v('zFx'),
      v('zIn') && '안: ' + v('zIn')
    ]
      .filter(function (x, i) {
        return !i || x;
      })
      .join(' | ');
  }
  /* 12-29 에 늘어난 동작의 인자: 동작 키 → 글(v 칸 값, n 수, root) */
  var BODY_MORE = {
    terr: function (v) {
      return v('terrT');
    },
    push: function (v, n) {
      return n('pushN');
    },
    bonus: function (v, n) {
      return plus(n('bonN')) + ' ' + v('bonK');
    },
    res: function (v, n, root) {
      return [n('resN'), v('resTy'), ticked(root, 'resW').length && '무기공격', ticked(root, 'resS').length && '중첩'].filter(Boolean).join(' ');
    },
    vul: function (v, n) {
      return n('resN') + ' ' + v('resTy');
    },
    regen: function (v, n) {
      return n('regN');
    },
    speed: function (v, n) {
      return plus(n('spdN'));
    },
    imm: function (v, n, root) {
      return ticked(root, 'imm').join(',');
    },
    block: function (v, n, root) {
      return ticked(root, 'blkD')
        .map(function (d) {
          return d + plus(n('blkN'));
        })
        .join(',');
    },
    ca: function (v, n, root) {
      if (v('when') === '상시') return v('caC');
      return v('caK') + (ticked(root, 'caOne').length && v('caK') !== '이공격' ? ' 한번' : '');
    },
    walk: function (v, n) {
      return v('walkK') === '이동력' ? '이동력' + (n('walkN') ? plus(n('walkN')) : '') : v('walkK');
    },
    uses: function (v, n) {
      return n('useN');
    },
    boost: boostBody,
    zone: zoneBody,
    sum: function (v, n) {
      var object = v('sKind') === '오브젝트';
      return [
        ((object ? '오브젝트 ' : '소환 ') + v('sName') + (n('sN') > 1 ? ' ' + n('sN') : '')).trim(),
        !object && v('sKind'),
        n('sHp') && 'HP ' + n('sHp')
      ]
        .filter(Boolean)
        .join(' | ');
    },
    dmg: function (v) {
      return v('expr') + ' ' + v('dmgTy');
    }
  };
  /* 「피해+1d6+2」 — 주사위나 능력을 고르고 수를 0 으로 두면 그것만 */
  function modValue(v, n) {
    var dice = v('modD');
    return v('modK') + (dice ? '+' + dice : '') + (n('modN') || !dice ? plus(n('modN')) : '');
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
          return ticked(root, 'st').join(',');
        },
        og: function () {
          return (v('ogN') + ' ' + v('ogTy')).trim();
        },
        mod: function () {
          return [modValue(v, n), v('cnd'), v('has') && '걸림:' + v('has')].filter(Boolean).join(' ');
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
          return n('saveN') ? v('saveK') + plus(n('saveN')) : '';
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
      more = BODY_MORE[act[0]],
      always = ALWAYS.split(' ').indexOf(act[0]) >= 0,
      when = always ? '상시' : v('when'),
      bloodied = always ? v('hpa') : BLOODIED_ACTS.split(' ').indexOf(act[0]) >= 0 ? v('hpc') : '';
    return [when && when + ':', act[2], body ? body() : more ? String(more(v, n, root)).trim() : '', act[3] && v('to'), act[3] && v('dur'), bloodied]
      .filter(Boolean)
      .join(' ');
  }
  /* 고른 동작이 쓰는 칸만 보인다. 늘 켜진 능력이면 「언제」 도 숨긴다 */
  function showParts(root) {
    var key = root.querySelector('[data-fb="act"]').value,
      act = ACTS.filter(function (a) {
        return a[0] === key;
      })[0];
    root.querySelectorAll('.fxb-p[data-for]').forEach(function (p) {
      p.classList.toggle('on', p.getAttribute('data-for').split(' ').indexOf(key) >= 0);
    });
    root.querySelector('.fxb-tail').hidden = !act[3];
    root.querySelector('[data-fb="when"]').hidden = ALWAYS.split(' ').indexOf(key) >= 0;
    root.querySelector('[data-fb="zSize"]').hidden = !root.querySelector('[data-fb="zShape"]').value;
    root.querySelector('[data-fb="bName"]').hidden = root.querySelector('[data-fb="bSel"]').value !== 'name';
    root.querySelector('[data-fb="text"]').placeholder = TEXT_HINT[key] || '';
  }
  /* 패시브 칸에서 강화 · 보정을 고르면 「상시」 부터 — 안 그러면 다음 한 번만 드는 단추가 된다 */
  function presetWhen(root, el) {
    var when = root.querySelector('[data-fb="when"]');
    if (el.getAttribute('data-fb') === 'act' && el.value === 'boost' && when.querySelector('[value="상시"]')) when.value = '상시';
  }
  /* 고른 것이 바뀔 때마다: 쓰는 칸만 보이고, 만든 줄과 그 뜻(또는 틀린 까닭)을 보여 준다 */
  function refresh(root) {
    var line = lineOf(root),
      res = window.D4EFx.parse(line, false),
      out = root.querySelector('.fxb-out'),
      bad = res.errs[0] || (!res.ops.length ? { msg: '고를 것이 남았어요' } : null);
    showParts(root);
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
  function opener(target, kind, names) {
    return window.D4EFx
      ? '<button type="button" class="fxb-open" data-fxb-open="' +
          target +
          '" data-kind="' +
          kind +
          (names ? '" data-names="' + esc(JSON.stringify(names)) : '') +
          '">단추로 조합</button>'
      : '';
  }
  /* 「단추로 조합」 을 누르면 그 자리에 조합기를 편다 */
  function open(btn) {
    var names = btn.getAttribute('data-names');
    btn.insertAdjacentHTML('afterend', html(btn.getAttribute('data-fxb-open'), btn.getAttribute('data-kind'), names ? JSON.parse(names) : null));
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
    if (ev.type === 'change') presetWhen(root, ev.target);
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
